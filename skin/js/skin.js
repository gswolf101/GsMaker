// GsSkinMaker: editor de skins de Minecraft (64×64). Pinta em 3D ou na textura, isola partes e faces.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const P = 1 / 16;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------- Modelo: partes e onde cada face fica na textura ----------------
  // pivô e deslocamento iguais aos do GsThumb (jogador de 32 pixels de altura)
  const PARTS = {
    head: { name: 'Cabeça', pivot: [0, 24, 0], off: [0, 4, 0], dims: [8, 8, 8], base: [0, 0], over: [32, 0], infl: 0.5, side: '' },
    body: { name: 'Corpo', pivot: [0, 24, 0], off: [0, -6, 0], dims: [8, 12, 4], base: [16, 16], over: [16, 32], infl: 0.25, side: '' },
    rArm: { name: 'Braço direito', pivot: [-6, 22, 0], off: [0, -4, 0], dims: [4, 12, 4], base: [40, 16], over: [40, 32], infl: 0.25, side: 'r' },
    lArm: { name: 'Braço esquerdo', pivot: [6, 22, 0], off: [0, -4, 0], dims: [4, 12, 4], base: [32, 48], over: [48, 48], infl: 0.25, side: 'l' },
    rLeg: { name: 'Perna direita', pivot: [-2, 12, 0], off: [0, -6, 0], dims: [4, 12, 4], base: [0, 16], over: [0, 32], infl: 0.25, side: 'r' },
    lLeg: { name: 'Perna esquerda', pivot: [2, 12, 0], off: [0, -6, 0], dims: [4, 12, 4], base: [16, 48], over: [0, 48], infl: 0.25, side: 'l' },
  };
  const ORDER = ['head', 'body', 'rArm', 'lArm', 'rLeg', 'lLeg'];
  // índice da face na caixa do three.js: 0 = +x, 1 = -x, 2 = topo, 3 = base, 4 = frente, 5 = costas
  function faceRect(part, layer, f, slim) {
    const d = PARTS[part];
    let [w, h, dd] = d.dims; const [u, v] = d[layer];
    if (slim && (part === 'rArm' || part === 'lArm')) w = 3;
    return [[u + dd + w, v + dd, dd, h], [u, v + dd, dd, h], [u + dd, v, w, dd], [u + dd + w, v, w, dd], [u + dd, v + dd, w, h], [u + 2 * dd + w, v + dd, w, h]][f];
  }
  // nome da face na tela, conforme a parte (braços e pernas têm lado de dentro e de fora)
  function faceLabel(part, f) {
    if (f === 2) return 'Topo'; if (f === 3) return 'Base'; if (f === 4) return 'Frente'; if (f === 5) return 'Costas';
    const s = part && PARTS[part].side;
    if (s === 'r') return f === 1 ? 'Lado de fora' : 'Lado de dentro';
    if (s === 'l') return f === 0 ? 'Lado de fora' : 'Lado de dentro';
    return f === 0 ? 'Lado esquerdo' : 'Lado direito';
  }

  // ---------------- Estado ----------------
  const st = {
    tool: 'pencil', color: '#3a8dde', size: 1, str: 15, layer: 'base', mirror: false, lock: true, slim: false,
    part: 'all', faces: [true, true, true, true, true, true], showBase: true, showOver: true, regions: false,
    name: 'Minha skin', libId: null, bg: 'dark',
  };
  const tex = document.createElement('canvas'); tex.width = tex.height = 64;
  const tg = tex.getContext('2d', { willReadFrequently: true });
  const hist = { stack: [], i: -1 };
  let dirty3 = true, dirty2 = true;

  const toast = (() => { let t; return m => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(t); t = setTimeout(() => e.classList.remove('show'), 2600); }; })();

  // ---------------- Histórico ----------------
  function snap() { return tg.getImageData(0, 0, 64, 64); }
  function pushHist() {
    hist.stack.splice(hist.i + 1); hist.stack.push(snap());
    if (hist.stack.length > 80) hist.stack.shift();
    hist.i = hist.stack.length - 1; saveWip();
  }
  function undo() { if (hist.i > 0) { hist.i--; tg.putImageData(hist.stack[hist.i], 0, 0); touched(); saveWip(); } }
  function redo() { if (hist.i < hist.stack.length - 1) { hist.i++; tg.putImageData(hist.stack[hist.i], 0, 0); touched(); saveWip(); } }
  function touched() { texture.needsUpdate = true; dirty3 = dirty2 = true; schedule(); }

  // ---------------- Máscara: onde pode pintar ----------------
  const filtered = () => st.part !== 'all' || st.faces.some(f => !f) || !st.showBase || !st.showOver;
  let maskCache = null;
  function buildMask() {
    const m = new Uint8Array(64 * 64);
    const layers = [st.showBase && 'base', st.showOver && 'over'].filter(Boolean);
    for (const part of ORDER) {
      if (st.part !== 'all' && st.part !== part) continue;
      for (const layer of layers) for (let f = 0; f < 6; f++) {
        if (!st.faces[f]) continue;
        const [x, y, w, h] = faceRect(part, layer, f, st.slim);
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m[j * 64 + i] = 1;
      }
    }
    return m;
  }
  const mask = () => maskCache || (maskCache = buildMask());
  const allowed = (x, y) => x >= 0 && y >= 0 && x < 64 && y < 64 && (!(st.lock && filtered()) || mask()[y * 64 + x] === 1);

  // ---------------- Pintura ----------------
  const hex2 = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  function putPx(img, x, y) {
    if (!allowed(x, y)) return;
    const o = (y * 64 + x) * 4, d = img.data;
    if (st.tool === 'eraser') { d[o + 3] = 0; return; }
    if (st.tool === 'dark' || st.tool === 'light') {
      if (!d[o + 3]) return;
      const k = st.str / 100 * (st.tool === 'dark' ? -1 : 1);
      for (let c = 0; c < 3; c++) d[o + c] = clamp(Math.round(d[o + c] + (k > 0 ? (255 - d[o + c]) : d[o + c]) * k), 0, 255);
      return;
    }
    const [r, g, b] = hex2(st.color); d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }
  // face (retângulo) que contém o pixel, na camada ativa; serve pra espelhar e pra não ligar faces diferentes com uma linha
  function rectAt(x, y) {
    for (const part of ORDER) for (const layer of ['base', 'over']) for (let f = 0; f < 6; f++) {
      const r = faceRect(part, layer, f, st.slim);
      if (x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]) return r;
    }
    return null;
  }
  function dab(img, x, y) {
    const s = st.size, o = Math.floor((s - 1) / 2);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const px = x - o + i, py = y - o + j;
      putPx(img, px, py);
      if (st.mirror) { const r = rectAt(x, y); if (r) { const mx = r[0] + (r[2] - 1 - (px - r[0])); if (px >= r[0] && px < r[0] + r[2]) putPx(img, mx, py); } }
    }
  }
  function line(img, x0, y0, x1, y1) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx - dy, n = 0;
    for (;;) {
      dab(img, x0, y0);
      if ((x0 === x1 && y0 === y1) || ++n > 200) break;
      const e2 = 2 * e;
      if (e2 > -dy) { e -= dy; x0 += sx; }
      if (e2 < dx) { e += dx; y0 += sy; }
    }
  }
  function bucket(img, x, y) {
    if (!allowed(x, y)) return;
    const d = img.data, o = (y * 64 + x) * 4, t = [d[o], d[o + 1], d[o + 2], d[o + 3]], reg = rectAt(x, y);
    const [r, g, b] = st.tool === 'eraser' ? [0, 0, 0] : hex2(st.color), a = st.tool === 'eraser' ? 0 : 255;
    if (t[0] === r && t[1] === g && t[2] === b && t[3] === a) return;
    const same = i => d[i] === t[0] && d[i + 1] === t[1] && d[i + 2] === t[2] && d[i + 3] === t[3];
    const q = [[x, y]], seen = new Uint8Array(4096);
    while (q.length) {
      const [px, py] = q.pop(), k = py * 64 + px;
      if (px < 0 || py < 0 || px > 63 || py > 63 || seen[k]) continue;
      seen[k] = 1;
      if (reg && (px < reg[0] || py < reg[1] || px >= reg[0] + reg[2] || py >= reg[1] + reg[3])) continue; // o balde fica dentro da face
      if (!same(k * 4) || !allowed(px, py)) continue;
      d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = a;
      q.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }
  function pick(x, y) {
    if (x < 0 || y < 0 || x > 63 || y > 63) return;
    const d = tg.getImageData(x, y, 1, 1).data;
    if (!d[3]) return toast('Pixel vazio.');
    setColor(toHex(d[0], d[1], d[2]));
  }

  // um traço (do apertar ao soltar) vira uma entrada do desfazer
  let stroke = null;
  function strokeStart(x, y, key) {
    if (st.tool === 'picker') { pick(x, y); return; }
    const img = snap();
    stroke = { img, lx: x, ly: y, key, changed: false };
    if (st.tool === 'bucket') bucket(img, x, y); else dab(img, x, y);
    tg.putImageData(img, 0, 0); stroke.changed = true; touched();
  }
  function strokeMove(x, y, key) {
    if (!stroke || st.tool === 'bucket' || st.tool === 'picker') return;
    if (x === stroke.lx && y === stroke.ly) return;
    if (key === stroke.key && key !== null) line(stroke.img, stroke.lx, stroke.ly, x, y); else dab(stroke.img, x, y);
    stroke.lx = x; stroke.ly = y; stroke.key = key;
    tg.putImageData(stroke.img, 0, 0); touched();
  }
  function strokeEnd() { if (stroke) { if (stroke.changed) pushHist(); stroke = null; } }

  // ---------------- Cena 3D ----------------
  const c3d = $('#c3d');
  const renderer = new THREE.WebGLRenderer({ canvas: c3d, antialias: true, alpha: false, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const sun = new THREE.DirectionalLight(0xffffff, 0.45); sun.position.set(3, 6, 5); scene.add(sun);
  const texture = new THREE.CanvasTexture(tex);
  texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false;
  const cam = { theta: 0.5, phi: 0.18, dist: 5.6, tx: 0, ty: 1, tz: 0 };
  const camGoal = { tx: 0, ty: 1, tz: 0, dist: 5.6 };
  let model = null, spin = false;
  const BG = { dark: 0x17171a, light: 0xd8dde3, green: 0x12b84b, sky: 0x7fb8f0 };

  function skinBox(w, h, d, u, v, inflate, mats) {
    const g = new THREE.BoxGeometry((w + inflate * 2) * P, (h + inflate * 2) * P, (d + inflate * 2) * P);
    const uv = g.attributes.uv, e = 0.02;
    const set = (face, x, y, fw, fh) => {
      const u0 = (x + e) / 64, u1 = (x + fw - e) / 64, v0 = 1 - (y + e) / 64, v1 = 1 - (y + fh - e) / 64, i = face * 4;
      uv.setXY(i, u0, v0); uv.setXY(i + 1, u1, v0); uv.setXY(i + 2, u0, v1); uv.setXY(i + 3, u1, v1);
    };
    set(0, u + d + w, v + d, d, h); set(1, u, v + d, d, h); set(2, u + d, v, w, d);
    set(3, u + d + w, v, w, d); set(4, u + d, v + d, w, h); set(5, u + 2 * d + w, v + d, w, h);
    return new THREE.Mesh(g, mats);
  }
  function buildModel() {
    if (model) { scene.remove(model.root); model.root.traverse(o => o.geometry && o.geometry.dispose()); }
    const root = new THREE.Group(), parts = {};
    const mk = over => Array.from({ length: 6 }, () => new THREE.MeshLambertMaterial({ map: texture, alphaTest: over ? 0.5 : 0, side: over ? THREE.DoubleSide : THREE.FrontSide, transparent: false }));
    for (const k of ORDER) {
      const d = PARTS[k], g = new THREE.Group();
      let [w, h, dd] = d.dims; if (st.slim && (k === 'rArm' || k === 'lArm')) w = 3;
      const px = d.pivot[0] === 0 ? 0 : Math.sign(d.pivot[0]) * (4 + w / 2);
      g.position.set((k === 'rArm' || k === 'lArm' ? px : d.pivot[0]) * P, d.pivot[1] * P, d.pivot[2] * P);
      const base = skinBox(w, h, dd, d.base[0], d.base[1], 0, mk(false));
      const over = skinBox(w, h, dd, d.over[0], d.over[1], d.infl, mk(true));
      for (const m of [base, over]) { m.position.set(d.off[0] * P, d.off[1] * P, d.off[2] * P); g.add(m); }
      base.userData = { part: k, layer: 'base' }; over.userData = { part: k, layer: 'over' };
      root.add(g); parts[k] = { g, base, over };
    }
    scene.add(root); model = { root, parts };
    applyVisibility();
  }
  function partCenter(k) {
    const d = PARTS[k]; let w = d.dims[0]; if (st.slim && (k === 'rArm' || k === 'lArm')) w = 3;
    const x = (k === 'rArm' || k === 'lArm') ? Math.sign(d.pivot[0]) * (4 + w / 2) : d.pivot[0];
    return [x * P, (d.pivot[1] + d.off[1]) * P, 0];
  }
  function applyVisibility() {
    maskCache = null;
    if (!model) return;
    for (const k of ORDER) {
      const p = model.parts[k], show = st.part === 'all' || st.part === k;
      p.g.visible = show;
      for (const [m, on] of [[p.base, st.showBase], [p.over, st.showOver]]) {
        m.visible = on;
        m.material.forEach((mat, f) => { mat.visible = st.faces[f]; });
      }
    }
    if (st.part === 'all') Object.assign(camGoal, { tx: 0, ty: 1, tz: 0, dist: 5.6 });
    else { const c = partCenter(st.part); Object.assign(camGoal, { tx: c[0], ty: c[1], tz: c[2], dist: st.part === 'head' ? 2.6 : st.part === 'body' ? 3.4 : 3.2 }); }
    dirty3 = dirty2 = true; schedule();
  }

  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    let moving = false;
    for (const k of ['tx', 'ty', 'tz', 'dist']) {
      const dlt = camGoal[k] - cam[k];
      if (Math.abs(dlt) > 0.0005) { cam[k] += dlt * 0.22; moving = true; } else cam[k] = camGoal[k];
    }
    if (spin) { cam.theta += 0.012; moving = true; }
    if (inertia && (Math.abs(inertia.x) > 0.0004 || Math.abs(inertia.y) > 0.0004) && !gesture) {
      cam.theta += inertia.x; cam.phi = clamp(cam.phi + inertia.y, -1.45, 1.45);
      inertia.x *= 0.93; inertia.y *= 0.93; moving = true;
    }
    if (moving) dirty3 = true;
    if (dirty3) { draw3d(); dirty3 = false; }
    if (dirty2) { draw2d(); dirty2 = false; }
    if (moving) schedule();
  }
  function draw3d() {
    const w = c3d.clientWidth, h = c3d.clientHeight;
    if (!w || !h) return;
    const pr = renderer.getPixelRatio();
    if (c3d.width !== Math.round(w * pr) || c3d.height !== Math.round(h * pr)) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    camera.position.set(cam.tx + cam.dist * Math.cos(cam.phi) * Math.sin(cam.theta), cam.ty + cam.dist * Math.sin(cam.phi), cam.tz + cam.dist * Math.cos(cam.phi) * Math.cos(cam.theta));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    renderer.setClearColor(BG[st.bg]);
    renderer.render(scene, camera);
  }
  new ResizeObserver(() => { dirty3 = dirty2 = true; schedule(); }).observe($('#wrap3d'));
  new ResizeObserver(() => { dirty2 = true; schedule(); }).observe($('#wrap2d'));

  // ---------------- Textura 2D ----------------
  const c2d = $('#c2d'), g2 = c2d.getContext('2d');
  const Z = 8; // 64 × 8 = 512
  function draw2d() {
    g2.imageSmoothingEnabled = false;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { g2.fillStyle = (x + y) & 1 ? '#3a3a3f' : '#2c2c31'; g2.fillRect(x * Z, y * Z, Z, Z); }
    g2.drawImage(tex, 0, 0, 512, 512);
    if (filtered()) { // escurece o que está fora da parte/faces escolhidas
      const m = mask(); g2.fillStyle = 'rgba(0,0,0,.62)';
      for (let y = 0; y < 64; y++) { let x = 0; while (x < 64) { if (m[y * 64 + x]) { x++; continue; } let e = x; while (e < 64 && !m[y * 64 + e]) e++; g2.fillRect(x * Z, y * Z, (e - x) * Z, Z); x = e; } }
    }
    g2.strokeStyle = 'rgba(255,255,255,.06)'; g2.lineWidth = 1; g2.beginPath();
    for (let i = 0; i <= 64; i += 1) { g2.moveTo(i * Z + .5, 0); g2.lineTo(i * Z + .5, 512); g2.moveTo(0, i * Z + .5); g2.lineTo(512, i * Z + .5); }
    g2.stroke();
    if (st.regions || filtered()) {
      for (const part of ORDER) for (const layer of ['base', 'over']) {
        const on = (st.part === 'all' || st.part === part);
        for (let f = 0; f < 6; f++) {
          const [x, y, w, h] = faceRect(part, layer, f, st.slim);
          const vis = on && st.faces[f] && (layer === 'base' ? st.showBase : st.showOver);
          if (!st.regions && !vis) continue;
          g2.strokeStyle = vis ? (layer === 'base' ? 'rgba(255,59,71,.9)' : 'rgba(255,210,63,.9)') : 'rgba(255,255,255,.25)';
          g2.lineWidth = vis ? 2 : 1; g2.strokeRect(x * Z + 1, y * Z + 1, w * Z - 2, h * Z - 2);
        }
      }
    }
  }
  const px2d = e => { const r = c2d.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * 64), Math.floor((e.clientY - r.top) / r.height * 64)]; };
  let p2d = null;
  const pinch2 = new Map();
  c2d.addEventListener('pointerdown', e => {
    c2d.setPointerCapture(e.pointerId);
    const [x, y] = px2d(e), r = rectAt(x, y);
    p2d = true; strokeStart(x, y, r ? r.join() : null);
  });
  c2d.addEventListener('pointermove', e => {
    const [x, y] = px2d(e); $('#coord').textContent = x >= 0 && x < 64 && y >= 0 && y < 64 ? `x ${x}  y ${y}` : '—';
    if (!p2d) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) { const [a, b] = px2d(ev), r = rectAt(a, b); strokeMove(a, b, r ? r.join() : null); }
  });
  const up2 = () => { p2d = null; strokeEnd(); };
  c2d.addEventListener('pointerup', up2); c2d.addEventListener('pointercancel', up2);

  // ---------------- Pintar e girar no 3D ----------------
  const ray = new THREE.Raycaster();
  let inertia = { x: 0, y: 0 }, gesture = null;
  const ptrs = new Map();
  function hit3d(e) {
    if (!model) return null;
    const r = c3d.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)), camera);
    const targets = [];
    for (const k of ORDER) { const p = model.parts[k]; if (!p.g.visible) continue; const m = st.layer === 'base' ? p.base : p.over; if (m.visible) targets.push(m); }
    const hits = ray.intersectObjects(targets, false);
    for (const h of hits) {
      const mat = h.object.material[h.face.materialIndex];
      if (!mat.visible) continue; // face escondida não recebe tinta
      return { x: clamp(Math.floor(h.uv.x * 64), 0, 63), y: clamp(Math.floor((1 - h.uv.y) * 64), 0, 63), key: h.object.userData.part + h.face.materialIndex };
    }
    return null;
  }
  const spread = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  c3d.addEventListener('contextmenu', e => e.preventDefault());
  c3d.addEventListener('pointerdown', e => {
    c3d.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    inertia = { x: 0, y: 0 };
    if (ptrs.size === 2) { // dois dedos: pinça = zoom, arrastar = girar
      strokeEnd(); const s = spread();
      gesture = { type: 'two', d0: s.d, dist0: camGoal.dist, x: s.x, y: s.y }; return;
    }
    if (ptrs.size > 2) return;
    const orbitBtn = e.button === 1 || e.button === 2 || e.shiftKey;
    const h = orbitBtn ? null : hit3d(e);
    if (h) { gesture = { type: 'paint' }; strokeStart(h.x, h.y, h.key); }
    else gesture = { type: 'orbit', lx: e.clientX, ly: e.clientY, vx: 0, vy: 0 }; // arrastar no vazio gira
  });
  c3d.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) { if (!ptrs.size) hover3d(e); return; }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;
    if (gesture.type === 'two' && ptrs.size === 2) {
      const s = spread();
      camGoal.dist = cam.dist = clamp(gesture.dist0 * gesture.d0 / Math.max(10, s.d), 1.2, 14);
      cam.theta -= (s.x - gesture.x) * 0.008; cam.phi = clamp(cam.phi + (s.y - gesture.y) * 0.008, -1.45, 1.45);
      gesture.x = s.x; gesture.y = s.y; dirty3 = true; schedule(); return;
    }
    if (gesture.type === 'paint') {
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) { const h = hit3d(ev); if (h) strokeMove(h.x, h.y, h.key); }
    } else if (gesture.type === 'orbit') {
      const dx = e.clientX - gesture.lx, dy = e.clientY - gesture.ly;
      cam.theta -= dx * 0.009; cam.phi = clamp(cam.phi + dy * 0.009, -1.45, 1.45);
      gesture.vx = -dx * 0.009; gesture.vy = dy * 0.009; gesture.lx = e.clientX; gesture.ly = e.clientY;
      dirty3 = true; schedule();
    }
  });
  const up3 = e => {
    ptrs.delete(e.pointerId);
    if (gesture && gesture.type === 'orbit') inertia = { x: gesture.vx, y: gesture.vy }; // solta e continua girando um pouco
    if (gesture && gesture.type === 'paint') strokeEnd();
    if (ptrs.size === 0) gesture = null;
    schedule();
  };
  c3d.addEventListener('pointerup', up3); c3d.addEventListener('pointercancel', up3);
  c3d.addEventListener('wheel', e => { e.preventDefault(); camGoal.dist = clamp(camGoal.dist * (e.deltaY < 0 ? 0.9 : 1.1), 1.2, 14); cam.dist = camGoal.dist; dirty3 = true; schedule(); }, { passive: false });
  function hover3d(e) { const h = hit3d(e); $('#coord').textContent = h ? `x ${h.x}  y ${h.y}` : '—'; }

  // vistas prontas
  const VIEWS = { front: [0, 0.12], back: [Math.PI, 0.12], left: [Math.PI / 2, 0.12], right: [-Math.PI / 2, 0.12], top: [0.001, 1.4] };
  $('#viewBar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'btnSpin') { spin = !spin; b.classList.toggle('on', spin); schedule(); return; }
    const v = VIEWS[b.dataset.v]; if (!v) return;
    let t = v[0]; const k = Math.round((cam.theta - t) / (Math.PI * 2)); t += k * Math.PI * 2; // gira pelo caminho mais curto
    const a0 = cam.theta, p0 = cam.phi, t0 = performance.now();
    (function step(n) { const q = clamp((n - t0) / 280, 0, 1), s = 1 - Math.pow(1 - q, 3); cam.theta = a0 + (t - a0) * s; cam.phi = p0 + (v[1] - p0) * s; dirty3 = true; draw3d(); dirty3 = false; if (q < 1) requestAnimationFrame(step); })(t0);
  });

  // ---------------- Painéis ----------------
  function setColor(h, silent) {
    st.color = h; $('#color').value = h; $('#hex').value = h;
    if (st.tool === 'picker' || st.tool === 'eraser') setTool('pencil');
    if (!silent) addPalette(h);
  }
  const pal = JSON.parse(localStorage.getItem('gsmaker.skin.pal') || 'null') || ['#3a8dde', '#c98f68', '#3a2414', '#2e7fd6', '#2c3160', '#232323', '#ffffff', '#e04545', '#47b04b', '#f2c94c', '#8e5bd6', '#ff8a3d', '#5a5a5a', '#9b6b43', '#7bd1f2', '#ff7fb0'];
  function addPalette(h) { if (pal[0] === h) return; const i = pal.indexOf(h); if (i >= 0) pal.splice(i, 1); pal.unshift(h); pal.length = Math.min(pal.length, 16); renderPalette(); try { localStorage.setItem('gsmaker.skin.pal', JSON.stringify(pal)); } catch (e) { /* cheio */ } }
  function renderPalette() { const box = $('#palette'); box.replaceChildren(...pal.map(h => { const i = document.createElement('i'); i.style.background = h; i.onclick = () => setColor(h, true); return i; })); }
  function setTool(t) { st.tool = t; document.querySelectorAll('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); }
  $('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.tool); });
  $('#color').addEventListener('input', e => { st.color = e.target.value; $('#hex').value = e.target.value; if (st.tool === 'eraser' || st.tool === 'picker') setTool('pencil'); });
  $('#color').addEventListener('change', e => addPalette(e.target.value));
  $('#hex').addEventListener('change', e => { let v = e.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) setColor(v[0] === '#' ? v.toLowerCase() : '#' + v.toLowerCase()); else e.target.value = st.color; });
  $('#size').addEventListener('input', e => { st.size = +e.target.value; $('#sizeV').textContent = st.size; });
  $('#str').addEventListener('input', e => { st.str = +e.target.value; $('#strV').textContent = st.str; });
  $('#layerSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.layer = b.dataset.layer; document.querySelectorAll('#layerSeg button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#mirror').onchange = e => { st.mirror = e.target.checked; };
  $('#lockMask').onchange = e => { st.lock = e.target.checked; dirty2 = true; schedule(); };
  $('#slim').onchange = e => { st.slim = e.target.checked; buildModel(); touched(); saveWip(); };
  $('#bg').onchange = e => { st.bg = e.target.value; dirty3 = true; schedule(); };

  function renderParts() {
    const grid = $('#partGrid');
    grid.replaceChildren(...[['all', 'Todo o corpo'], ...ORDER.map(k => [k, PARTS[k].name])].map(([k, n]) => {
      const b = document.createElement('button'); b.textContent = n; b.className = st.part === k ? 'on' : '';
      b.onclick = () => { st.part = k; renderParts(); applyVisibility(); }; return b;
    }));
    $('#faceOf').textContent = st.part === 'all' ? '(todas as partes)' : '(' + PARTS[st.part].name.toLowerCase() + ')';
    const fg = $('#faceGrid'), order = [4, 5, 1, 0, 2, 3];
    fg.replaceChildren(...order.map(f => {
      const b = document.createElement('button'); b.textContent = faceLabel(st.part === 'all' ? '' : st.part, f); b.className = st.faces[f] ? 'on' : '';
      b.onclick = () => { st.faces[f] = !st.faces[f]; renderParts(); applyVisibility(); };
      b.ondblclick = () => { st.faces = st.faces.map((_, i) => i === f); renderParts(); applyVisibility(); }; // duplo toque: só esta face
      return b;
    }));
  }
  $('#faceAll').onclick = () => { st.faces = st.faces.map(() => true); renderParts(); applyVisibility(); };
  $('#faceNone').onclick = () => { st.faces = st.faces.map(() => false); renderParts(); applyVisibility(); };
  $('#faceInv').onclick = () => { st.faces = st.faces.map(v => !v); renderParts(); applyVisibility(); };
  $('#showBase').onchange = e => { st.showBase = e.target.checked; applyVisibility(); };
  $('#showOver').onchange = e => { st.showOver = e.target.checked; applyVisibility(); };
  $('#regions').onchange = e => { st.regions = e.target.checked; dirty2 = true; schedule(); };
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.body.className = 'tab-' + b.dataset.tab; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); });

  // copiar braço/perna direita → esquerda (espelhado)
  function copyLimb(from, to) {
    for (const layer of ['base', 'over']) {
      const img = snap(), src = tg.getImageData(0, 0, 64, 64);
      const pairs = [[2, 2], [3, 3], [4, 4], [5, 5], [1, 0], [0, 1]]; // o lado de fora de um vira o lado de fora do outro
      for (const [fs, ft] of pairs) {
        const a = faceRect(from, layer, fs, st.slim), b = faceRect(to, layer, ft, st.slim);
        for (let j = 0; j < Math.min(a[3], b[3]); j++) for (let i = 0; i < Math.min(a[2], b[2]); i++) {
          const so = ((a[1] + j) * 64 + a[0] + (a[2] - 1 - i)) * 4, to_ = ((b[1] + j) * 64 + b[0] + i) * 4;
          for (let c = 0; c < 4; c++) img.data[to_ + c] = src.data[so + c];
        }
      }
      tg.putImageData(img, 0, 0);
    }
    touched(); pushHist();
  }
  $('#btnCopyArm').onclick = () => { copyLimb('rArm', 'lArm'); toast('Braço esquerdo igual ao direito.'); };
  $('#btnCopyLeg').onclick = () => { copyLimb('rLeg', 'lLeg'); toast('Perna esquerda igual à direita.'); };
  $('#btnClearPart').onclick = () => {
    const img = snap(), m = buildMask(); let n = 0;
    const all = st.part === 'all' && !filtered();
    for (let i = 0; i < 4096; i++) if (all ? true : m[i]) { img.data[i * 4 + 3] = 0; n++; }
    tg.putImageData(img, 0, 0); touched(); pushHist(); toast(all ? 'Tudo apagado.' : 'Parte apagada.');
  };

  // ---------------- Arquivo, nick, biblioteca ----------------
  // devolve { legacy }: skin antiga 64×32 só tem o braço e a perna direitos
  function normalize(img) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, legacy = h <= w * 0.75;
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, w, h, 0, 0, 64, legacy ? 32 : 64);
    tg.putImageData(g.getImageData(0, 0, 64, 64), 0, 0);
    return { legacy };
  }
  function loadImg(url, cors) { return new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = url; }); }
  async function useImage(img, name) {
    tg.clearRect(0, 0, 64, 64);
    const r = normalize(img);
    if (r.legacy) { copyLimb('rArm', 'lArm'); copyLimb('rLeg', 'lLeg'); }
    const d = tg.getImageData(54, 20, 2, 1).data; st.slim = d[3] === 0 && d[7] === 0; $('#slim').checked = st.slim;
    buildModel(); touched(); pushHist();
    if (name) { st.name = name; $('#skinName').value = name; }
    st.libId = null;
  }
  // menu Arquivo: abre embaixo do ícone; fecha ao escolher, clicar fora ou apertar Esc
  const fileBtn = $('#btnFile'), fileMenu = $('#fileMenu');
  const setFileMenu = open => {
    fileMenu.hidden = !open; fileBtn.setAttribute('aria-expanded', open);
    if (!open) return;
    const r = fileBtn.getBoundingClientRect(), w = fileMenu.offsetWidth;
    fileMenu.style.top = (r.bottom + 6) + 'px';
    fileMenu.style.left = Math.max(6, Math.min(r.left, innerWidth - w - 6)) + 'px';
  };
  fileBtn.onclick = e => { e.stopPropagation(); setFileMenu(fileMenu.hidden); };
  fileMenu.addEventListener('click', e => { if (e.target.closest('button')) setFileMenu(false); });
  document.addEventListener('pointerdown', e => { if (!fileMenu.hidden && !fileMenu.contains(e.target) && !fileBtn.contains(e.target)) setFileMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !fileMenu.hidden) setFileMenu(false); });
  addEventListener('resize', () => setFileMenu(false));
  $('#btnOpen').onclick = () => $('#filePick').click();
  $('#filePick').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const url = URL.createObjectURL(f);
    try { await useImage(await loadImg(url), f.name.replace(/\.[^.]+$/, '')); toast('Skin aberta.'); } catch (err) { toast('Não consegui ler essa imagem.'); }
    URL.revokeObjectURL(url);
  };
  // soltar um PNG em qualquer lugar abre a skin
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', async e => {
    e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f || !f.type.startsWith('image/')) return;
    const url = URL.createObjectURL(f); try { await useImage(await loadImg(url), f.name.replace(/\.[^.]+$/, '')); toast('Skin aberta.'); } catch (err) { toast('Imagem inválida.'); } URL.revokeObjectURL(url);
  });
  $('#btnNick').onclick = async () => {
    const n = (prompt('Nick do Minecraft:') || '').trim(); if (!n) return;
    toast('Buscando skin de ' + n + '…');
    for (const url of ['https://mc-heads.net/skin/' + encodeURIComponent(n), 'https://minotar.net/skin/' + encodeURIComponent(n)]) {
      try { await useImage(await loadImg(url, true), n); toast('Skin de ' + n + ' carregada.'); return; } catch (e) { /* tenta a próxima */ }
    }
    toast('Não achei essa skin (precisa de internet).');
  };
  $('#btnNew').onclick = () => {
    if (!confirm('Começar uma skin nova? A atual some (salve antes se quiser guardar).')) return;
    tg.clearRect(0, 0, 64, 64); tg.drawImage(PX.defaultSkin(), 0, 0); st.slim = false; $('#slim').checked = false; st.libId = null;
    buildModel(); touched(); pushHist();
  };
  function pngBlob() { return new Promise(r => tex.toBlob(r, 'image/png')); }
  $('#btnPng').onclick = async () => {
    const b = await pngBlob(), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = (st.name.replace(/[^\w\-]+/g, '_') || 'skin') + '.png';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('PNG baixado.');
  };
  $('#skinName').oninput = e => { st.name = e.target.value || 'Skin'; saveWip(); };
  function saveToLib() {
    const rec = SkinLib.save(st.name, tex.toDataURL('image/png'), st.slim, st.libId);
    if (!rec) { toast('Sem espaço no navegador. Apague skins antigas.'); return null; }
    st.libId = rec.id; renderGallery(); return rec;
  }
  $('#btnSave').onclick = () => { if (saveToLib()) toast('Salva na biblioteca! Já dá para usar no GsThumb e no GsAnim.'); };
  for (const [id, page] of [['#goThumb', 'thumb'], ['#goAnim', 'anim']]) {
    $(id).addEventListener('click', e => { e.preventDefault(); const rec = saveToLib(); if (rec) location.href = `../${page}/index.html?skin=${encodeURIComponent(rec.id)}`; });
  }
  function renderGallery() {
    const box = $('#gallery'), list = SkinLib.list();
    box.replaceChildren(...list.map(s => {
      const d = document.createElement('div'); d.className = 'gcard'; d.title = 'Abrir para editar';
      const c = document.createElement('canvas'); c.width = 16; c.height = 32; d.append(c);
      const nm = document.createElement('span'); nm.textContent = s.name; d.append(nm);
      const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = 'Apagar da biblioteca';
      x.onclick = ev => { ev.stopPropagation(); if (confirm('Apagar "' + s.name + '" da biblioteca?')) { SkinLib.remove(s.id); if (st.libId === s.id) st.libId = null; renderGallery(); } };
      d.append(x);
      d.onclick = async () => { await useImage(await loadImg(s.data), s.name); st.libId = s.id; st.slim = !!s.slim; $('#slim').checked = st.slim; buildModel(); touched(); toast('Skin aberta.'); };
      loadImg(s.data).then(img => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; for (const [sx, sy, w, h, dx, dy] of FRONT) g.drawImage(img, sx, sy, w, h, dx, dy, w, h); });
      return d;
    }));
    if (!list.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Nada salvo ainda. Toque em Salvar.'; box.append(p); }
  }
  const FRONT = [[8, 8, 8, 8, 4, 0], [20, 20, 8, 12, 4, 8], [44, 20, 4, 12, 0, 8], [36, 52, 4, 12, 12, 8], [4, 20, 4, 12, 4, 20], [20, 52, 4, 12, 8, 20],
    [40, 8, 8, 8, 4, 0], [20, 36, 8, 12, 4, 8], [44, 36, 4, 12, 0, 8], [52, 52, 4, 12, 12, 8], [4, 36, 4, 12, 4, 20], [4, 52, 4, 12, 8, 20]];

  // rascunho: volta do jeito que estava
  function saveWip() { try { localStorage.setItem('gsmaker.skin.wip', JSON.stringify({ d: tex.toDataURL(), slim: st.slim, name: st.name, id: st.libId })); } catch (e) { /* cheio */ } }

  // ---------------- Teclado ----------------
  document.addEventListener('keydown', e => {
    if (/input|textarea|select/i.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); $('#btnSave').click(); return; }
    const map = { b: 'pencil', e: 'eraser', g: 'bucket', i: 'picker', d: 'dark', l: 'light' };
    if (!e.ctrlKey && map[k]) setTool(map[k]);
    if (k === '[') { $('#size').value = Math.max(1, st.size - 1); $('#size').dispatchEvent(new Event('input')); }
    if (k === ']') { $('#size').value = Math.min(4, st.size + 1); $('#size').dispatchEvent(new Event('input')); }
  });
  $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
  $('#hint3d').textContent = 'Toque/arraste no boneco para pintar · arraste no fundo ou com 2 dedos para girar · pinça = zoom';

  // ---------------- Início ----------------
  async function start() {
    renderPalette(); renderParts(); renderGallery();
    let wip = null; try { wip = JSON.parse(localStorage.getItem('gsmaker.skin.wip')); } catch (e) { /* sem rascunho */ }
    const qs = new URLSearchParams(location.search), lib = qs.get('skin') && SkinLib.get(qs.get('skin'));
    const src = lib || wip;
    tg.drawImage(PX.defaultSkin(), 0, 0);
    if (src) {
      try { const img = await loadImg(src.data || src.d); tg.clearRect(0, 0, 64, 64); tg.drawImage(img, 0, 0, 64, 64); st.slim = !!src.slim; st.name = src.name || st.name; st.libId = src.id || null; $('#slim').checked = st.slim; $('#skinName').value = st.name; } catch (e) { /* fica a padrão */ }
    }
    buildModel(); pushHist(); touched();
  }
  start();
})();
