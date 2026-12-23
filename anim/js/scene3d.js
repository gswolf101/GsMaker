// Motor 3D: cada camada 3D (jogador ou construção) tem sua própria cena,
// todas vistas pela mesma câmera e desenhadas uma a uma no compositor.
const R3 = (() => {
  const P = 1 / 16; // 1 pixel de textura = 1/16 de bloco
  let renderer, camera;
  const entries = new Map(); // layerId -> {scene, root, key, parts, lights}
  const texCache = new Map();
  let gen = 0; // muda quando as texturas são trocadas (ex.: .jar carregado): força remontar tudo
  function reset() {
    gen++;
    for (const t of texCache.values()) t.dispose();
    texCache.clear();
    for (const k of Object.keys(blockMats)) delete blockMats[k];
  }

  function init(w, h) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    camera = new THREE.PerspectiveCamera(45, w / h, 0.05, 500);
    resize(w, h);
  }
  function resize(w, h) {
    if (!renderer) return; // ainda não iniciado: init() acerta o tamanho
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function updateCamera(c) {
    camera.fov = c.fov;
    const t = new THREE.Vector3(c.tx, c.ty, c.tz);
    camera.position.set(
      t.x + c.dist * Math.cos(c.phi) * Math.sin(c.theta),
      t.y + c.dist * Math.sin(c.phi),
      t.z + c.dist * Math.cos(c.phi) * Math.cos(c.theta));
    camera.lookAt(t);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // olhar pelo objeto câmera da cena (posição + giro em graus, ordem YXZ; a lente aponta para -z)
  function viewFrom(L) {
    camera.fov = L.fov || 45;
    camera.position.set(L.x, L.y, L.z);
    camera.rotation.set(D2R(L.rx || 0), D2R(L.ry || 0), D2R(L.rz || 0), 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // posição e giro da visão atual, no formato do objeto câmera
  function viewPose() {
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    const r = v => Math.round(v * 1000) / 1000, d = v => Math.round(THREE.MathUtils.radToDeg(v) * 10) / 10;
    return { x: r(camera.position.x), y: r(camera.position.y), z: r(camera.position.z), rx: d(e.x), ry: d(e.y), rz: d(e.z), fov: Math.round(camera.fov) };
  }

  // ---------- Objeto câmera (só aparece no editor, nunca no vídeo) ----------
  function buildCamera() {
    const root = new THREE.Group();
    const body = new THREE.MeshLambertMaterial({ color: 0x3b4150 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x15171c });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.42), body);
    box.position.z = 0.12; root.add(box);
    for (const z of [0.02, 0.24]) { // rolos de filme em cima
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16), dark);
      r.rotation.z = Math.PI / 2; r.position.set(0, 0.23, z); root.add(r);
    }
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.16, 16), dark);
    lens.rotation.x = Math.PI / 2; lens.position.z = -0.17; root.add(lens);
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0xff3b47 }));
    rec.position.set(0.11, 0.08, -0.095); root.add(rec);
    // o que ela enxerga: pirâmide amarela (+ triângulo mostrando o lado de cima)
    const pts = [0, 0, 0, -1, -1, -1, 0, 0, 0, 1, -1, -1, 0, 0, 0, 1, 1, -1, 0, 0, 0, -1, 1, -1,
      -1, -1, -1, 1, -1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, -1, 1, -1, -1, 1, -1, -1, -1, -1,
      -0.35, 1.08, -1, 0.35, 1.08, -1, 0.35, 1.08, -1, 0, 1.4, -1, 0, 1.4, -1, -0.35, 1.08, -1];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const frustum = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffd23f }));
    frustum.raycast = () => {}; // clicar nas linhas não seleciona a câmera
    root.add(frustum);
    return { root, frustum };
  }

  function nearestTex(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    return t;
  }
  function blockTex(id) {
    if (!texCache.has(id)) texCache.set(id, nearestTex(PX.TEX[id]));
    return texCache.get(id);
  }
  const blockMats = {};
  function blockMaterials(type) {
    if (blockMats[type]) return blockMats[type];
    const b = PX.block(type);
    const mk = id => new THREE.MeshLambertMaterial({ map: blockTex(id), transparent: false, alphaTest: b.clear ? 0.5 : 0, side: b.clear ? THREE.DoubleSide : THREE.FrontSide });
    const side = mk(b.t[0]), top = mk(b.t[1]), bottom = mk(b.t[2]), front = b.t[3] ? mk(b.t[3]) : side;
    return (blockMats[type] = [side, side, top, bottom, front, side]);
  }
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  // ---------- Modelo do jogador ----------
  function skinBox(w, h, d, u, v, inflate, mat) {
    const g = new THREE.BoxGeometry((w + inflate * 2) * P, (h + inflate * 2) * P, (d + inflate * 2) * P);
    const uv = g.attributes.uv, e = 0.02;
    const set = (face, x, y, fw, fh) => {
      const u0 = (x + e) / 64, u1 = (x + fw - e) / 64, v0 = 1 - (y + e) / 64, v1 = 1 - (y + fh - e) / 64, i = face * 4;
      uv.setXY(i, u0, v0); uv.setXY(i + 1, u1, v0); uv.setXY(i + 2, u0, v1); uv.setXY(i + 3, u1, v1);
    };
    set(0, u + d + w, v + d, d, h);   // +x (lado esquerdo do personagem)
    set(1, u, v + d, d, h);           // -x (lado direito)
    set(2, u + d, v, w, d);           // topo
    set(3, u + d + w, v, w, d);       // base
    set(4, u + d, v + d, w, h);       // frente
    set(5, u + 2 * d + w, v + d, w, h); // costas
    uv.needsUpdate = true;
    return new THREE.Mesh(g, mat);
  }

  function buildPlayer(skinCanvas, slim, hurt) {
    const tex = nearestTex(skinCanvas);
    const tint = hurt ? 0xff7a7a : 0xffffff;
    const base = new THREE.MeshLambertMaterial({ map: tex, color: tint });
    const over = new THREE.MeshLambertMaterial({ map: tex, color: tint, alphaTest: 0.5, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const aw = slim ? 3 : 4;
    const part = (pivot, off, dims, uvB, uvO, infl) => {
      const g = new THREE.Group();
      g.position.set(pivot[0] * P, pivot[1] * P, pivot[2] * P);
      const [w, h, d] = dims;
      const m1 = skinBox(w, h, d, uvB[0], uvB[1], 0, base);
      const m2 = skinBox(w, h, d, uvO[0], uvO[1], infl, over);
      for (const m of [m1, m2]) { m.position.set(off[0] * P, off[1] * P, off[2] * P); g.add(m); }
      root.add(g);
      return g;
    };
    const parts = {
      head: part([0, 24, 0], [0, 4, 0], [8, 8, 8], [0, 0], [32, 0], 0.5),
      body: part([0, 24, 0], [0, -6, 0], [8, 12, 4], [16, 16], [16, 32], 0.25),
      rArm: part([-(4 + aw / 2), 22, 0], [0, -4, 0], [aw, 12, 4], [40, 16], [40, 32], 0.25),
      lArm: part([4 + aw / 2, 22, 0], [0, -4, 0], [aw, 12, 4], [32, 48], [48, 48], 0.25),
      rLeg: part([-2, 12, 0], [0, -6, 0], [4, 12, 4], [0, 16], [0, 32], 0.25),
      lLeg: part([2, 12, 0], [0, -6, 0], [4, 12, 4], [16, 48], [0, 48], 0.25),
    };
    for (const [k, g] of Object.entries(parts)) g.userData.partName = k;
    connectSkeleton(root, parts);
    return { root, parts };
  }

  // Esqueleto ligado: o tronco gira na cintura e leva junto cabeça e braços (as pernas ficam no quadril).
  // A pose de cabeça/braços passa a ser relativa ao tronco, como num boneco articulado.
  function connectSkeleton(root, parts) {
    const body = parts.body;
    if (!body || body.rotation.x || body.rotation.y || body.rotation.z) return; // tronco deitado (bichos de 4 patas): fica como está
    const kids = ['head', 'rArm', 'lArm'].filter(k => parts[k] && parts[k].parent === body.parent);
    if (!kids.length) return;
    root.updateMatrixWorld(true);
    // pivô do tronco: base das caixas dele (a cintura)
    let minY = Infinity;
    for (const m of body.children) {
      if (!m.geometry) continue;
      m.geometry.computeBoundingBox();
      minY = Math.min(minY, m.geometry.boundingBox.min.y + m.position.y);
    }
    if (!isFinite(minY)) return;
    body.position.y += minY;
    for (const m of body.children) m.position.y -= minY;
    body.updateMatrixWorld(true);
    for (const k of kids) body.attach(parts[k]); // mantém onde estão, mas agora presos ao tronco
  }

  // ---------- Modelos no formato do Minecraft (mobs, escudo) ----------
  // conversão: x igual, y para cima (24 - y), z invertido (a frente do modelo olha para +z)
  function texFor(canvas) {
    if (!texCache.has(canvas)) texCache.set(canvas, nearestTex(canvas));
    return texCache.get(canvas);
  }
  function boxGeo(b, tw, th) {
    const [u, v, x, y, z, w, h, d, inf = 0, mirror = false] = b;
    const g = new THREE.BoxGeometry((w + inf * 2) * P, (h + inf * 2) * P, (d + inf * 2) * P);
    const uv = g.attributes.uv, e = 0.02;
    const set = (face, fx, fy, fw, fh) => {
      let u0 = (fx + e) / tw, u1 = (fx + fw - e) / tw;
      if (mirror) [u0, u1] = [u1, u0];
      const v0 = 1 - (fy + e) / th, v1 = 1 - (fy + fh - e) / th, i = face * 4;
      uv.setXY(i, u0, v0); uv.setXY(i + 1, u1, v0); uv.setXY(i + 2, u0, v1); uv.setXY(i + 3, u1, v1);
    };
    const left = [u + d + w, v + d, d, h], right = [u, v + d, d, h];
    set(0, ...(mirror ? right : left)); set(1, ...(mirror ? left : right));
    set(2, u + d, v, w, d); set(3, u + d + w, v, w, d);
    set(4, u + d, v + d, w, h); set(5, u + 2 * d + w, v + d, w, h);
    uv.needsUpdate = true;
    g.translate((x + w / 2) * P, -(y + h / 2) * P, -(z + d / 2) * P);
    return g;
  }
  function buildModel(m, texs, hurt) {
    const [tw, th] = m.size, root = new THREE.Group(), body = new THREE.Group(), parts = {};
    body.scale.setScalar(m.scale || 1);
    root.add(body);
    const color = hurt ? 0xff7a7a : 0xffffff;
    const mats = texs.map(t => t && new THREE.MeshLambertMaterial({ map: texFor(t), color, alphaTest: 0.1, side: THREE.DoubleSide }));
    const glass = texs[0] && new THREE.MeshLambertMaterial({ map: texFor(texs[0]), color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const make = (name, def, parent, top) => {
      const g = new THREE.Group();
      const [px, py, pz] = def.pivot;
      g.position.set(px * P, (top ? 24 - py : -py) * P, -pz * P);
      if (def.rot) g.rotation.set(def.rot[0], -def.rot[1], -def.rot[2], 'ZYX');
      for (const b of def.boxes) {
        const mat = def.translucent ? glass : mats[b[10] || 0];
        if (mat) g.add(new THREE.Mesh(boxGeo(b, tw, th), mat));
      }
      if (def.children) for (const [cn, cd] of Object.entries(def.children)) make(cn, cd, g, false);
      if (m.posable.includes(name)) g.userData.partName = name;
      parts[name] = g; parent.add(g);
    };
    for (const [n, d] of Object.entries(m.parts)) make(n, d, body, true);
    // mobs de pé com tronco que gira (zumbi, esqueleto, piglin, enderman...): esqueleto ligado igual ao jogador
    if (m.posable.includes('body')) connectSkeleton(root, parts);
    return { root, parts };
  }
  // escudo: placa 12x22x1 + alça, centrado na origem, frente para +z
  function shieldModel(tex) {
    const mat = new THREE.MeshLambertMaterial({ map: texFor(tex), alphaTest: 0.1 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(boxGeo([0, 0, -6, -11, -2, 12, 22, 1], 64, 64), mat));
    g.add(new THREE.Mesh(boxGeo([26, 0, -1, -3, -1, 2, 6, 6], 64, 64), mat));
    return g;
  }
  // item solto na cena: em pé, com a base no chão
  function buildItem3D(it) {
    const root = new THREE.Group();
    if (!it) return root;
    if (it.def && it.def.model === 'shield') { const s = shieldModel(it.def.tex); s.position.y = 11 * P; root.add(s); }
    else root.add(spriteMesh(it.canvas, [it.canvas.width / 2, it.canvas.height]));
    return root;
  }

  // Item 3D extrudado a partir do sprite 16x16
  function spriteMesh(cv, grip) {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const W = cv.width, H = cv.height;
    const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 127;
    const pos = [], col = [], nor = [];
    const quad = (pts, n, c) => {
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...pts[i]); nor.push(...n); col.push(...c); }
    };
    const h = 0.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!op(x, y)) continue;
      const i = (y * W + x) * 4, c = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
      const s = c.map(v => v * 0.78);
      const x0 = x - grip[0], x1 = x0 + 1, y1 = (H - y) - (H - grip[1]), y0 = y1 - 1;
      quad([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], [0, 0, 1], c);
      quad([[x1, y0, -h], [x0, y0, -h], [x0, y1, -h], [x1, y1, -h]], [0, 0, -1], c);
      if (!op(x - 1, y)) quad([[x0, y0, -h], [x0, y0, h], [x0, y1, h], [x0, y1, -h]], [-1, 0, 0], s);
      if (!op(x + 1, y)) quad([[x1, y0, h], [x1, y0, -h], [x1, y1, -h], [x1, y1, h]], [1, 0, 0], s);
      if (!op(x, y - 1)) quad([[x0, y1, h], [x1, y1, h], [x1, y1, -h], [x0, y1, -h]], [0, 1, 0], s);
      if (!op(x, y + 1)) quad([[x0, y0, -h], [x1, y0, -h], [x1, y0, h], [x0, y0, h]], [0, -1, 0], s);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map(v => v * P), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  }

  // twist (graus): vira o item em volta do braço, ex.: lança apontando pro lado em vez de pra frente
  function attachHeld(armGroup, it, angle, scale, left, twist = 0) {
    const tw = THREE.MathUtils.degToRad(twist) * (left ? -1 : 1);
    if (it.def && it.def.model === 'shield') {
      // escudo: na frente da mão, de frente para onde o personagem olha
      const s = shieldModel(it.def.tex);
      s.position.set((left ? 1 : -1) * 1 * P, -8 * P, 3 * P);
      s.rotation.set(0, tw, THREE.MathUtils.degToRad(angle));
      s.scale.setScalar(scale / 0.85);
      armGroup.add(s);
      return;
    }
    const holder = new THREE.Group();
    holder.position.set(0, -9 * P, 0);
    holder.rotation.y = -Math.PI / 2 + tw;
    const spin = new THREE.Group();
    spin.rotation.z = THREE.MathUtils.degToRad(angle - 30);
    spin.scale.setScalar(scale);
    const m = spriteMesh(it.canvas, it.grip);
    spin.add(m); holder.add(spin);
    if (left) holder.scale.z = -1;
    armGroup.add(holder);
  }


  // ---------- Bloco de luz ----------
  // lâmpada 3D: um cubo brilhante (ou invisível) que vira uma luz de ponto em todas as outras camadas
  const LAMP_C = 0.3, SHADOW_RES = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent) ? 512 : 1024;
  function buildLamp(L) {
    const g = new THREE.Group(), c = new THREE.Color(L.color || '#ffd9a0');
    const m = new THREE.Mesh(new THREE.BoxGeometry(LAMP_C * 2, LAMP_C * 2, LAMP_C * 2), new THREE.MeshBasicMaterial({ color: c.clone().lerp(new THREE.Color(0xffffff), 0.55) }));
    m.position.y = LAMP_C; m.visible = L.show !== false; m.userData.noShadow = true;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: c.clone().multiplyScalar(0.45) }));
    edges.position.y = LAMP_C; edges.visible = m.visible; edges.raycast = () => {};
    g.add(m, edges);
    return g;
  }
  function shadowFlags(root, on) {
    root.traverse(o => { if (o.isMesh) { o.castShadow = on && !o.userData.noShadow; o.receiveShadow = on; } });
  }
  // cria/atualiza, na cena desta camada, uma luz de ponto para cada bloco de luz
  function syncLamps(e, lamps, ctx) {
    if (!e.lampLights) e.lampLights = new Map();
    const ids = new Set(lamps.map(l => l.id));
    for (const [id, pl] of e.lampLights) if (!ids.has(id)) { e.scene.remove(pl); if (pl.shadow) pl.shadow.dispose(); e.lampLights.delete(id); }
    for (const l of lamps) {
      const le = entryFor(l, ctx); applyTransform(l, le, ctx.light);
      let pl = e.lampLights.get(l.id);
      if (!pl) { pl = new THREE.PointLight(0xffffff, 1, 10, 1.2); e.scene.add(pl); e.lampLights.set(l.id, pl); }
      pl.color.set(l.color || '#ffd9a0');
      pl.intensity = l.power === undefined ? 1.7 : l.power;
      pl.distance = l.range || 10;
      if (pl.castShadow !== !!l.shadow) pl.castShadow = !!l.shadow;
      if (pl.castShadow) {
        const s = pl.shadow;
        if (s.mapSize.x !== SHADOW_RES) { s.mapSize.set(SHADOW_RES, SHADOW_RES); if (s.map) { s.map.dispose(); s.map = null; } }
        s.camera.near = 0.08; s.camera.far = pl.distance; s.bias = -0.0015; s.normalBias = 0.025;
      }
      pl.position.copy(le.root.localToWorld(new THREE.Vector3(0, LAMP_C, 0)));
    }
  }

  // ---------- Cena por camada ----------
  function makeScene() {
    const scene = new THREE.Scene();
    const amb = new THREE.AmbientLight(0xffffff, 0.6);
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    const rim = new THREE.DirectionalLight(0xffffff, 0);
    scene.add(amb, sun, sun.target, rim, rim.target);
    return { scene, amb, sun, rim };
  }

  function disposeTree(obj) {
    obj.traverse(o => {
      if (o.geometry && o.geometry !== unitBox) o.geometry.dispose();
      if (o.material && !Array.isArray(o.material) && o.material.map && !texCacheHas(o.material.map)) o.material.map.dispose();
    });
  }
  function texCacheHas(t) { for (const v of texCache.values()) if (v === t) return true; return false; }

  // getSkin(layer) -> canvas 64x64 ; getItem(id) -> {canvas, grip}
  function entryFor(L, ctx) {
    let e = entries.get(L.id);
    if (!e) { e = makeScene(); e.root = null; e.key = ''; entries.set(L.id, e); }
    let key;
    if (L.type === 'player') key = JSON.stringify([gen, L.skin, ctx.skinReady(L), L.slim, L.hurt, L.held, L.heldAngle, L.heldScale, L.heldTwist]);
    else if (L.type === 'mob') key = JSON.stringify([gen, L.mob, L.hurt, L.held, L.heldAngle, L.heldScale, L.heldTwist]);
    else if (L.type === 'item3d') key = JSON.stringify([gen, L.item]);
    else if (L.type === 'lamp') key = JSON.stringify([gen, 'lamp', L.show, L.color]);
    else if (L.type === 'camera') key = 'camera';
    else key = gen + JSON.stringify(L.blocks);
    if (key !== e.key) {
      if (e.root) { e.scene.remove(e.root); disposeTree(e.root); }
      e.parts = null; e.frustum = null;
      const hold = p => {
        for (const side of ['r', 'l']) {
          const id = L.held && L.held[side];
          const it = id && p.parts[side + 'Arm'] && ctx.item(id);
          if (it) attachHeld(p.parts[side + 'Arm'], it, L.heldAngle || 0, L.heldScale || 0.85, side === 'l', (L.heldTwist && L.heldTwist[side]) || 0);
        }
      };
      if (L.type === 'player') {
        const p = buildPlayer(ctx.skinCanvas(L), L.slim, L.hurt);
        hold(p);
        e.root = p.root; e.parts = p.parts;
      } else if (L.type === 'mob') {
        const m = MOBS.D[L.mob] || MOBS.D.zombie;
        const p = buildModel(m, MOBS.textures(m), L.hurt);
        if (m.held) hold(p);
        e.root = p.root; e.parts = p.parts;
      } else if (L.type === 'lamp') {
        e.root = buildLamp(L);
      } else if (L.type === 'item3d') {
        e.root = buildItem3D(ctx.item(L.item));
      } else if (L.type === 'camera') {
        const c = buildCamera();
        e.root = c.root; e.frustum = c.frustum;
      } else {
        const g = new THREE.Group();
        // bloco cercado por blocos opacos nos 6 lados nunca aparece: nem cria
        const solid = new Set(L.blocks.filter(b => !PX.block(b[3]).clear).map(b => b[0] + ',' + b[1] + ',' + b[2]));
        const buried = (x, y, z) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => solid.has((x + a) + ',' + (y + b) + ',' + (z + c)));
        for (const [x, y, z, type] of L.blocks) {
          if (buried(x, y, z)) continue;
          const m = new THREE.Mesh(unitBox, blockMaterials(type));
          m.position.set(x, y + 0.5, z);
          m.userData.cell = [x, y, z];
          g.add(m);
        }
        e.root = g;
      }
      e.scene.add(e.root);
      e.key = key;
    }
    return e;
  }

  const D2R = THREE.MathUtils.degToRad;
  function applyTransform(L, e, light) {
    e.root.position.set(L.x, L.y, L.z);
    e.root.rotation.set(D2R(L.rx || 0), D2R(L.ry || 0), D2R(L.rz || 0), 'YXZ');
    e.root.scale.setScalar(L.scale || 1);
    if (e.frustum) { // abertura da pirâmide = lente e formato do vídeo
      const len = 0.9, th = Math.tan(D2R(L.fov || 45) / 2) * len;
      e.frustum.scale.set(th * camera.aspect, th, len);
    }
    if (e.parts && L.pose) {
      for (const [k, g] of Object.entries(e.parts)) {
        if (!g.userData.partName) continue; // partes com giro fixo (corpo dos bichos de 4 patas etc.)
        const r = L.pose[k] || [0, 0, 0];
        g.rotation.set(D2R(r[0]), D2R(r[1]), D2R(r[2]));
      }
    }
    e.amb.intensity = light.ambient;
    e.amb.color.set(light.ambColor || '#ffffff');
    e.sun.intensity = light.sun;
    e.sun.color.set(light.sunColor || '#ffffff');
    const a = D2R(light.angle), h = D2R(light.height);
    e.sun.position.set(Math.sin(a) * Math.cos(h) * 10, Math.sin(h) * 10, Math.cos(a) * Math.cos(h) * 10);
    // contraluz: vem de trás e de lado em relação à câmera, pinta a borda dos objetos
    e.rim.intensity = light.rim || 0;
    e.rim.color.set(light.rimColor || '#ffffff');
    const f = new THREE.Vector3(); camera.getWorldDirection(f);
    const side = new THREE.Vector3().crossVectors(f, camera.up).normalize().multiplyScalar(light.rimSide || 1);
    e.rim.position.copy(e.root.position).addScaledVector(f, 8).addScaledVector(side, 7).add(new THREE.Vector3(0, 5, 0));
    e.rim.target.position.copy(e.root.position);
    e.rim.target.updateMatrixWorld();
    e.root.updateMatrixWorld(true);
  }

  function colorWrite(root, on) {
    root.traverse(o => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.colorWrite = on; });
  }
  // `others`: as outras camadas 3D. Elas entram só na profundidade (sem cor), então o que estiver
  // na frente esconde esta camada como se fosse uma cena só, e cada camada continua com efeitos próprios.
  // rect = [x, y, w, h] em pixels do canvas: só essa área é desenhada e copiada (o resto fica vazio)
  function render(L, out, ctx, others = [], rect = null) {
    const e = entryFor(L, ctx);
    applyTransform(L, e, ctx.light);
    const lamps = (ctx.lamps || []).filter(l => l !== L), shadowOn = lamps.some(l => l.shadow);
    syncLamps(e, lamps, ctx);
    if (shadowOn) shadowFlags(e.root, true);
    const moved = [];
    const dom = renderer.domElement, [x, y, w, h] = rect || [0, 0, dom.width, dom.height];
    const g = out.getContext('2d');
    g.clearRect(0, 0, out.width, out.height);
    if (w <= 0 || h <= 0) return;
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    renderer.setScissor(x, dom.height - y - h, w, h);
    renderer.clear();
    for (const O of others) {
      const oe = entryFor(O, ctx);
      applyTransform(O, oe, ctx.light);
      colorWrite(oe.root, false);
      if (shadowOn && O.type !== 'lamp') { // com sombras, os outros entram na cena desta camada (só profundidade) e projetam sombra nela
        shadowFlags(oe.root, true); e.scene.add(oe.root); moved.push(oe);
      } else { renderer.render(oe.scene, camera); colorWrite(oe.root, true); }
    }
    renderer.render(e.scene, camera);
    for (const oe of moved) { colorWrite(oe.root, true); oe.scene.add(oe.root); }
    renderer.setScissorTest(false);
    g.drawImage(dom, x, y, w, h, x, y, w, h);
  }

  // ---------- Pose arrastando a parte (arcball em volta do pivô) ----------
  // ponto da "bola" virtual em volta do pivô, em direção do mundo. dx/dy: distância do cursor ao pivô na tela
  function arcPoint(dx, dy, R) {
    let x = dx / R, y = -dy / R, z = 0;
    const l2 = x * x + y * y;
    if (l2 <= 1) z = Math.sqrt(1 - l2); else { const l = Math.sqrt(l2); x /= l; y /= l; }
    const { r, u } = cameraBasis(), f = new THREE.Vector3(); camera.getWorldDirection(f);
    return new THREE.Vector3().addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, -z).normalize();
  }
  function poseStart(L, part, w, h) {
    const o = targetObj(L, part); if (!o) return null;
    o.updateMatrixWorld(true);
    const p = new THREE.Vector3(); o.getWorldPosition(p);
    return { q0: o.quaternion.clone(), c: toScreen(p, w, h) };
  }
  // gira a parte do jeito que a bola girou de `a` para `b`; devolve os ângulos novos (graus)
  function arcPose(L, part, q0, a, b) {
    const o = targetObj(L, part); if (!o) return null;
    const qp = new THREE.Quaternion(); o.parent.getWorldQuaternion(qp);
    const qw = new THREE.Quaternion().setFromUnitVectors(a, b);
    const ql = qp.clone().invert().multiply(qw).multiply(qp).multiply(q0);
    const eu = new THREE.Euler().setFromQuaternion(ql, 'XYZ');
    const r = v => Math.round(THREE.MathUtils.radToDeg(v) * 10) / 10;
    return [r(eu.x), r(eu.y), r(eu.z)];
  }

  // monta (se preciso) e posiciona a camada, sem desenhar: usado para medir e para o clique
  function prepare(L, ctx) { applyTransform(L, entryFor(L, ctx), ctx.light); }
  function drop(id) {
    const e = entries.get(id);
    if (e && e.root) disposeTree(e.root);
    entries.delete(id);
  }

  const ray = new THREE.Raycaster();
  function setRay(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray; }
  function pick(L, nx, ny) {
    const e = entries.get(L.id);
    if (!e || !e.root) return null;
    setRay(nx, ny);
    const hits = ray.intersectObject(e.root, true);
    return hits[0] || null;
  }
  // ponto do raio num plano que passa por p e encara a câmera
  // ponto do raio no plano horizontal (chão) à altura de p; null se o raio quase não toca o chão
  function groundPoint(p, nx, ny) {
    setRay(nx, ny);
    if (Math.abs(ray.ray.direction.y) < 0.04) return null;
    const out = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y), out)) return null;
    return out.distanceTo(ray.ray.origin) > 120 ? null : out;
  }
  function planePoint(p, nx, ny) {
    setRay(nx, ny);
    const n = new THREE.Vector3(); camera.getWorldDirection(n);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(p.x, p.y, p.z));
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, out) ? out : null;
  }
  // ponto no "chão" local de uma construção (y=0 no espaço dela)
  function groundCell(L, nx, ny) {
    const e = entries.get(L.id); if (!e) return null;
    setRay(nx, ny);
    const inv = new THREE.Matrix4().copy(e.root.matrixWorld).invert();
    const r = ray.ray.clone().applyMatrix4(inv);
    const p = new THREE.Vector3();
    if (!r.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    return [Math.round(p.x), 0, Math.round(p.z)];
  }
  function screenBox(L, w, h) {
    const e = entries.get(L.id);
    if (!e || !e.root) return null;
    const b = new THREE.Box3().setFromObject(e.root);
    if (b.isEmpty()) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      if (!(v.z < 1 && v.z > -1)) return [-1e6, -1e6, 1e6, 1e6]; // parte atrás da câmera: vale a tela toda
      const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    return [x0, y0, x1, y1];
  }
  // ---------- Gizmo (anéis de giro e setas de mover) ----------
  // parte do jogador sob o cursor ('head', 'rArm'...), ou null
  function pickPart(L, nx, ny) {
    const e = entries.get(L.id);
    if (!e || !e.root || !e.parts) return null;
    setRay(nx, ny);
    const hits = ray.intersectObject(e.root, true);
    for (const hit of hits) {
      let o = hit.object;
      while (o && !o.userData.partName) o = o.parent;
      if (o) return o.userData.partName;
    }
    return null;
  }
  function targetObj(L, part) {
    const e = entries.get(L.id);
    if (!e || !e.root) return null;
    return part ? (e.parts && e.parts[part]) : e.root;
  }
  function toScreen(v, w, h) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h }; }
  /**
   * Geometria do gizmo em pixels do documento. radiusPx = raio dos anéis na tela.
   * Anéis seguem os eixos do próprio objeto (giram junto com ele); setas de mover seguem o mundo.
   */
  function gizmo(L, part, w, h, radiusPx) {
    const o = targetObj(L, part);
    if (!o) return null;
    o.updateMatrixWorld(true);
    const pivot = new THREE.Vector3();
    if (part) o.getWorldPosition(pivot);
    else { const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) return null; b.getCenter(pivot); }
    const c = toScreen(pivot, w, h);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const c2 = toScreen(pivot.clone().add(right), w, h);
    const ppu = Math.max(1e-3, Math.hypot(c2.x - c.x, c2.y - c.y));
    const R = radiusPx / ppu;
    const q = new THREE.Quaternion(); o.getWorldQuaternion(q);
    const toCam = new THREE.Vector3().subVectors(camera.position, pivot).normalize();
    const ring = (axis, rr) => {
      const u = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(axis).normalize() : new THREE.Vector3(1, 0, 0).cross(axis).normalize();
      const v = new THREE.Vector3().crossVectors(axis, u);
      const pts = [];
      for (let i = 0; i <= 72; i++) {
        const t = i / 72 * Math.PI * 2;
        const p3 = pivot.clone().addScaledVector(u, Math.cos(t) * rr).addScaledVector(v, Math.sin(t) * rr);
        const s = toScreen(p3, w, h);
        s.front = p3.clone().sub(pivot).dot(toCam) >= -1e-6;
        pts.push(s);
      }
      return { axis: axis.toArray(), pts, dt: Math.PI * 2 / 72 };
    };
    const ax = { x: new THREE.Vector3(1, 0, 0).applyQuaternion(q), y: new THREE.Vector3(0, 1, 0).applyQuaternion(q), z: new THREE.Vector3(0, 0, 1).applyQuaternion(q) };
    const rings = { x: ring(ax.x, R), y: ring(ax.y, R), z: ring(ax.z, R), v: ring(toCam.clone(), R * 1.22) };
    const arrows = {};
    for (const [k, d] of Object.entries({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] })) {
      const dir = new THREE.Vector3(...d);
      const end = toScreen(pivot.clone().addScaledVector(dir, R * 1.1), w, h);
      const unit = toScreen(pivot.clone().add(dir), w, h);
      arrows[k] = { end, perUnit: { x: unit.x - c.x, y: unit.y - c.y } };
    }
    return { c, rings, arrows };
  }
  /** Gira o objeto `ang` radianos em volta de um eixo do mundo e devolve os novos ângulos (graus) na ordem da camada/parte. */
  function rotateBy(L, part, axisArr, ang) {
    const o = targetObj(L, part);
    if (!o) return null;
    const pq = new THREE.Quaternion(); o.parent.getWorldQuaternion(pq);
    const local = new THREE.Vector3(...axisArr).applyQuaternion(pq.invert()).normalize();
    o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(local, ang));
    const eu = new THREE.Euler().setFromQuaternion(o.quaternion, part ? 'XYZ' : 'YXZ');
    const r = v => Math.round(THREE.MathUtils.radToDeg(v) * 10) / 10;
    return [r(eu.x), r(eu.y), r(eu.z)];
  }
  function partBox(L, part, w, h) {
    const o = targetObj(L, part);
    if (!o) return null;
    const b = new THREE.Box3().setFromObject(o);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const s = toScreen(new THREE.Vector3(x, y, z), w, h);
      x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y);
    }
    return [x0, y0, x1, y1];
  }

  // ponto local (x, y, z) de uma camada 3D em coordenadas do mundo (base do bloco na célula x,y,z)
  function localToWorld(L, p) {
    const e = entries.get(L.id);
    if (!e || !e.root) return null;
    e.root.updateMatrixWorld(true);
    return e.root.localToWorld(new THREE.Vector3(p[0], p[1], p[2]));
  }
  function cameraBasis() {
    const f = new THREE.Vector3(); camera.getWorldDirection(f);
    const r = new THREE.Vector3().crossVectors(f, camera.up).normalize();
    const u = new THREE.Vector3().crossVectors(r, f).normalize();
    return { r, u };
  }

  return { init, reset, prepare, resize, updateCamera, viewFrom, viewPose, render, drop, pick, planePoint, groundPoint, groundCell, screenBox, cameraBasis, spriteMesh, localToWorld, pickPart, gizmo, rotateBy, partBox, arcPoint, poseStart, arcPose };
})();
