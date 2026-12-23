// GsAnimMaker: editor de animações estilo Minecraft (base do GsThumbMaker).
(() => {
  if (!window.THREE) { document.body.innerHTML = '<p style="padding:30px">Não consegui carregar o Three.js. Verifique a internet e recarregue.</p>'; return; }

  const $ = s => document.querySelector(s);
  const rad = d => d * Math.PI / 180;
  const clone = o => JSON.parse(JSON.stringify(o));
  const fmtNum = v => (Math.abs(v) >= 100 ? Math.round(v) : +(+v).toFixed(2));
  let uid = 0;
  const newId = () => 'L' + Date.now().toString(36) + (++uid).toString(36);

  // ---------------- Estado ----------------
  const defaultCam = () => ({ theta: 0.45, phi: 0.12, dist: 6.2, tx: 0, ty: 1.2, tz: 0, fov: 45 });
  const defaultLight = () => ({ ambient: 0.62, sun: 0.55, angle: 35, height: 55, ambColor: '#ffffff', sunColor: '#ffffff', rim: 0, rimColor: '#ffb070', rimSide: 1 });
  // climas de luz da cena 3D
  const LIGHT_PRESETS = {
    'Dia': {},
    'Pôr do sol': { ambient: 0.45, ambColor: '#ffc9a8', sun: 0.75, sunColor: '#ff9a4a', angle: -60, height: 18, rim: 0.7, rimColor: '#ff5a8a', rimSide: -1 },
    'Noite': { ambient: 0.32, ambColor: '#6a78c8', sun: 0.4, sunColor: '#a8bcff', angle: 40, height: 50, rim: 0.8, rimColor: '#4f7bff' },
    'Nether': { ambient: 0.48, ambColor: '#ff8a6a', sun: 0.55, sunColor: '#ff5a1f', angle: 20, height: 35, rim: 0.9, rimColor: '#ffb000' },
    'Caverna': { ambient: 0.22, ambColor: '#8090a0', sun: 0.45, sunColor: '#ffcf80', angle: 60, height: 25, rim: 1, rimColor: '#40e0ff' },
    'Dramático': { ambient: 0.18, sun: 0.95, angle: 75, height: 28, rim: 1.1, rimColor: '#ff3b47', rimSide: -1 },
    'Neon': { ambient: 0.35, ambColor: '#b08cff', sun: 0.5, sunColor: '#ff4fd8', angle: -50, height: 30, rim: 1.1, rimColor: '#33e1ff' },
  };
  // view: id do objeto câmera por onde se está olhando (null = visão livre de trabalho)
  const S = { doc: { w: 1280, h: 720 }, cam: defaultCam(), light: defaultLight(), layers: [], assets: {}, fx: {}, anim: null, view: null };
  let AN = null; // módulo de animação (js/anim.js), criado no início
  const W = () => S.doc.w, H = () => S.doc.h;
  let sel = null, buildMode = false, buildBlock = 'grass_block';
  // edição de pose: clicar nas partes do jogador; gizmo: 'move' ou 'rotate'
  let editing = false, editPart = null, gizmoMode = 'move';
  const PART_NAMES = { head: 'Cabeça', body: 'Corpo', rArm: 'Braço direito', lArm: 'Braço esquerdo', rLeg: 'Perna direita', lLeg: 'Perna esquerda',
    rfLeg: 'Pata da frente dir.', lfLeg: 'Pata da frente esq.', rhLeg: 'Pata de trás dir.', lhLeg: 'Pata de trás esq.', rWing: 'Asa direita', lWing: 'Asa esquerda' };
  // preferências que não entram no desfazer
  const prefs = { plane: localStorage.getItem('gsmaker.plane') || 'ground', pad: (localStorage.getItem('gsmaker.pad') || (window.matchMedia && matchMedia('(pointer: coarse)').matches ? '1' : '0')) === '1', snap: localStorage.getItem('animmaker.snap') !== '0', item3d: localStorage.getItem('animmaker.item3d') !== '0' };

  const PARTS = ['head', 'body', 'rArm', 'lArm', 'rLeg', 'lLeg'];
  const POSES = {
    'Em pé': {},
    'Segurando item': { rArm: [-25, 0, 0] },
    'Andando': { rArm: [30, 0, 0], lArm: [-30, 0, 0], rLeg: [-30, 0, 0], lLeg: [30, 0, 0] },
    'Correndo': { rArm: [70, 0, 0], lArm: [-70, 0, 0], rLeg: [-55, 0, 0], lLeg: [55, 0, 0], head: [-5, 0, 0] },
    'Acenando': { rArm: [0, 0, -150], head: [0, -10, 0] },
    'Apontando': { rArm: [-90, 0, 0] },
    'Comemorando': { rArm: [0, 0, -155], lArm: [0, 0, 155], head: [-12, 0, 0] },
    'Atacando': { rArm: [-120, 0, -10], lArm: [20, 0, 0], rLeg: [-20, 0, 0], lLeg: [20, 0, 0], head: [10, 0, 0] },
    'Chocado': { rArm: [-150, 0, -25], lArm: [-150, 0, 25], head: [-12, 0, 0] },
    'Pensando': { rArm: [-115, 0, 35], head: [12, 15, 0] },
    'Zumbi': { rArm: [-90, 0, 0], lArm: [-90, 0, 0] },
    'Sentado': { rLeg: [-90, 10, 0], lLeg: [-90, -10, 0], rArm: [-30, 0, 0], lArm: [-30, 0, 0] },
  };

  const defaultFx = () => ({
    outline: { on: false, color: '#ffffff', w: 6 },
    glow: { on: false, color: '#ffe066', size: 28, str: 2 },
    shadow: { on: false, color: '#000000', x: 8, y: 10, blur: 14, alpha: 0.55 },
    adj: { bright: 100, contrast: 100, sat: 100, blur: 0 },
  });
  const base = (type, name) => ({ id: newId(), type, name, visible: true, opacity: 1, fx: defaultFx() });
  const mkBackdrop = (style = 'ceu') => ({ ...base('backdrop', 'Fundo'), style, c1: '#4f9ff2', c2: '#d9f3ff', clouds: true, sun: true, seed: 7, img: null, imgBlur: 0, dim: 0 });
  const t3 = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 });
  const mkPlayer = (skin = null, name = 'Wolf') => ({ ...base('player', name), ...t3(), skin, slim: skin ? false : DEFAULT_SLIM, hurt: false, pose: fullPose({}), held: { r: '', l: '' }, heldAngle: 0, heldScale: 0.85, heldTwist: { r: 0, l: 0 } });
  const mkStructure = (blocks, name = 'Construção') => ({ ...base('structure', name), ...t3(), blocks });

  // ---------------- Natureza pronta: árvores e planície ----------------
  // camada de folhas: raio r, sem os cantos (cut = quanto tirar da soma |dx|+|dz|)
  function leafLayer(put, y, r, leaf, cut = 1) {
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.abs(x) + Math.abs(z) <= 2 * r - cut) put(x, y, z, leaf);
  }
  function tree(kind, ox = 0, y0 = 0, oz = 0) {
    const cells = new Map(), log = kind + '_log', leaf = kind + '_leaves';
    const put = (x, y, z, t) => { const k = (x + ox) + ',' + (y + y0) + ',' + (z + oz); if (!cells.has(k) || t === log) cells.set(k, [x + ox, y + y0, z + oz, t]); };
    const trunk = { oak: 5, birch: 6, spruce: 6, cherry: 4 }[kind] || 5;
    if (kind === 'spruce') {
      leafLayer(put, 2, 2, leaf); leafLayer(put, 3, 1, leaf); leafLayer(put, 4, 2, leaf); leafLayer(put, 5, 1, leaf);
      leafLayer(put, 6, 1, leaf, 1); put(0, 7, 0, leaf);
    } else if (kind === 'cherry') {
      leafLayer(put, 3, 3, leaf, 2); leafLayer(put, 4, 3, leaf, 2); leafLayer(put, 5, 2, leaf); leafLayer(put, 6, 1, leaf, 2);
    } else {
      const b = trunk - 2;
      leafLayer(put, b, 2, leaf); leafLayer(put, b + 1, 2, leaf); leafLayer(put, b + 2, 1, leaf, 0); leafLayer(put, b + 3, 1, leaf, 2);
    }
    for (let y = 0; y < trunk; y++) put(0, y, 0, log);
    return [...cells.values()];
  }
  // planície N×N (10, 15 ou 20): o mesmo desenho, espalhado conforme o tamanho
  function plains(N = 15) {
    const a = -Math.floor(N / 2), b = a + N - 1, k = N / 15, out = [], hgt = {};
    const P = (fx, fz) => [Math.round(fx * k), Math.round(fz * k)];
    const inside = (x, z) => x >= a && x <= b && z >= a && z <= b;
    // morrinhos suaves
    const hills = [[...P(3, -2), 5 * k * k], [...P(4, -3), 1], [...P(-4, 4), 2 * k * k], ...(N >= 20 ? [[...P(-5, -5), 3]] : [])];
    const hill = (x, z) => hills.reduce((s, [hx, hz, r2]) => s + ((x - hx) ** 2 + (z - hz) ** 2 <= r2 ? 1 : 0), 0);
    for (let x = a; x <= b; x++) for (let z = a; z <= b; z++) {
      const h = hill(x, z); hgt[x + ',' + z] = h;
      for (let y = 0; y < h; y++) out.push([x, y, z, 'dirt']);
      out.push([x, h, z, 'grass']);
    }
    const on = (x, z) => (hgt[x + ',' + z] || 0) + 1;
    // árvores no fundo e nos lados, pra não tapar quem está no meio
    const trees = [['oak', -4, -4], ['birch', 2, -6], ['oak', 6, -3], ['birch', -6, 3]];
    if (N >= 20) trees.push(['spruce', -2, -7], ['oak', 7, 1], ['spruce', -7, -1], ['cherry', -6, -6]);
    for (const [kind, fx, fz] of trees) { const [x, z] = P(fx, fz); if (inside(x, z)) out.push(...tree(kind, x, on(x, z), z)); }
    // pedrinhas e um fardo de feno
    for (const [t, fx, fz] of [['cobblestone', 3, 3], ['mossy_cobblestone', 4, 3], ['hay_block', -4, 0]]) {
      const [x, z] = P(fx, fz); if (inside(x, z)) out.push([x, on(x, z), z, t]);
    }
    return out;
  }
  // a planície vai por baixo da cena: a grama fica na altura do chão, e a câmera se afasta pra caber
  function addPlains(N = 15) { addGround(plains(N), `Planície ${N}×${N}`, N); }
  // plataforma lisa de grama N×N, também por baixo da cena
  function platform(N) {
    const a = -Math.floor(N / 2), out = [];
    for (let x = a; x < a + N; x++) for (let z = a; z < a + N; z++) out.push([x, 0, z, 'grass']);
    return out;
  }
  function addGround(blocks, name, N) {
    const L = mkStructure(blocks, name); L.y = -1;
    addLayer(L); S.layers.splice(S.layers.indexOf(L), 1);
    const at = S.layers.findIndex(l => l.type !== 'backdrop');
    S.layers.splice(at < 0 ? S.layers.length : at, 0, L);
    S.cam.dist = Math.max(S.cam.dist, 4 + N * 0.55);
    changed(true); refreshAll();
  }
  const mobDef = L => MOBS.D[L.mob] || MOBS.D.zombie;
  function mobPose(id, extra = {}) {
    const m = MOBS.D[id] || MOBS.D.zombie, o = {};
    for (const k of m.posable) o[k] = (extra[k] || (m.pose && m.pose[k]) || [0, 0, 0]).slice();
    return o;
  }
  const mkMob = id => ({ ...base('mob', MOBS.D[id].name), ...t3(), mob: id, hurt: false, pose: mobPose(id), held: { r: '', l: '' }, heldAngle: 0, heldScale: 0.85, heldTwist: { r: 0, l: 0 } });
  const mkItem3D = id => ({ ...base('item3d', (PX.item(id) || { name: id }).name), ...t3(), item: id });
  // partes que dá pra girar no "Editar pose"
  const posableOf = L => L.type === 'player' ? PARTS : L.type === 'mob' ? mobDef(L).posable : [];
  const canHold = L => L.type === 'player' || (L.type === 'mob' && !!mobDef(L).held);
  const mkItem = (sprite, name, img = null) => ({ ...base('item', name), x: W() / 2, y: H() / 2, size: Math.round(H() * 0.25), rot: 0, flip: false, sprite, img,
    glint: !!(sprite && PX.item(sprite) && PX.item(sprite).glint) });
  const TEXT_PRESETS = {
    'Amarelo YouTube': { font: 'Luckiest Guy', fill: '#ffe14d', fill2: '#ff9a00', gradient: true, stroke: '#000000', strokeW: 9, shadow: true },
    'Branco forte': { font: 'Anton', fill: '#ffffff', fill2: '#ffffff', gradient: false, stroke: '#000000', strokeW: 8, shadow: true },
    'Pixel': { font: 'Press Start 2P', fill: '#ffffff', fill2: '#cfcfcf', gradient: true, stroke: '#1a1a1a', strokeW: 7, shadow: true, size: 0.09 },
    'Vermelho alerta': { font: 'Bangers', fill: '#ff3b30', fill2: '#b30000', gradient: true, stroke: '#ffffff', strokeW: 8, shadow: true },
    'Verde bloco': { font: 'Lilita One', fill: '#7cf05a', fill2: '#2f9e2a', gradient: true, stroke: '#0b2b0b', strokeW: 9, shadow: true },
  };
  function mkText(preset = 'Amarelo YouTube', text = 'TEXTO AQUI') {
    const p = TEXT_PRESETS[preset];
    const L = { ...base('text', 'Texto'), x: W() / 2, y: H() * 0.16, text, font: p.font, size: Math.round(H() * (p.size || 0.15)), lineH: 1.05,
      fill: p.fill, fill2: p.fill2, gradient: p.gradient, stroke: p.stroke, strokeW: p.strokeW, rot: 0 };
    if (p.shadow) Object.assign(L.fx.shadow, { on: true, x: 6, y: 8, blur: 6, alpha: 0.7 });
    return L;
  }
  const mkImage = (src, name = 'Imagem') => ({ ...base('image', name), x: W() / 2, y: H() / 2, scale: 1, rot: 0, flip: false, src });
  // efeitos de luz 2D (desenhados por cima, misturados com a imagem)
  const LIGHT_KINDS = {
    glow: { name: 'Brilho', blend: 'screen', color: '#ffd76a', strength: 0.85 },
    rays: { name: 'Raios de luz', blend: 'screen', color: '#fff1b0', strength: 0.55 },
    beam: { name: 'Holofote', blend: 'screen', color: '#fff6d8', strength: 0.6 },
    flare: { name: 'Reflexo de lente', blend: 'screen', color: '#ffb35a', strength: 0.9 },
    side: { name: 'Luz lateral', blend: 'screen', color: '#ff3b47', strength: 0.6 },
    sparkles: { name: 'Brilhinhos', blend: 'screen', color: '#fff4b0', strength: 1 },
    vignette: { name: 'Vinheta', blend: 'source-over', color: '#000000', strength: 0.6 },
  };
  const mkLight = kind => {
    const k = LIGHT_KINDS[kind];
    return { ...base('light', k.name), kind, x: Math.round(W() * 0.72), y: Math.round(H() * 0.28), size: Math.round(H() * 0.7), color: k.color, color2: '#6ad1ff',
      strength: k.strength, count: 14, spread: 0.5, rot: 0, seed: 3, blend: k.blend };
  };

  function fullPose(p) { const o = {}; for (const k of PARTS) o[k] = (p[k] || [0, 0, 0]).slice(); return o; }
  const is3D = L => !!L && (L.type === 'player' || L.type === 'structure' || L.type === 'mob' || L.type === 'item3d' || L.type === 'lamp' || L.type === 'camera');

  // ---------------- Objeto câmera (igual ao Mine-imator) ----------------
  // fica na cena como um modelo; dá pra olhar por ela, andar com ela e animar. O vídeo sai por ela.
  const mkCamera = () => {
    const n = S.layers.filter(l => l.type === 'camera').length + 1;
    return { ...base('camera', 'Câmera ' + n), ...t3(), fov: 45, ...R3.viewPose() };
  };
  let exportView, hideCams = false; // exportView: câmera escolhida na exportação (undefined = a do palco)
  function viewCam() {
    const id = exportView !== undefined ? exportView : S.view;
    return (id && S.layers.find(l => l.id === id && l.type === 'camera')) || null;
  }
  // o modelo das câmeras some quando se olha por uma delas e nunca entra no vídeo
  const camHidden = L => L.type === 'camera' && (hideCams || !!viewCam());
  function setView(id) {
    const was = viewCam();
    S.view = id || null;
    if (!S.view && was) { // saindo da câmera: se a visão livre estiver colada nela, recua pra mostrar a câmera de lado
      const c = S.cam, px = c.tx + c.dist * Math.cos(c.phi) * Math.sin(c.theta), py = c.ty + c.dist * Math.sin(c.phi), pz = c.tz + c.dist * Math.cos(c.phi) * Math.cos(c.theta);
      if (Math.hypot(px - was.x, py - was.y, pz - was.z) < 2.5)
        Object.assign(S.cam, { tx: was.x, ty: was.y, tz: was.z, dist: 3.2, theta: rad(was.ry || 0) + 0.7, phi: 0.35 });
    }
    flyKeys.clear();
    markDirty(); saveSoon(); refreshViewbar(); refreshInspector();
    if (tab === 'anim') refreshLeft();
    if (AN) AN.drawTimeline();
  }
  function addCamera() {
    render(); // a câmera nova nasce onde a visão está agora
    const L = mkCamera();
    addLayer(L);
    setView(L.id);
    toast(L.name + ': agora você está olhando por ela. Ande com WASD e arraste para olhar em volta.');
  }
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  // andar com a câmera: f = frente, rt = direita, up = cima (em blocos); flat = frente sem subir/descer
  function camMove(V, f, rt, up, flat) {
    const y = rad(V.ry || 0), p = flat ? 0 : rad(V.rx || 0);
    V.x = r3(V.x - Math.sin(y) * Math.cos(p) * f + Math.cos(y) * rt);
    V.y = r3(V.y + Math.sin(p) * f + up);
    V.z = r3(V.z - Math.cos(y) * Math.cos(p) * f - Math.sin(y) * rt);
  }
  function camLook(V, dx, dy) {
    V.ry = Math.round((V.ry - dx * 0.25) * 10) / 10;
    V.rx = Math.round(clampN(V.rx - dy * 0.25, -89, 89) * 10) / 10;
  }
  const selLayer = () => S.layers.find(l => l.id === sel) || null;

  // cena inicial: cenário montado, mas sem nenhum quadro-chave (a animação começa vazia)
  function defaultProject() {
    S.fx = {};
    S.cam = Object.assign(defaultCam(), { dist: 9.5, tx: 0, ty: 1.1, theta: 0.35, phi: 0.16 });
    S.anim = AN.defaults(); S.view = null;
    const ground = mkStructure(platform(10), 'Plataforma 10×10'); ground.y = -1;
    const pl = mkPlayer(null);
    Object.assign(pl, { x: 0, z: 0.5, ry: 0, pose: fullPose({}), held: { r: 'diamond_sword', l: '' } });
    pl.fx.outline.on = true;
    const tx = mkText('Amarelo YouTube', 'MINHA ANIMAÇÃO');
    Object.assign(tx, { x: Math.round(W() * 0.5), y: Math.round(H() * 0.17), size: Math.round(H() * 0.13), rot: -2 });
    S.layers = [mkBackdrop('ceu'), ground, mkStructure([[2, 0, -1, 'lucky']], 'Bloco ?'), pl, tx];
    sel = null;
    S.anim.t = 0;
  }

  // ---------------- Assets ----------------
  function addAsset(dataURL) {
    for (const [k, v] of Object.entries(S.assets)) if (v === dataURL) return k;
    const id = 'A' + Date.now().toString(36) + (++uid).toString(36);
    S.assets[id] = dataURL;
    return id;
  }
  const imgCache = new Map();
  function getImg(id) {
    if (!id || !S.assets[id]) return null;
    let e = imgCache.get(id);
    if (!e) {
      const img = new Image();
      e = { img, ok: false };
      img.onload = () => { e.ok = true; bumpAssets(); refreshLayersSoon(); };
      img.src = S.assets[id];
      imgCache.set(id, e);
    }
    return e.ok ? e.img : null;
  }
  function loadImage(url, cors) {
    return new Promise((res, rej) => {
      const i = new Image();
      if (cors) i.crossOrigin = 'anonymous';
      i.onload = () => res(i); i.onerror = () => rej(new Error('falhou: ' + url));
      i.src = url;
    });
  }
  function pickFile(accept, multiple = false) {
    return new Promise(res => {
      const f = $('#filePick');
      f.value = ''; f.accept = accept; f.multiple = multiple;
      f.onchange = () => res(multiple ? [...f.files] : (f.files[0] || null));
      f.click();
    });
  }
  // texturas reais lidas do .jar do Minecraft da pessoa (ficam guardadas no navegador)
  async function openJar() {
    if (!JAR.supported()) { toast('Seu navegador não consegue abrir o .jar. Use o Chrome, Edge ou Firefox atualizados.'); return; }
    const files = await pickFile('.jar,application/java-archive,application/zip', true);
    if (!files || !files.length) return;
    toast('Lendo as texturas do Minecraft…');
    try {
      const raw = await JAR.texturesFromJars(files, f => toast(`Lendo as texturas… ${Math.round(f * 100)}%`));
      await useTextures(raw);
      JAR.save(raw);
      toast('Texturas do Minecraft carregadas! Ficam guardadas neste navegador.');
    } catch (e) { toast(e.message || 'Não consegui ler esse arquivo.'); }
  }
  async function downloadTextures(loud) {
    if (loud) toast('Baixando as texturas do Minecraft…');
    let shown = 0;
    try {
      const raw = await JAR.texturesOnline(f => { if (loud && f - shown >= 0.25 && f < 1) { shown = f; toast(`Baixando as texturas do Minecraft… ${Math.round(f * 100)}%`); } });
      await useTextures(raw);
      JAR.save(raw);
      if (loud) toast('Texturas do Minecraft prontas!');
    } catch (e) { if (loud) toast(e.message || 'Não consegui baixar as texturas.'); }
  }
  async function useTextures(raw) {
    await PX.loadMC(raw);
    R3.reset(); bumpAssets(); refreshAll();
  }
  const readDataURL = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const readText = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); });

  // ---------------- Skins ----------------
  // skin padrão = a do usuário (window.MC_SKIN, de js/mc-textures.js); sem ela, a desenhada por código
  let DEFAULT_SKIN = PX.defaultSkin(), DEFAULT_SLIM = false;
  const skinCache = new Map();
  function normalizeSkin(img) {
    const c = PX.canvas(64, 64), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const k = img.width / 64;
    if (img.height * 2 === img.width) {
      g.drawImage(img, 0, 0, img.width, img.height, 0, 0, 64, 32);
      g.drawImage(c, 0, 16, 16, 16, 16, 48, 16, 16);
      g.drawImage(c, 40, 16, 16, 16, 32, 48, 16, 16);
    } else g.drawImage(img, 0, 0, 64 * k, 64 * k, 0, 0, 64, 64);
    return c;
  }
  const isSlim = c => c.getContext('2d').getImageData(54, 20, 2, 1).data[3] === 0;
  function getSkin(id) {
    if (!id) return { canvas: DEFAULT_SKIN, ready: true };
    let e = skinCache.get(id);
    if (!e) {
      e = { canvas: DEFAULT_SKIN, ready: false };
      skinCache.set(id, e);
      if (S.assets[id]) loadImage(S.assets[id]).then(img => { e.canvas = normalizeSkin(img); e.ready = true; bumpAssets(); refreshLayersSoon(); });
    }
    return e;
  }
  async function skinFromName(name) {
    const n = encodeURIComponent(name.trim());
    for (const url of [`https://mc-heads.net/skin/${n}`, `https://minotar.net/skin/${n}`]) {
      try { return normalizeSkin(await loadImage(url, true)); } catch (e) { /* tenta o próximo */ }
    }
    throw new Error('skin');
  }
  async function applySkinByName(L, name) {
    if (!name.trim()) return;
    toast('Buscando skin de ' + name + '…');
    try {
      const c = await skinFromName(name);
      L.skin = addAsset(c.toDataURL()); L.slim = isSlim(c); L.name = name.trim();
      toast('Skin de ' + name + ' carregada!');
      changed(true);
    } catch (e) { toast('Não achei a skin de "' + name + '" (precisa de internet).'); }
  }
  async function applySkinFile(L) {
    const f = await pickFile('image/png'); if (!f) return;
    const img = await loadImage(await readDataURL(f));
    const c = normalizeSkin(img);
    L.skin = addAsset(c.toDataURL()); L.slim = isSlim(c);
    changed(true);
  }

  // ---------------- Compositor ----------------
  const view = $('#view'), overlay = $('#overlay');
  const vctx = view.getContext('2d'), octx = overlay.getContext('2d');
  const bufs = {};
  // RS = escala do desenho na tela: a prévia usa a resolução que o palco realmente mostra
  // (ex.: Shorts 1080x1920 num palco de 450px desenha ~4x menos pixels). Exportar sempre usa 1.
  let RS = 1;
  const SW = () => Math.max(1, Math.round(W() * RS)), SH = () => Math.max(1, Math.round(H() * RS));
  function sized(c) { if (c.width !== SW() || c.height !== SH()) { c.width = SW(); c.height = SH(); } return c; }
  const buf = n => sized(bufs[n] || (bufs[n] = PX.canvas(SW(), SH())));
  function setRS(v) {
    if (v === RS) return;
    RS = v; R3.resize(SW(), SH()); markDirty();
  }

  const ctx3d = {
    light: S.light,
    skinCanvas: L => getSkin(L.skin).canvas,
    skinReady: L => getSkin(L.skin).ready,
    item: id => {
      const it = PX.item(id), c = it && (it.hand || PX.sprite(id)); // it.hand: textura própria pra segurar (lança)
      return c ? { canvas: c, grip: (it.hand ? it.handGrip : it.grip) || [c.width / 2, c.height / 2], def: it } : null;
    },
  };

  // Desenho: cada camada guarda a própria imagem pronta (com efeitos) e só redesenha quando algo
  // dela muda. Mexer numa camada, ou passar o mouse no gizmo, não refaz as outras.
  let raf = 0, rafOv = 0, assetGen = 0;
  function markDirty() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
  function markOverlay() { if (!raf && !rafOv) rafOv = requestAnimationFrame(() => { rafOv = 0; drawOverlay(); }); }
  // imagens, skins, fontes ou texturas que terminaram de carregar mudam o desenho sem mudar a camada
  function bumpAssets() { assetGen++; markDirty(); }
  const layerCache = new Map(); // id -> { key, src, fin, out }
  const overlaps = (a, b) => !a || !b || !(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]);
  // rect = [x, y, w, h] em pixels do canvas: a área que a camada ocupa (com folga pros efeitos).
  // Só ela é desenhada, recebe efeitos e é copiada pra tela.
  function layerImage(L, key, draw, rect) {
    let e = layerCache.get(L.id);
    if (!e) layerCache.set(L.id, e = { key: null, src: PX.canvas(SW(), SH()), fin: PX.canvas(SW(), SH()), out: null, rect: null });
    if (e.key === key) return e;
    sized(e.src); sized(e.fin);
    e.rect = rect || [0, 0, SW(), SH()];
    draw(e.src, e.rect);
    e.out = (L.type === 'backdrop' || L.type === 'light') ? e.src : finish(e.src, L, e.fin, e.rect);
    e.key = key;
    return e;
  }
  // folga em volta do objeto pros efeitos (contorno, brilho, sombra, desfoque), em pixels do documento
  function fxMargin(L) {
    const fx = L.fx; let m = 4;
    if (fx.outline.on) m += fx.outline.w;
    if (fx.glow.on) m += fx.glow.size * 3;
    if (fx.shadow.on) m += Math.max(Math.abs(fx.shadow.x), Math.abs(fx.shadow.y)) + fx.shadow.blur * 3;
    if (fx.adj.blur > 0) m += fx.adj.blur * 3;
    return m;
  }
  let noCrop = false; // só pra medir (#perf)
  function screenRect(b, m) {
    if (!b || noCrop) return [0, 0, SW(), SH()];
    const x0 = Math.max(0, Math.floor((b[0] - m) * RS)), y0 = Math.max(0, Math.floor((b[1] - m) * RS));
    const x1 = Math.min(SW(), Math.ceil((b[2] + m) * RS)), y1 = Math.min(SH(), Math.ceil((b[3] + m) * RS));
    return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
  }

  function render() {
    if (rafOv) { cancelAnimationFrame(rafOv); rafOv = 0; }
    if (AN) AN.autoKey(); // o que foi mexido vira quadro-chave no tempo atual
    sized(view);
    const V = viewCam();
    if (V) R3.viewFrom(V); else R3.updateCamera(S.cam);
    ctx3d.light = S.light;
    const tail = '|' + SW() + 'x' + SH() + '|' + assetGen;
    // camadas 3D: cada uma só precisa da profundidade das outras que cruzam com ela na tela
    const vis3d = S.layers.filter(l => l.visible && is3D(l) && !camHidden(l)), box = new Map(), js = new Map();
    for (const L of vis3d) { R3.prepare(L, ctx3d); box.set(L.id, R3.screenBox(L, W(), H())); js.set(L.id, JSON.stringify(L)); }
    const scene = JSON.stringify([V ? [V.x, V.y, V.z, V.rx, V.ry, V.rz, V.fov] : S.cam, S.light]) + tail;
    ctx3d.lamps = vis3d.filter(l => l.type === 'lamp');
    const lampsOn = ctx3d.lamps.length > 0;
    vctx.clearRect(0, 0, view.width, view.height);
    for (const L of S.layers) {
      if (!L.visible || camHidden(L)) continue;
      let e;
      if (is3D(L)) {
        const others = vis3d.filter(o => o !== L && (lampsOn || overlaps(box.get(L.id), box.get(o.id)))); // com bloco de luz, todos entram (sombras)
        const key = scene + js.get(L.id) + others.map(o => js.get(o.id)).join('');
        e = layerImage(L, key, (c, r) => R3.render(L, c, ctx3d, others, r), screenRect(box.get(L.id), fxMargin(L)));
      } else e = layerImage(L, JSON.stringify(L) + tail, c => drawContent(L, c));
      const [x, y, w, h] = e.rect;
      if (w <= 0 || h <= 0) continue;
      vctx.save();
      vctx.globalAlpha = L.opacity;
      if (L.type === 'light') vctx.globalCompositeOperation = L.blend || 'screen';
      vctx.drawImage(e.out, x, y, w, h, x, y, w, h);
      vctx.restore();
    }
    if (FX.active(S.fx)) FX.apply(view, S.fx); // shaders na imagem final
    drawOverlay();
  }

  function drawContent(L, c) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(RS, 0, 0, RS, 0, 0); // desenha em pixels do documento
    if (L.type === 'backdrop') drawBackdrop(g, L);
    else if (L.type === 'text') drawText(g, L);
    else if (L.type === 'item') drawItem(g, L);
    else if (L.type === 'image') drawImageLayer(g, L);
    else if (L.type === 'light') drawLight(g, L);
  }

  // ---------------- Efeitos de luz ----------------
  function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`; }
  function radial(g, x, y, r, stops) {
    const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    for (const [o, c] of stops) gr.addColorStop(o, c);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function star4(g, x, y, s, col) {
    g.fillStyle = col; g.beginPath();
    g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
    g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill();
  }
  function drawLight(g, L) {
    const w = W(), h = H(), s = L.size, a = L.strength, c = L.color;
    if (L.kind === 'glow') radial(g, L.x, L.y, s / 2, [[0, rgba(c, a)], [0.35, rgba(c, a * 0.45)], [1, rgba(c, 0)]]);
    else if (L.kind === 'rays') {
      const r = PX.rng(L.seed), len = Math.hypot(w, h) * 1.2, n = Math.max(3, L.count | 0);
      g.save(); g.translate(L.x, L.y); g.rotate(rad(L.rot));
      for (let i = 0; i < n; i++) {
        const ang = i / n * Math.PI * 2 + (r() - 0.5) * 0.25, wd = Math.PI / n * L.spread * (0.6 + r() * 0.8);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, len * (0.45 + r() * 0.55));
        gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, len, ang - wd, ang + wd); g.closePath(); g.fill();
      }
      g.restore();
      radial(g, L.x, L.y, s * 0.3, [[0, rgba('#ffffff', a)], [0.4, rgba(c, a * 0.6)], [1, rgba(c, 0)]]);
    } else if (L.kind === 'beam') {
      const len = h * 1.8, top = s * 0.06, bot = s * L.spread * 1.2;
      g.save(); g.translate(L.x, L.y); g.rotate(rad(L.rot)); g.filter = `blur(${Math.round(h / 60 * RS)}px)`;
      const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-top, 0); g.lineTo(top, 0); g.lineTo(bot, len); g.lineTo(-bot, len); g.closePath(); g.fill();
      g.restore(); g.filter = 'none';
      radial(g, L.x, L.y, s * 0.12, [[0, rgba('#ffffff', a)], [1, rgba(c, 0)]]);
    } else if (L.kind === 'flare') {
      radial(g, L.x, L.y, s * 0.28, [[0, rgba('#ffffff', a)], [0.25, rgba(c, a * 0.7)], [1, rgba(c, 0)]]);
      g.save(); g.translate(L.x, L.y); g.rotate(rad(L.rot));
      const sg = g.createLinearGradient(-s, 0, s, 0);
      sg.addColorStop(0, rgba(c, 0)); sg.addColorStop(0.5, rgba('#ffffff', a)); sg.addColorStop(1, rgba(c, 0));
      g.fillStyle = sg; g.fillRect(-s, -s * 0.01, s * 2, s * 0.02);
      g.restore();
      for (const [t, rr, al, col] of [[0.55, 0.05, 0.3, c], [1.1, 0.025, 0.45, L.color2], [1.45, 0.09, 0.18, L.color2], [1.85, 0.045, 0.3, c]]) {
        const gx = L.x + (w / 2 - L.x) * t, gy = L.y + (h / 2 - L.y) * t;
        radial(g, gx, gy, s * rr, [[0, rgba(col, a * al)], [0.7, rgba(col, a * al * 0.8)], [1, rgba(col, 0)]]);
      }
    } else if (L.kind === 'side') {
      const left = L.x < w / 2, gr = g.createLinearGradient(left ? 0 : w, 0, left ? s : w - s, 0);
      gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    } else if (L.kind === 'vignette') {
      const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.15 + 0.4 * (1 - L.spread)), w / 2, h / 2, Math.hypot(w, h) / 2);
      gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(1, rgba(c, a));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    } else if (L.kind === 'sparkles') {
      const r = PX.rng(L.seed), k = h / 720;
      for (let i = 0; i < L.count * 3; i++) {
        const x = L.x + (r() - 0.5) * s, y = L.y + (r() - 0.5) * s, sz = (5 + r() * 16) * k, al = a * (0.45 + r() * 0.55);
        radial(g, x, y, sz * 1.6, [[0, rgba(c, al * 0.5)], [1, rgba(c, 0)]]);
        star4(g, x, y, sz, rgba(r() > 0.3 ? '#ffffff' : c, al));
      }
    }
  }

  // Efeitos: tudo trabalha só dentro de R = [x, y, w, h] (a área do objeto + folga), em pixels do canvas.
  // Os buffers são compartilhados: fora de R podem ter sobra de outra camada, mas nada lê fora de R.
  const blit = (g, src, R, dx = 0, dy = 0) => g.drawImage(src, R[0], R[1], R[2], R[3], R[0] + dx, R[1] + dy, R[2], R[3]);
  function silhouette(src, color, name, R) {
    const c = buf(name), g = c.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(R[0], R[1], R[2], R[3]);
    blit(g, src, R);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(R[0], R[1], R[2], R[3]);
    g.globalCompositeOperation = 'source-over';
    return c;
  }
  // aplica os efeitos da camada; sem efeito nenhum, usa a imagem como está (sem cópia)
  function finish(src, L, fin, R = [0, 0, src.width, src.height]) {
    const fx = L.fx, a = fx.adj;
    if (!fx.outline.on && !fx.glow.on && !fx.shadow.on && a.bright === 100 && a.contrast === 100 && a.sat === 100 && !(a.blur > 0)) return src;
    const ctx = fin.getContext('2d');
    ctx.clearRect(0, 0, fin.width, fin.height);
    if (R[2] > 0 && R[3] > 0) composite(ctx, src, L, R);
    return fin;
  }
  function composite(ctx, src, L, R) {
    const fx = L.fx, a = fx.adj, k = RS; // medidas dos efeitos são em pixels do documento
    let shape = src;
    if (a.bright !== 100 || a.contrast !== 100 || a.sat !== 100 || a.blur > 0) {
      const c = buf('adj'), g = c.getContext('2d');
      g.clearRect(R[0], R[1], R[2], R[3]);
      g.filter = `brightness(${a.bright}%) contrast(${a.contrast}%) saturate(${a.sat}%)` + (a.blur > 0 ? ` blur(${a.blur * k}px)` : '');
      blit(g, src, R); g.filter = 'none';
      shape = c;
    }
    if (fx.outline.on && fx.outline.w > 0) {
      const sil = silhouette(shape, fx.outline.color, 'sil', R);
      const c = buf('ol'), g = c.getContext('2d');
      g.clearRect(R[0], R[1], R[2], R[3]);
      const w = fx.outline.w * k;
      for (const r of w > 3 ? [w, w * 0.5] : [w]) {
        const n = Math.max(12, Math.ceil(r * 2.2));
        for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; blit(g, sil, R, Math.cos(t) * r, Math.sin(t) * r); }
      }
      blit(g, shape, R);
      shape = c;
    }
    ctx.save();
    if (fx.shadow.on) {
      const s = silhouette(shape, fx.shadow.color, 'sh', R);
      ctx.save(); ctx.globalAlpha = fx.shadow.alpha;
      if (fx.shadow.blur > 0) ctx.filter = `blur(${fx.shadow.blur * k}px)`;
      blit(ctx, s, R, fx.shadow.x * k, fx.shadow.y * k); ctx.restore();
    }
    if (fx.glow.on) {
      const s = silhouette(shape, fx.glow.color, 'gl', R);
      ctx.save(); ctx.filter = `blur(${fx.glow.size * k}px)`;
      for (let i = 0; i < fx.glow.str; i++) blit(ctx, s, R);
      ctx.restore();
    }
    blit(ctx, shape, R);
    ctx.restore();
  }

  // ---------------- Fundo ----------------
  const BG = {
    ceu: { name: 'Céu', stops: [[0, '#4f9ff2'], [0.65, '#a9dcff'], [1, '#d9f3ff']], sun: '#fff6a8', cloud: 'rgba(255,255,255,0.93)', cloud2: 'rgba(222,236,248,0.93)' },
    por: { name: 'Pôr do sol', stops: [[0, '#2d2a6e'], [0.45, '#d8577a'], [0.75, '#ff9a5a'], [1, '#ffd08a']], sun: '#ffd36b', sunY: 0.6, cloud: 'rgba(255,196,180,0.85)', cloud2: 'rgba(230,140,140,0.85)' },
    noite: { name: 'Noite', stops: [[0, '#060a24'], [1, '#26366f']], moon: true, stars: '#ffffff', cloud: 'rgba(120,130,175,0.45)', cloud2: 'rgba(90,100,150,0.45)' },
    amanhecer: { name: 'Amanhecer', stops: [[0, '#5b7fc9'], [0.55, '#f3a6a0'], [1, '#ffe2b0']], sun: '#fff1b0', sunY: 0.55, cloud: 'rgba(255,225,225,0.9)', cloud2: 'rgba(240,180,190,0.9)' },
    nublado: { name: 'Nublado', stops: [[0, '#7d8a9c'], [1, '#c9d2dc']], cloud: 'rgba(236,239,243,0.96)', cloud2: 'rgba(188,196,207,0.96)', cloudMul: 2.4, cloudBig: 1.5 },
    tempestade: { name: 'Tempestade', stops: [[0, '#151a24'], [1, '#434c5c']], cloud: 'rgba(70,78,92,0.95)', cloud2: 'rgba(45,51,62,0.95)', cloudMul: 1.5, cloudBig: 1.4, rain: true, bolt: true },
    neve: { name: 'Neve', stops: [[0, '#93abc8'], [1, '#eaf1f8']], cloud: 'rgba(245,248,252,0.95)', cloud2: 'rgba(210,220,232,0.95)', cloudMul: 1.6, snow: true },
    aurora: { name: 'Aurora', stops: [[0, '#02061a'], [1, '#123048']], stars: '#ffffff', moon: true, aurora: true, cloud: 'rgba(110,130,170,0.35)', cloud2: 'rgba(80,100,140,0.35)', cloudMul: 0.5 },
    agua: { name: 'Embaixo d’água', stops: [[0, '#2b86c8'], [0.5, '#145a96'], [1, '#062a52']], rays: true, bubbles: true },
    nether: { name: 'Inferno', stops: [[0, '#2a0606'], [1, '#8c2a10']], embers: true },
    end: { name: 'Fim', stops: [[0, '#07050f'], [1, '#2c1f45']], stars: '#d9b8ff' },
    cor: { name: 'Cor sólida' },
    grad: { name: 'Gradiente' },
    imagem: { name: 'Imagem' },
  };
  const SKY_DEF = { sunX: 0.18, sunSize: 1, cloudAmt: 10, cloudY: 0.42, cloudSize: 1, weather: 'auto', ownColors: false, sky1: '#4f9ff2', sky2: '#d9f3ff', glow: 0 };
  const sky = (L, k) => (L[k] === undefined || L[k] === null) ? SKY_DEF[k] : L[k];
  const isScenic = s => !!(BG[s] && BG[s].stops);
  function drawBackdrop(g, L, w = W(), h = H()) {
    const st = BG[L.style] || BG.ceu;
    if (L.style === 'cor') { g.fillStyle = L.c1; g.fillRect(0, 0, w, h); return; }
    if (L.style === 'grad') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, L.c1); gr.addColorStop(1, L.c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); return; }
    if (L.style === 'imagem') {
      g.fillStyle = '#222'; g.fillRect(0, 0, w, h);
      const img = getImg(L.img);
      if (img) {
        const k = Math.max(w / img.width, h / img.height);
        if (L.imgBlur > 0) g.filter = `blur(${L.imgBlur * RS}px)`;
        const pad = L.imgBlur * 2;
        g.drawImage(img, (w - img.width * k) / 2 - pad, (h - img.height * k) / 2 - pad, img.width * k + pad * 2, img.height * k + pad * 2);
        g.filter = 'none';
      }
      if (L.dim > 0) { g.fillStyle = `rgba(0,0,0,${L.dim})`; g.fillRect(0, 0, w, h); }
      return;
    }
    // cada efeito usa um sorteio próprio: mexer num controle não embaralha os outros
    const rr = n => PX.rng((L.seed | 0) * 31 + n);
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (sky(L, 'ownColors')) { gr.addColorStop(0, sky(L, 'sky1')); gr.addColorStop(1, sky(L, 'sky2')); }
    else for (const [o, c] of st.stops) gr.addColorStop(o, c);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cell = Math.max(2, Math.round(h / 40));
    const px = v => Math.round(v / cell) * cell;
    if (st.stars) { const r = rr(1); for (let i = 0; i < 160; i++) {
      g.globalAlpha = 0.3 + r() * 0.7; g.fillStyle = st.stars;
      const s = r() < 0.15 ? cell * 0.5 : cell * 0.25;
      g.fillRect(r() * w, r() * h * 0.85, s, s);
    } }
    g.globalAlpha = 1;
    if (st.aurora) {   // faixas onduladas em colunas de pixel
      const r = rr(2), bands = [['#3dffa8', 0.22, 0], ['#58e0ff', 0.3, 2.1], ['#b26bff', 0.17, 4.2]];
      for (const [col, y, ph] of bands) {
        const f1 = 1.5 + r() * 2, f2 = 4 + r() * 3;
        for (let x = 0; x < w; x += cell) {
          const t = x / w, yy = h * (y + 0.06 * Math.sin(t * f1 * 6.28 + ph) + 0.02 * Math.sin(t * f2 * 6.28)), hh = h * (0.12 + 0.08 * Math.sin(t * 9 + ph));
          const a = 0.25 + 0.25 * Math.sin(t * 13 + ph * 2) ** 2;
          const gg = g.createLinearGradient(0, yy, 0, yy + hh);
          gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(0.6, col); gg.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = a; g.fillStyle = gg; g.fillRect(x, px(yy), cell, hh);
        }
      }
      g.globalAlpha = 1;
    }
    if (sky(L, 'glow') > 0) {   // brilho no horizonte
      const gg = g.createLinearGradient(0, h * 0.35, 0, h);
      gg.addColorStop(0, 'rgba(255,190,120,0)'); gg.addColorStop(1, `rgba(255,190,120,${sky(L, 'glow')})`);
      g.fillStyle = gg; g.fillRect(0, 0, w, h);
    }
    if (st.rays) {   // raios de luz entrando na água
      const r = rr(3);
      for (let i = 0; i < 7; i++) {
        const x = r() * w, bw = w * (0.03 + r() * 0.05), sk = w * (0.08 + r() * 0.1);
        g.globalAlpha = 0.07 + r() * 0.08; g.fillStyle = '#d8f4ff';
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + bw, 0); g.lineTo(x + bw * 2.5 + sk, h); g.lineTo(x + sk, h); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (L.sun && (st.sun || st.moon)) {
      const s = h * 0.1 * sky(L, 'sunSize'), x = w * sky(L, 'sunX') - s / 2 + h * 0.05, y = h * ((L.sunY ?? st.sunY) || 0.14);
      g.fillStyle = st.moon ? 'rgba(220,225,255,0.18)' : 'rgba(255,250,200,0.35)';
      g.fillRect(x - s * 0.35, y - s * 0.35, s * 1.7, s * 1.7);
      g.fillStyle = st.moon ? '#e9ecf5' : st.sun; g.fillRect(x, y, s, s);
      if (st.moon) { g.fillStyle = '#c5c9d8'; g.fillRect(x + s * 0.2, y + s * 0.25, s * 0.2, s * 0.2); g.fillRect(x + s * 0.6, y + s * 0.55, s * 0.25, s * 0.2); }
    }
    if (st.embers && L.clouds) { const r = rr(4); for (let i = 0; i < 90; i++) {
      g.globalAlpha = 0.4 + r() * 0.6; g.fillStyle = r() > 0.5 ? '#ffb347' : '#ff6a2a';
      const s = cell * (0.25 + r() * 0.35); g.fillRect(r() * w, r() * h, s, s);
    } }
    g.globalAlpha = 1;
    if (st.cloud && L.clouds) {
      const r = rr(5), n = Math.round(sky(L, 'cloudAmt') * (st.cloudMul || 1)), big = sky(L, 'cloudSize') * (st.cloudBig || 1);
      for (let i = 0; i < n; i++) {
        const cw = Math.round((8 + ((r() * 16) | 0)) * big), rows = Math.max(2, Math.round((2 + (r() > 0.5 ? 1 : 0)) * Math.sqrt(big)));
        const x0 = px(r() * (w + cw * cell)) - cw * cell / 2;
        const y0 = px(r() * h * sky(L, 'cloudY')) + cell;
        for (let row = 0; row < rows; row++) {
          const inL = row === 0 ? 1 + ((r() * 3) | 0) : 0, inR = row === 0 ? 1 + ((r() * 3) | 0) : 0;
          g.fillStyle = row === rows - 1 ? st.cloud2 : st.cloud;
          g.fillRect(x0 + inL * cell, y0 + row * cell, (cw - inL - inR) * cell, cell);
        }
      }
    }
    if (st.bolt && L.sun !== false) {   // raio da tempestade
      const r = rr(6); let x = w * (0.84 + r() * 0.1), y = h * 0.1;
      const fl = g.createRadialGradient(x, y, 0, x, y, h * 0.6);
      fl.addColorStop(0, 'rgba(200,220,255,0.35)'); fl.addColorStop(1, 'rgba(200,220,255,0)');
      g.fillStyle = fl; g.fillRect(0, 0, w, h);
      const pts = [[x, y]];
      while (y < h * 0.85) { y += h * (0.05 + r() * 0.06); x += (r() - 0.55) * w * 0.07; pts.push([x, y]); }
      g.save(); g.lineJoin = 'miter'; g.strokeStyle = 'rgba(170,200,255,0.4)'; g.lineWidth = cell * 2.2;
      g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke();
      g.strokeStyle = '#f4f8ff'; g.lineWidth = cell * 0.6; g.stroke(); g.restore();
    }
    const wt = sky(L, 'weather'), rain = wt === 'chuva' || (wt === 'auto' && st.rain), snow = wt === 'neve' || (wt === 'auto' && st.snow);
    if (rain) { const r = rr(7); g.fillStyle = 'rgba(190,210,240,0.4)'; for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, l = cell * (0.8 + r() * 1.2); g.fillRect(px(x), px(y), Math.max(1, cell * 0.2), l);
    } }
    if (snow) { const r = rr(8); for (let i = 0; i < 220; i++) {
      g.globalAlpha = 0.6 + r() * 0.4; g.fillStyle = '#ffffff'; const s = cell * (r() < 0.25 ? 0.5 : 0.3); g.fillRect(r() * w, r() * h, s, s);
    } g.globalAlpha = 1; }
    if (st.bubbles) { const r = rr(9); g.strokeStyle = 'rgba(210,240,255,0.6)'; g.lineWidth = Math.max(1, cell * 0.12); for (let i = 0; i < 40; i++) {
      const s = cell * (0.3 + r() * 0.5); g.strokeRect(r() * w, h * (0.15 + r() * 0.85), s, s);
    } }
  }

  // ---------------- Camadas 2D ----------------
  const fontStr = L => `${L.size}px "${L.font}"`;
  const fontWait = new Set();
  function ensureFont(L) {
    const f = fontStr(L);
    if (document.fonts && !document.fonts.check(f) && !fontWait.has(f)) {
      fontWait.add(f);
      document.fonts.load(f).then(() => bumpAssets());
    }
  }
  function textMetrics(L) {
    const g = vctx; g.save(); g.font = fontStr(L);
    const lines = String(L.text).split('\n');
    const widths = lines.map(t => g.measureText(t).width);
    g.restore();
    const lh = L.size * L.lineH;
    return { lines, lh, w: Math.max(1, ...widths), h: lh * lines.length };
  }
  function drawText(g, L) {
    ensureFont(L);
    const m = textMetrics(L);
    g.save(); g.translate(L.x, L.y); g.rotate(rad(L.rot));
    g.font = fontStr(L); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    m.lines.forEach((t, i) => {
      const y = -m.h / 2 + m.lh * (i + 0.5);
      if (L.strokeW > 0) { g.strokeStyle = L.stroke; g.lineWidth = L.strokeW * 2; g.strokeText(t, 0, y); }
      if (L.gradient) {
        const gr = g.createLinearGradient(0, y - L.size * 0.45, 0, y + L.size * 0.45);
        gr.addColorStop(0, L.fill); gr.addColorStop(1, L.fill2); g.fillStyle = gr;
      } else g.fillStyle = L.fill;
      g.fillText(t, 0, y);
    });
    g.restore();
  }
  function itemSource(L) { return L.img ? getImg(L.img) : PX.sprite(L.sprite); }
  function glinted(src) {
    const sw = src.width, sh = src.height, k = Math.max(1, Math.round(128 / Math.max(sw, sh)));
    const c = PX.canvas(sw * k, sh * k), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, 0, c.width, c.height);
    [[0, 0], [0.3, 0.55], [0.4, 0.1], [0.62, 0.6], [0.75, 0.1], [1, 0.4]].forEach(([o, a]) => gr.addColorStop(o, `rgba(180,90,255,${a})`));
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function drawItem(g, L) {
    const s = itemSource(L); if (!s) return;
    const src = L.glint ? glinted(s) : s;
    const sw = s.width, sh = s.height, k = L.size / Math.max(sw, sh);
    g.save(); g.translate(L.x, L.y); g.rotate(rad(L.rot)); g.scale(L.flip ? -1 : 1, 1);
    g.imageSmoothingEnabled = !!L.img && Math.max(sw, sh) > 64;
    g.drawImage(src, -sw * k / 2, -sh * k / 2, sw * k, sh * k);
    g.restore();
  }
  function drawImageLayer(g, L) {
    const img = getImg(L.src); if (!img) return;
    const w = img.width * L.scale, h = img.height * L.scale;
    g.save(); g.translate(L.x, L.y); g.rotate(rad(L.rot)); g.scale(L.flip ? -1 : 1, 1);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }
  function bounds2D(L) {
    if (L.type === 'text') { const m = textMetrics(L); return { cx: L.x, cy: L.y, w: m.w + L.strokeW * 2, h: m.h, rot: L.rot }; }
    if (L.type === 'item') {
      const s = itemSource(L); const sw = s ? s.width : 1, sh = s ? s.height : 1, k = L.size / Math.max(sw, sh);
      return { cx: L.x, cy: L.y, w: sw * k, h: sh * k, rot: L.rot };
    }
    if (L.type === 'image') { const img = getImg(L.src); return { cx: L.x, cy: L.y, w: img ? img.width * L.scale : 100, h: img ? img.height * L.scale : 100, rot: L.rot }; }
    // luzes: só um "pegador" no centro (vinheta e luz lateral pegam a tela toda, então só pela lista)
    if (L.type === 'light' && L.kind !== 'vignette' && L.kind !== 'side') { const s = Math.round(H() * 0.12); return { cx: L.x, cy: L.y, w: s, h: s, rot: 0 }; }
    return null;
  }

  // ---------------- Gizmo ----------------
  const GZ_COL = { x: '#ff4d57', y: '#4d82ff', z: '#3ddc84', v: '#ffd23f' };
  const docPerCss = () => W() / (overlay.getBoundingClientRect().width || W());
  function gizmoTarget() {
    const L = selLayer();
    if (!L || !L.visible || !is3D(L) || buildMode || camHidden(L)) return null;
    if (editing) return { L, part: editPart, mode: editPart ? 'rotate' : gizmoMode };
    return { L, part: null, mode: gizmoMode };
  }
  let gzHover = null, gzActive = null;
  function currentGizmo() {
    const t = gizmoTarget(); if (!t) return null;
    const g = R3.gizmo(t.L, t.part, W(), H(), (coarse ? 92 : 72) * docPerCss());
    return g && Object.assign(g, t);
  }
  function drawGizmo(g) {
    const k = docPerCss(), active = gzActive || gzHover;
    const hl = (type, axis) => active && active.type === type && active.axis === axis;
    octx.save(); octx.lineCap = 'round'; octx.lineJoin = 'round';
    if (g.mode === 'rotate') {
      for (const pass of [false, true]) {
        for (const ax of ['v', 'x', 'y', 'z']) {
          const r = g.rings[ax], on = hl('ring', ax);
          octx.strokeStyle = on ? '#ffffff' : GZ_COL[ax];
          octx.globalAlpha = pass ? 1 : 0.28;
          octx.lineWidth = (on ? 4 : pass ? 2.6 : 1.6) * k;
          octx.beginPath();
          for (let i = 0; i < r.pts.length - 1; i++) {
            const a = r.pts[i], b = r.pts[i + 1];
            if (ax !== 'v' && (a.front && b.front) !== pass) continue;
            if (ax === 'v' && !pass) continue;
            octx.moveTo(a.x, a.y); octx.lineTo(b.x, b.y);
          }
          octx.stroke();
        }
      }
    } else {
      for (const ax of ['x', 'y', 'z']) {
        const a = g.arrows[ax], on = hl('arrow', ax), col = on ? '#ffffff' : GZ_COL[ax];
        const dx = a.end.x - g.c.x, dy = a.end.y - g.c.y, len = Math.hypot(dx, dy);
        if (len < 6 * k) continue;
        const ux = dx / len, uy = dy / len, hs = 11 * k;
        octx.strokeStyle = col; octx.fillStyle = col; octx.lineWidth = (on ? 4 : 3) * k;
        octx.beginPath(); octx.moveTo(g.c.x, g.c.y); octx.lineTo(a.end.x - ux * hs, a.end.y - uy * hs); octx.stroke();
        octx.beginPath(); octx.moveTo(a.end.x, a.end.y);
        octx.lineTo(a.end.x - ux * hs * 1.6 - uy * hs * 0.7, a.end.y - uy * hs * 1.6 + ux * hs * 0.7);
        octx.lineTo(a.end.x - ux * hs * 1.6 + uy * hs * 0.7, a.end.y - uy * hs * 1.6 - ux * hs * 0.7);
        octx.closePath(); octx.fill();
      }
      const s = 9 * k, on = hl('free');
      octx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.85)'; octx.strokeStyle = '#111'; octx.lineWidth = 1.5 * k;
      octx.fillRect(g.c.x - s, g.c.y - s, s * 2, s * 2); octx.strokeRect(g.c.x - s, g.c.y - s, s * 2, s * 2);
    }
    octx.restore();
  }
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches; // dedo: alvos maiores
  function hitGizmo(g, p) {
    const k = docPerCss(), tol = (coarse ? 20 : 10) * k;
    if (g.mode === 'move') {
      if (Math.abs(p.x - g.c.x) <= (coarse ? 18 : 11) * k && Math.abs(p.y - g.c.y) <= (coarse ? 18 : 11) * k) return { type: 'free' };
      let best = null;
      for (const ax of ['x', 'y', 'z']) {
        const d = segDist(p, g.c, g.arrows[ax].end);
        if (d < tol && (!best || d < best.d)) best = { type: 'arrow', axis: ax, d };
      }
      return best;
    }
    let best = null;
    for (const ax of ['x', 'y', 'z', 'v']) {
      const pts = g.rings[ax].pts;
      for (let i = 0; i < pts.length - 1; i++) {
        // na frente ganha da parte de trás quando os dois estão perto
        const d = segDist(p, pts[i], pts[i + 1]) - (ax === 'v' || (pts[i].front && pts[i + 1].front) ? 3 * k : 0);
        if (d < tol && (!best || d < best.d)) best = { type: 'ring', axis: ax, d, i };
      }
    }
    return best;
  }

  function drawOverlay() {
    sized(overlay);
    octx.setTransform(RS, 0, 0, RS, 0, 0); // desenha em pixels do documento
    octx.clearRect(0, 0, W(), H());
    for (const Lp of S.layers) {
      if (Lp.type !== 'lamp' || !Lp.visible || Lp.show) continue;
      const bb = R3.screenBox(Lp, W(), H());
      if (bb) { octx.save(); octx.font = Math.round(H() * 0.05) + 'px sans-serif'; octx.textAlign = 'center'; octx.textBaseline = 'middle'; octx.fillText('💡', (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); octx.restore(); }
    }
    const V = viewCam();
    if (V) { // olhando pela câmera: moldura, terços e o nome dela (só no editor)
      const k = Math.max(1, W() / 640);
      octx.save();
      octx.strokeStyle = 'rgba(255,210,63,.9)'; octx.lineWidth = 3 * k; octx.strokeRect(1.5 * k, 1.5 * k, W() - 3 * k, H() - 3 * k);
      octx.strokeStyle = 'rgba(255,255,255,.18)'; octx.lineWidth = k; octx.beginPath();
      for (const f of [1 / 3, 2 / 3]) { octx.moveTo(W() * f, 0); octx.lineTo(W() * f, H()); octx.moveTo(0, H() * f); octx.lineTo(W(), H() * f); }
      octx.stroke();
      octx.font = `700 ${Math.round(13 * k)}px Inter, sans-serif`;
      const txt = 'Câmera ' + V.name + (AN && AN.isPlaying() ? '' : ' · WASD anda · arraste olha'), tw = octx.measureText(txt).width;
      octx.fillStyle = 'rgba(0,0,0,.55)'; octx.fillRect(W() - tw - 22 * k, H() - 30 * k, tw + 14 * k, 22 * k);
      octx.fillStyle = '#ffd23f'; octx.textBaseline = 'middle'; octx.fillText(txt, W() - tw - 15 * k, H() - 19 * k);
      octx.restore();
    }
    const L = selLayer();
    if (!L || !L.visible || L.type === 'backdrop' || camHidden(L)) { updateFloatbar(null); return; }
    octx.save();
    octx.strokeStyle = buildMode ? '#46c96f' : editing ? 'rgba(255,59,71,0.55)' : 'rgba(255,59,71,0.9)';
    octx.lineWidth = Math.max(2, W() / 640);
    octx.setLineDash([10, 7]);
    let box = null;
    if (is3D(L)) {
      box = R3.screenBox(L, W(), H());
      if (box) octx.strokeRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      if (editing && editPart) {
        const pb = R3.partBox(L, editPart, W(), H());
        if (pb) { octx.setLineDash([]); octx.strokeStyle = '#ffd23f'; octx.strokeRect(pb[0] - 3, pb[1] - 3, pb[2] - pb[0] + 6, pb[3] - pb[1] + 6); }
      }
    } else {
      const b = bounds2D(L);
      if (b) {
        octx.translate(b.cx, b.cy); octx.rotate(rad(b.rot));
        octx.strokeRect(-b.w / 2 - 4, -b.h / 2 - 4, b.w + 8, b.h + 8);
        box = [b.cx - b.w / 2, b.cy - b.h / 2, b.cx + b.w / 2, b.cy + b.h / 2];
      }
    }
    octx.restore();
    const g = currentGizmo();
    if (g) drawGizmo(g);
    if (buildMode) {
      octx.font = `600 ${Math.round(H() / 34)}px Inter, sans-serif`;
      octx.fillStyle = 'rgba(0,0,0,.55)'; octx.fillRect(10, 10, H() / 2.1, H() / 22);
      octx.fillStyle = '#7dff9f'; octx.fillText('MODO CONSTRUIR · ' + PX.block(buildBlock).name, 18, 10 + H() / 30);
    }
    updateFloatbar(box);
  }

  // ---------------- dica de baixo (muda conforme o que está acontecendo) e ajuda ----------------
  const touchUI = matchMedia('(pointer: coarse)').matches;
  let hintTxt = '';
  function updateHint(L) {
    const el = document.querySelector('.hint'); if (!el) return;
    const tq = touchUI ? 'Toque' : 'Clique', bar = innerWidth <= 820 ? 'na barra de baixo' : 'na barra da esquerda';
    let t;
    if (editing) t = editPart ? `Arraste para girar: ${PART_NAMES[editPart].toLowerCase()} · ${tq} em outra parte para trocar · Concluir termina` : `${tq} num braço, perna ou cabeça e arraste para girar · Concluir termina`;
    else if (buildMode) t = touchUI ? 'Toque numa face para pôr bloco · Construir de novo sai do modo' : 'Clique numa face para pôr bloco · botão direito (ou Alt + clique) tira · B sai do modo';
    else if (L && is3D(L)) t = (touchUI ? 'Arraste o objeto para mover · arraste no vazio para girar a câmera' : 'Arraste o objeto ou as setas para mover · R gira') + (posableOf(L).length ? ' · Editar pose mexe braços e pernas' : '');
    else if (L) t = 'Arraste para mover · Ajustes muda tamanho, cor e texto';
    else t = touchUI ? `Toque num ícone ${bar} para pôr algo na cena · toque num objeto para selecionar` : `Escolha algo ${bar} para pôr na cena · clique num objeto para selecionar · arraste no vazio para girar a câmera` + (!touchUI ? ' · Espaço toca' : '');
    document.body.classList.toggle('has-sel', !!L);
    if (t !== hintTxt) { hintTxt = t; el.textContent = t; }
  }
  const HELP = [
    ['Espaço', 'tocar / pausar'], ['K', 'marcar quadro-chave do selecionado'], [', e .', 'quadro anterior / próximo'],
    ['Arrastar no vazio', 'girar a câmera'], ['Roda do mouse', 'aproximar e afastar'], ['W A S D', 'andar com a câmera, como no Minecraft'],
    ['E / Q', 'subir / descer a câmera'], ['V', 'trocar de câmera'], ['G / R', 'mover / girar o selecionado'], ['P', 'editar a pose do jogador ou mob'],
    ['I / L', 'painel de ajustes / camadas'], ['F', 'tela cheia'], ['Ctrl+Z / Ctrl+Y', 'desfazer / refazer'], ['Ctrl+D', 'duplicar'],
    ['Ctrl+S', 'salvar o projeto'], ['Del', 'apagar o selecionado (ou o quadro-chave clicado)'], ['Esc', 'voltar um passo / tirar a seleção'],
  ];
  function showHelp() {
    if (document.querySelector('.modal.help')) return;
    const close = () => { dlg.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const dlg = h('div', { class: 'modal help', onclick: e => { if (e.target === dlg) close(); } },
      h('div', { class: 'modal-box' }, h('h3', {}, 'Atalhos e dicas'),
        h('div', { class: 'muted' }, 'No celular: arraste no vazio para girar a câmera, use dois dedos para aproximar, e o botão de controle na barra do objeto liga um direcional para andar com ele.'),
        h('table', { class: 'keys' }, HELP.map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v)))),
        h('div', { class: 'btns end' }, h('button', { class: 'primary', onclick: close }, 'Entendi'))));
    document.body.append(dlg);
    document.addEventListener('keydown', onKey, true);
  }

  // ---------------- Barra flutuante sobre a seleção ----------------
  let floatKey = '';
  function updateFloatbar(box) {
    padSync();
    { const L = selLayer(); updateHint(L && L.type !== 'backdrop' ? L : null); }
    const fb = $('#floatbar'), L = selLayer();
    if (!L || !box || L.type === 'backdrop') { fb.hidden = true; floatKey = ''; return; }
    const key = [L.id, editing, editPart, gizmoMode, buildMode, prefs.plane, prefs.pad].join('|');
    if (key !== floatKey) {
      floatKey = key;
      fb.innerHTML = '';
      const b = (label, on, cls, title) => h('button', { class: cls, title, onclick: e => { e.stopPropagation(); on(); } }, label);
      const sep = () => h('span', { class: 'fb-sep' });
      if (editing) {
        fb.append(h('span', { class: 'fb-label' }, editPart ? PART_NAMES[editPart] : 'Arraste uma parte do corpo'));
        if (editPart) fb.append(b('↺ Zerar', () => { L.pose[editPart] = [0, 0, 0]; changed(true); }, '', 'Volta esta parte para a posição normal'));
        fb.append(sep(), b([ICON('check'), 'Concluir'], exitEdit, 'primary', 'Sair da edição (Esc)'));
      } else if (is3D(L)) {
        fb.append(b([ICON('move'), 'Mover'], () => setGizmo('move'), gizmoMode === 'move' ? 'on' : '', 'Setas para mover (G)'),
          b([ICON('rotate'), 'Girar'], () => setGizmo('rotate'), gizmoMode === 'rotate' ? 'on' : '', 'Anéis para girar (R)'),
          b(PLANES[prefs.plane], cyclePlane, '', 'Como o objeto anda ao arrastar: chão, altura ou plano da tela'),
          b(ICON('pad'), togglePad, prefs.pad ? 'on' : '', 'Direcional na tela (andar, subir e girar com o dedo)'), sep());
        if (posableOf(L).length) fb.append(b([ICON('pose'), 'Editar pose'], enterEdit, 'primary', 'Clique nas partes do corpo para girar cada uma (P)'), sep());
        else if (L.type === 'camera') fb.append(b([ICON('eye'), 'Olhar por ela'], () => setView(L.id), 'primary', 'Ver a cena por esta câmera (V)'), sep());
        else if (L.type === 'structure') fb.append(b([ICON('cube'), buildMode ? 'Construindo' : 'Construir'], () => { buildMode = !buildMode; refreshInspector(); markDirty(); }, buildMode ? 'on' : '', 'Colocar e tirar blocos clicando (B)'), sep());
        fb.append(b(ICON('gear'), () => setRight(true, 'props'), '', 'Ajustes (I)'), b(ICON('copy'), () => duplicate(L.id), '', 'Duplicar (Ctrl+D)'), b(ICON('trash'), () => removeLayer(L.id), '', 'Apagar (Del)'));
      } else {
        fb.append(b([ICON('gear'), 'Ajustes'], () => setRight(true, 'props')), b([ICON('copy'), 'Duplicar'], () => duplicate(L.id)), b([ICON('trash'), 'Apagar'], () => removeLayer(L.id)));
      }
    }
    fb.hidden = false;
    // a barra pode sair do palco (ex.: Shorts no celular), mas nunca da área visível em volta dele
    const k = 1 / docPerCss(), st = $('#stage').getBoundingClientRect(), wr = $('#stageWrap').getBoundingClientRect();
    fb.style.maxWidth = Math.max(120, wr.width - 12) + 'px';
    const fw = fb.offsetWidth, fh = fb.offsetHeight;
    const minX = wr.left - st.left + 6, maxX = wr.right - st.left - fw - 6;
    const minY = wr.top - st.top + 6, maxY = wr.bottom - st.top - fh - 6;
    let x = (box[0] + box[2]) / 2 * k - fw / 2, y = box[1] * k - fh - 12;
    if (y < minY) y = box[3] * k + 12;
    y = Math.max(minY, Math.min(maxY, y));
    x = Math.max(minX, Math.min(maxX, x));
    // celular: se sobra uma faixa vazia acima do palco, a barra fica nela e não cobre a imagem
    const ar = $('#stage').parentElement.getBoundingClientRect(), above = st.top - ar.top;
    if (innerWidth <= 820 && above >= fh + 12) { y = -fh - 8; x = Math.max(minX, Math.min(maxX, st.width / 2 - fw / 2)); }
    fb.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  // ---- direcional na tela (celular): joystick anda pelo chão, botões sobem/descem e giram ----
  const pad = h('div', { id: 'pad', hidden: true });
  const padVec = { x: 0, y: 0, up: 0, rot: 0 };
  let padRaf = 0, padT = 0, padMoved = false;
  (function buildPad() {
    const base = h('div', { class: 'pad-base' }), knob = h('div', { class: 'pad-knob' }); base.append(knob);
        let pid = null, cx = 0, cy = 0;
    const setV = e => { const R = Math.max(30, base.getBoundingClientRect().width / 2 - 12); let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } padVec.x = dx / R; padVec.y = dy / R; knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    base.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pid = e.pointerId; try { base.setPointerCapture(pid); } catch (err) { /* teste */ } const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; setV(e); padStart(); });
    base.addEventListener('pointermove', e => { if (e.pointerId === pid) setV(e); });
    const end = e => { if (e.pointerId !== pid) return; pid = null; padVec.x = padVec.y = 0; knob.style.transform = ''; };
    base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
    const hold = (label, key, val, title) => {
      const b = h('button', { class: 'pad-btn', title }, label);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* teste */ } padVec[key] = val; padStart(); });
      const off = () => { padVec[key] = 0; };
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
      return b;
    };
    pad.append(base, h('div', { class: 'pad-side' }, hold('▲', 'up', 1, 'Subir'), hold('▼', 'up', -1, 'Descer')),
      h('div', { class: 'pad-side' }, hold('⟲', 'rot', 1, 'Girar para a esquerda'), hold('⟳', 'rot', -1, 'Girar para a direita')));
    $('#stage').append(pad);
  })();
  function padStart() { if (!padRaf) { padT = 0; padRaf = requestAnimationFrame(padStep); } }
  function padStep(now) {
    const L = selLayer(), v = padVec;
    if (!L || !is3D(L) || (!v.x && !v.y && !v.up && !v.rot)) { padRaf = 0; if (padMoved) { padMoved = false; commit(); refreshInspector(); } return; }
    const dt = Math.min(0.05, (now - (padT || now)) / 1000); padT = now;
    const th = S.cam.theta, sp = Math.max(1.6, S.cam.dist * 0.45) * dt;
    const fx = -Math.sin(th), fz = -Math.cos(th), rx = Math.cos(th), rz = -Math.sin(th); // "para frente" e "para a direita" no chão, vistos pela câmera
    L.x = r3(L.x + (rx * v.x - fx * v.y) * sp); L.z = r3(L.z + (rz * v.x - fz * v.y) * sp);
    if (v.up) L.y = r3(L.y + v.up * sp * 0.8);
    if (v.rot) { L.ry = Math.round(((L.ry || 0) + v.rot * 140 * dt) * 10) / 10; if (L.ry > 180) L.ry -= 360; if (L.ry < -180) L.ry += 360; }
    padMoved = true; markDirty();
    padRaf = requestAnimationFrame(padStep);
  }
  function padSync() {
    const L = selLayer();
    pad.hidden = !(prefs.pad && L && L.visible && is3D(L) && !editing && !buildMode);
    // se sobra espaço vazio embaixo do palco, o direcional desce pra lá e não cobre a imagem
    if (!pad.hidden) {
      const st = $('#stage').getBoundingClientRect(), below = $('#stage').parentElement.getBoundingClientRect().bottom - st.bottom;
      pad.style.bottom = below >= pad.offsetHeight + 20 ? (10 - below) + 'px' : '';
    }
  }
  const PLANES = { ground: 'No chão', height: 'Na altura', screen: 'Na tela' };
  function cyclePlane() { prefs.plane = { ground: 'height', height: 'screen', screen: 'ground' }[prefs.plane] || 'ground'; localStorage.setItem('gsmaker.plane', prefs.plane); floatKey = ''; toast('Arrastar o objeto: ' + { ground: 'pelo chão', height: 'só para cima e para baixo', screen: 'no plano da tela' }[prefs.plane]); markOverlay(); }
  function togglePad() { prefs.pad = !prefs.pad; localStorage.setItem('gsmaker.pad', prefs.pad ? '1' : '0'); floatKey = ''; markOverlay(); }
  // arrastar um objeto: pelo chão (padrão), só na altura ou no plano da tela
  function planeHit(start, p, plane, py) { return plane === 'ground' ? R3.groundPoint({ y: py === undefined ? start.y : py }, p.nx, p.ny) : R3.planePoint(start, p.nx, p.ny); }
  // dedo é grosso: se o toque errou por pouco, procura o objeto em volta
  function hitTestFat(p, e) {
    const hit = hitTest(p);
    if (hit || !e || e.pointerType !== 'touch') return hit;
    for (const rr of [14, 28]) {
      const r = rr * docPerCss();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        const q = { x, y, nx: x / W() * 2 - 1, ny: -(y / H() * 2 - 1), cx: p.cx, cy: p.cy };
        const o = hitTest(q); if (o) return o;
      }
    }
    return null;
  }
  let inertiaRaf = 0;
  const stopInertia = () => { if (inertiaRaf) { cancelAnimationFrame(inertiaRaf); inertiaRaf = 0; } };
  function startInertia(vx, vy) {
    stopInertia(); let t = performance.now();
    const step = n => {
      const k = Math.min(3, (n - t) / 16.7); t = n;
      S.cam.theta += vx * k; S.cam.phi = Math.max(-1.45, Math.min(1.45, S.cam.phi + vy * k));
      const f = Math.pow(0.92, k); vx *= f; vy *= f; markDirty();
      if (Math.hypot(vx, vy) > 0.0004) inertiaRaf = requestAnimationFrame(step); else { inertiaRaf = 0; saveSoon(); }
    };
    inertiaRaf = requestAnimationFrame(step);
  }
  function setGizmo(m) { gizmoMode = m; markDirty(); }
  function enterEdit() {
    const L = selLayer(); if (!L || !posableOf(L).length) return;
    editing = true; editPart = null; buildMode = false;
    setRight(true, 'props'); // os controles da parte e o item na mão ficam no painel de ajustes
    refreshInspector(); markDirty();
  }
  function exitEdit() { editing = false; editPart = null; refreshInspector(); markDirty(); }

  // ---------------- Tamanho do documento ----------------
  function applyDocSize() {
    sized(view); sized(overlay);
    R3.resize(SW(), SH());
    $('#docSize').value = W() + 'x' + H();
    for (const b of document.querySelectorAll('[data-format]')) b.classList.toggle('on', b.dataset.format === (H() > W() ? 'tall' : W() === H() ? 'square' : 'wide'));
    fitStage(); markDirty();
  }
  function setDocSize(w, h) {
    const kx = w / W(), ky = h / H(), k = Math.min(kx, ky);
    // deitado <-> em pé (Shorts): afasta/aproxima a câmera e centraliza, pra cena continuar cabendo
    const wasTall = H() > W(), tall = h > w;
    if (tall && !wasTall) { S.cam.dist = +(S.cam.dist * 1.6).toFixed(2); S.cam.tx = +(S.cam.tx * 0.25).toFixed(2); }
    if (!tall && wasTall) { S.cam.dist = +(S.cam.dist / 1.6).toFixed(2); }
    for (const L of S.layers) {
      if (L.type === 'text' || L.type === 'item' || L.type === 'image') {
        L.x *= kx; L.y *= ky;
        if (L.type === 'image') L.scale *= k; else L.size = Math.round(L.size * k);
      }
    }
    S.doc = { w, h };
    applyDocSize(); commit();
  }
  function fitStage() {
    const wrap = $('#stageArea').getBoundingClientRect(), small = wrap.width < 700;
    const k = Math.max(0.01, Math.min((wrap.width - (small ? 16 : 40)) / W(), (wrap.height - (small ? 12 : 62)) / H()));
    $('#stage').style.width = Math.floor(W() * k) + 'px';
    $('#stage').style.height = Math.floor(H() * k) + 'px';
    // prévia na resolução da tela (até 2x em telas de alta densidade), em degraus pra não refazer tudo à toa
    const want = k * Math.min(window.devicePixelRatio || 1, 2);
    setRS(Math.max(0.25, Math.min(1, Math.ceil(want * 8) / 8)));
  }
  window.addEventListener('resize', fitStage);

  // ---------------- Histórico e salvamento ----------------
  const hist = { stack: [], i: -1 };
  let commitTimer = 0, saveTimer = 0, saveWarned = false;
  const snapshot = () => JSON.stringify({ doc: S.doc, light: S.light, fx: S.fx, layers: S.layers, anim: S.anim });
  function commit() {
    clearTimeout(commitTimer);
    const s = snapshot();
    if (hist.stack[hist.i] !== s) {
      hist.stack.splice(hist.i + 1); hist.stack.push(s);
      if (hist.stack.length > 80) hist.stack.shift();
      hist.i = hist.stack.length - 1;
    }
    saveSoon();
  }
  const commitSoon = () => { clearTimeout(commitTimer); commitTimer = setTimeout(commit, 350); };
  function restore(s) {
    const o = JSON.parse(s);
    S.doc = o.doc; S.light = o.light; S.fx = o.fx || {}; S.layers = o.layers;
    if (o.anim) { const t = S.anim ? S.anim.t : 0; S.anim = o.anim; S.anim.t = Math.min(t, S.anim.dur); }
    if (!selLayer()) { sel = null; buildMode = false; }
    if (AN) AN.resync();
    applyDocSize(); refreshAll();
  }
  function undo() { commit(); if (hist.i > 0) { hist.i--; restore(hist.stack[hist.i]); saveSoon(); } }
  function redo() { if (hist.i < hist.stack.length - 1) { hist.i++; restore(hist.stack[hist.i]); saveSoon(); } }

  function usedAssets() {
    const out = {};
    for (const L of S.layers) for (const k of ['skin', 'img', 'src']) if (L[k] && S.assets[L[k]]) out[L[k]] = S.assets[L[k]];
    return out;
  }
  const projectJSON = () => JSON.stringify({ app: 'animmaker', version: 1, doc: S.doc, cam: S.cam, light: S.light, fx: S.fx, layers: S.layers, anim: S.anim, view: S.view, assets: usedAssets() });
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); }
  function save() {
    try { localStorage.setItem('animmaker.v1', projectJSON()); }
    catch (e) { if (!saveWarned) { saveWarned = true; toast('Projeto grande demais pro salvamento automático: use "Salvar projeto".'); } }
  }
  function loadProject(o) {
    S.doc = o.doc || { w: 1280, h: 720 }; S.cam = Object.assign(defaultCam(), o.cam || {});
    S.light = Object.assign(defaultLight(), o.light || {});
    S.fx = Object.assign({}, o.fx || {});
    S.layers = o.layers || []; S.assets = o.assets || {}; S.view = o.view || null;
    // projeto do GsThumbMaker também abre: vira o começo de uma animação
    S.anim = Object.assign(AN ? AN.defaults() : {}, o.anim || {}, { t: 0 });
    for (const L of S.layers) {
      L.fx = Object.assign(defaultFx(), L.fx || {});
      if (L.type === 'player') L.pose = fullPose(L.pose || {});
      if (L.type === 'mob') { if (!MOBS.D[L.mob]) L.mob = 'zombie'; L.pose = mobPose(L.mob, L.pose || {}); L.held = L.held || { r: '', l: '' }; }
      if ((L.type === 'player' || L.type === 'mob') && !(L.heldTwist && typeof L.heldTwist === 'object')) L.heldTwist = { r: 0, l: 0 };
    }
    sel = null; buildMode = false;
  }

  // ---------------- Operações de camada ----------------
  function addLayer(L, select = true) {
    const top = S.layers.length;
    S.layers.splice(top, 0, L);
    if (select) sel = L.id;
    buildMode = false;
    changed(true);
  }
  function removeLayer(id) {
    const i = S.layers.findIndex(l => l.id === id); if (i < 0) return;
    S.layers.splice(i, 1);
    R3.drop(id); layerCache.delete(id); if (AN) AN.dropTracks(id);
    if (sel === id) { sel = null; buildMode = false; }
    changed(true);
  }
  function duplicate(id) {
    const L = S.layers.find(l => l.id === id); if (!L) return;
    const c = clone(L); c.id = newId(); c.name = L.name + ' (cópia)';
    if (is3D(c)) c.x += 1; else if ('x' in c && L.type !== 'backdrop') { c.x += 30; c.y += 30; }
    S.layers.splice(S.layers.indexOf(L) + 1, 0, c);
    if (AN) AN.copyTracks(L.id, c.id); // a cópia anda igual; o deslocamento de +1 vale só sem trilha de x
    sel = c.id; changed(true);
  }
  function moveLayer(id, dir) {
    const i = S.layers.findIndex(l => l.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= S.layers.length) return;
    [S.layers[i], S.layers[j]] = [S.layers[j], S.layers[i]];
    changed(true);
  }
  function select(id) {
    if (sel !== id) { buildMode = false; editing = false; editPart = null; }
    sel = id;
    refreshInspector(); refreshLayers(); markDirty();
    if (tab === 'anim') refreshLeft();
    if (AN) AN.drawTimeline();
  }
  function getBackdrop() {
    let b = S.layers.find(l => l.type === 'backdrop');
    if (!b) { b = mkBackdrop(); S.layers.unshift(b); }
    return b;
  }

  // changed(full): redesenha, agenda histórico; full=true também refaz painéis
  function changed(full) {
    markDirty(); commitSoon();
    if (full) { refreshInspector(); refreshLayers(); }
  }

  // ---------------- Interação no palco ----------------
  function docPt(e) {
    const r = overlay.getBoundingClientRect();
    const x = (e.clientX - r.left) * W() / r.width, y = (e.clientY - r.top) * H() / r.height;
    return { x, y, nx: x / W() * 2 - 1, ny: -(y / H() * 2 - 1), cx: e.clientX, cy: e.clientY };
  }
  // 2D (texto, item, imagem) tem prioridade; entre as camadas 3D vale a que está mais perto da câmera
  function hitTest(p) {
    let near = null, nearD = Infinity;
    for (const L of S.layers) {
      if (!L.visible || !is3D(L) || camHidden(L)) continue;
      const hit = R3.pick(L, p.nx, p.ny);
      if (hit && hit.distance < nearD) { near = L; nearD = hit.distance; }
    }
    for (let i = S.layers.length - 1; i >= 0; i--) {
      const L = S.layers[i];
      if (!L.visible || L.type === 'backdrop' || is3D(L)) continue;
      const b = bounds2D(L); if (!b) continue;
      const dx = p.x - b.cx, dy = p.y - b.cy, c = Math.cos(-rad(b.rot)), s = Math.sin(-rad(b.rot));
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return L;
    }
    return near;
  }
  function buildAction(L, p, remove) {
    const hit = R3.pick(L, p.nx, p.ny);
    const cell = hit && hit.object.userData.cell;
    if (remove) {
      if (!cell) return;
      if (L.blocks.length <= 1) return toast('A construção precisa de pelo menos 1 bloco.');
      L.blocks = L.blocks.filter(b => !(b[0] === cell[0] && b[1] === cell[1] && b[2] === cell[2]));
    } else {
      let c;
      if (cell) { const n = hit.face.normal; c = [cell[0] + Math.round(n.x), cell[1] + Math.round(n.y), cell[2] + Math.round(n.z)]; }
      else c = R3.groundCell(L, p.nx, p.ny);
      if (!c || L.blocks.some(b => b[0] === c[0] && b[1] === c[1] && b[2] === c[2])) return;
      L.blocks.push([c[0], c[1], c[2], buildBlock]);
    }
    markDirty(); commit(); refreshLayers();
  }

  // ---------- Encaixe ----------
  const r3 = v => +v.toFixed(3);
  // põe a camada L (construção ou jogador) na célula local `cell` da construção T, com o mesmo giro/tamanho dela
  function placeAt(L, T, cell) {
    const w = R3.localToWorld(T, cell);
    if (!w) return false;
    Object.assign(L, { x: r3(w.x), y: r3(w.y), z: r3(w.z) });
    if (L.type === 'structure') Object.assign(L, { rx: T.rx, ry: T.ry, rz: T.rz, scale: T.scale });
    return true;
  }
  // bloco novo entra em cima da coluna do bloco de origem de T
  function stackOn(L, T) {
    const top = Math.max(...T.blocks.filter(b => b[0] === 0 && b[2] === 0).map(b => b[1]), 0);
    placeAt(L, T, [0, top + 1, 0]);
  }
  // procura a face de bloco (de outra construção) sob o cursor e gruda L nela
  function snapTo(L, p) {
    let best = null;
    for (const T of S.layers) {
      if (T === L || !T.visible || T.type !== 'structure') continue;
      const hit = R3.pick(T, p.nx, p.ny);
      if (hit && hit.object.userData.cell && (!best || hit.distance < best.hit.distance)) best = { T, hit };
    }
    if (!best) return false;
    const c = best.hit.object.userData.cell, n = best.hit.face.normal;
    const nx = Math.round(n.x), ny = Math.round(n.y), nz = Math.round(n.z);
    if (L.type === 'structure') return placeAt(L, best.T, [c[0] + nx, c[1] + ny, c[2] + nz]);
    // jogador: em pé em cima do bloco; numa face do lado, em pé no espaço ao lado
    return placeAt(L, best.T, ny === 1 ? [c[0], c[1] + 1, c[2]] : [c[0] + nx, c[1] + (ny < 0 ? -2 : 0), c[2] + nz]);
  }

  let drag = null;
  // dois dedos na tela: pinça = zoom, arrastar = mover a câmera
  const touches = new Map();
  let pinch = null;
  const touchInfo = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  function touchDown(e) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size !== 2) return false;
    // o 2º dedo cancela o que o 1º estava fazendo (se mexeu em algo, guarda no histórico)
    if (drag && drag.moved && drag.L) commit();
    drag = null; gzActive = null;
    const t = touchInfo();
    pinch = { d0: Math.max(1, t.d), dist0: S.cam.dist, x: t.x, y: t.y, d: t.d, a: t.a };
    return true;
  }
  function touchMove(e) {
    if (!touches.has(e.pointerId)) return false;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinch || touches.size < 2) return false;
    const t = touchInfo(), V = viewCam();
    if (V) { // pela câmera: abrir os dedos anda pra frente, arrastar move de lado
      camMove(V, (t.d - pinch.d) * 0.02, -(t.x - pinch.x) * 0.01, (t.y - pinch.y) * 0.01);
      pinch.d = t.d; pinch.x = t.x; pinch.y = t.y; pinch.cam = true;
      markDirty(); return true;
    }
    S.cam.dist = Math.max(1, Math.min(40, pinch.dist0 * pinch.d0 / Math.max(1, t.d)));
    const { r, u } = R3.cameraBasis(), k = S.cam.dist * 0.0018, dx = t.x - pinch.x, dy = t.y - pinch.y;
    S.cam.tx += (-r.x * dx + u.x * dy) * k; S.cam.ty += (-r.y * dx + u.y * dy) * k; S.cam.tz += (-r.z * dx + u.z * dy) * k;
    let da = t.a - pinch.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    S.cam.theta += da; // girar os dois dedos gira a câmera
    pinch.x = t.x; pinch.y = t.y; pinch.a = t.a;
    markDirty();
    return true;
  }
  function touchUp(e) {
    touches.delete(e.pointerId);
    if (pinch && touches.size < 2) { if (pinch.cam) { commit(); refreshInspectorSoon(); } pinch = null; saveSoon(); return true; }
    return false;
  }

  // ---------------- Biblioteca de skins (feita no GsSkinMaker) ----------------
  const SKIN_FRONT = [[8, 8, 8, 8, 4, 0], [20, 20, 8, 12, 4, 8], [44, 20, 4, 12, 0, 8], [36, 52, 4, 12, 12, 8], [4, 20, 4, 12, 4, 20], [20, 52, 4, 12, 8, 20],
    [40, 8, 8, 8, 4, 0], [20, 36, 8, 12, 4, 8], [44, 36, 4, 12, 0, 8], [52, 52, 4, 12, 12, 8], [4, 36, 4, 12, 4, 20], [4, 52, 4, 12, 8, 20]];
  function skinGrid(onPick) {
    const list = SkinLib.list();
    if (!list.length) return h('div', { class: 'muted' }, 'Nenhuma skin salva ainda. Crie uma no GsSkinMaker e toque em Salvar.');
    return h('div', { class: 'skin-grid' }, list.map(s => {
      const c = PX.canvas(16, 32);
      loadImage(s.data).then(img => { const g = c.getContext('2d'); for (const [sx, sy, w, hh, dx, dy] of SKIN_FRONT) g.drawImage(img, sx, sy, w, hh, dx, dy, w, hh); }).catch(() => {});
      return h('button', { title: s.name, onclick: () => onPick(s) }, c, h('span', {}, s.name));
    }));
  }
  const skinLink = () => h('a', { class: 'linkbtn', href: '../skin/index.html' }, 'Criar ou editar skins no GsSkinMaker');
  function useSavedSkin(L, s) { L.skin = addAsset(s.data); L.slim = !!s.slim; changed(true); toast('Skin "' + s.name + '" aplicada.'); }
  function playerWithSkin(s) {
    const L = mkPlayer(null, s.name); Object.assign(L, { x: 1.2, pose: fullPose(POSES['Em pé']) });
    L.skin = addAsset(s.data); L.slim = !!s.slim; addLayer(L);
  }

  // ---------------- Shaders e bloco de luz ----------------
  const mkLamp = () => ({ ...base('lamp', 'Bloco de luz'), ...t3(), y: 2.2, color: '#ffd9a0', power: 1.7, range: 10, shadow: true, show: true });
  function addLamp() { const L = mkLamp(); Object.assign(L, { x: r3(S.cam.tx + 1.4), y: r3(Math.max(2, S.cam.ty + 1.2)), z: r3(S.cam.tz + 0.6) }); addLayer(L); toast('Bloco de luz adicionado. Arraste para mudar de onde vem a sombra.'); }
  function lampInspector(box, L) {
    box.append(sec('Bloco de luz',
      color('Cor da luz', L, 'color'), slider('Força', L, 'power', 0, 4, 0.05), slider('Alcance', L, 'range', 2, 40, 0.5),
      check('Faz sombra nos objetos', L, 'shadow'), check('Mostrar o bloco na imagem', L, 'show'),
      h('div', { class: 'muted' }, 'A luz sai do centro do bloco e ilumina todos os jogadores, mobs e blocos. Com "faz sombra" ligado, cada objeto projeta sombra nos outros. Desligue "mostrar o bloco" para a luz ficar invisível, como o bloco de luz do Minecraft.')),
      transform3D(L));
  }
  function shaderSection() {
    for (const k of FX.KEYS) if (S.fx[k] === undefined) S.fx[k] = 0;
    return [h('h3', { style: 'margin-top:16px' }, 'Shaders'),
      h('div', { class: 'muted' }, 'Efeitos na imagem inteira, também na exportação. Escolha um pronto e ajuste, ou mexa em cada um.'),
      h('div', { class: 'btns' }, Object.keys(FX.PRESETS).map(n => btn(n, () => { S.fx = Object.assign({}, FX.PRESETS[n]); changed(true); refreshLeft(); toast('Shader: ' + n); }))),
      FX.LIST.map(([k, name, tip]) => { const r = slider(name, S.fx, k, 0, 1, 0.01); if (tip) r.title = tip; return r; })];
  }

  // soltar um PNG no palco: skin (64×64 ou 64×32) vai para o jogador selecionado ou vira um jogador novo; outra imagem vira camada de imagem
  $('#stageWrap').addEventListener('dragover', e => e.preventDefault());
  $('#stageWrap').addEventListener('drop', async e => {
    e.preventDefault();
    const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (!f) return;
    const url = await readDataURL(f), img = await loadImage(url), nm = f.name.replace(/\.[^.]+$/, '');
    if (img.width === 64 && (img.height === 64 || img.height === 32)) {
      const c = normalizeSkin(img), data = c.toDataURL(), sl = selLayer();
      if (sl && sl.type === 'player') { sl.skin = addAsset(data); sl.slim = isSlim(c); changed(true); toast('Skin aplicada em ' + sl.name + '.'); }
      else playerWithSkin({ name: nm, data, slim: isSlim(c) });
    } else addImageLayer(url, nm);
  });
  overlay.addEventListener('pointercancel', e => { touchUp(e); drag = null; });
  overlay.addEventListener('contextmenu', e => e.preventDefault());
  overlay.addEventListener('pointerdown', e => {
    try { overlay.setPointerCapture(e.pointerId); } catch (err) { /* evento sintético (teste) */ }
    stopInertia();
    if (e.pointerType === 'touch' && touchDown(e)) return;
    if (pinch) return;
    const p = docPt(e), L = selLayer();
    drag = { p0: p, last: p, moved: false, button: e.button, mode: null, touch: e.pointerType === 'touch', plane: e.shiftKey ? 'height' : prefs.plane };
    if (L && L.type === 'structure' && buildMode && e.button !== 1) { drag.mode = 'build'; drag.L = L; drag.remove = e.button === 2 || e.altKey; return; }
    if (e.button === 1) { drag.mode = 'pan'; return; }
    if (e.button === 2) { drag.mode = 'orbit'; return; }
    // 1º: o gizmo
    const g = currentGizmo(), gh = g && hitGizmo(g, p);
    if (gh) {
      drag.L = g.L; drag.part = g.part; drag.gz = gh; gzActive = gh;
      if (gh.type === 'ring') {
        const pts = g.rings[gh.axis].pts, a = pts[gh.i], b = pts[gh.i + 1], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        drag.mode = 'gzRot'; drag.axis = g.rings[gh.axis].axis;
        drag.tan = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        drag.ppr = Math.max(len / g.rings[gh.axis].dt, 40 * docPerCss());
      } else if (gh.type === 'arrow') {
        drag.mode = 'gzMove'; drag.axis = gh.axis; drag.pu = g.arrows[gh.axis].perUnit;
        drag.start = { x: g.L.x, y: g.L.y, z: g.L.z }; drag.acc = 0;
      } else {
        drag.mode = 'move3'; drag.start = { x: g.L.x, y: g.L.y, z: g.L.z, ry: g.L.ry }; drag.py = g.L.y;
        drag.hit0 = planeHit(drag.start, p, drag.plane, drag.py);
        if (!drag.hit0 && drag.plane === 'ground') { drag.plane = 'screen'; drag.hit0 = planeHit(drag.start, p, 'screen'); }
      }
      return;
    }
    // 2º: editando a pose, clicar numa parte do jogador escolhe a parte
    if (editing && L) {
      const part = R3.pickPart(L, p.nx, p.ny);
      if (part) {
        // clicou numa parte: escolhe ela e, arrastando, ela gira em volta da junta seguindo o cursor
        if (editPart !== part) { editPart = part; refreshInspector(); }
        const st = R3.poseStart(L, part, W(), H());
        drag.mode = st ? 'pose' : 'none'; drag.L = L; drag.part = part;
        if (st) {
          overlay.style.cursor = 'grabbing';
          drag.q0 = st.q0; drag.c = st.c;
          // raio da "bola": no mínimo o tamanho da parte na tela (pegar perto da junta não deixa o giro nervoso)
          const pb = R3.partBox(L, part, W(), H()), size = pb ? Math.max(pb[2] - pb[0], pb[3] - pb[1]) * 0.6 : 0;
          drag.R = Math.max(Math.hypot(p.x - st.c.x, p.y - st.c.y), 70 * docPerCss(), size);
          drag.a = R3.arcPoint(p.x - st.c.x, p.y - st.c.y, drag.R);
        }
        markDirty(); return;
      }
      const other = hitTest(p);
      if (other && other.id !== L.id) { select(other.id); drag = null; return; }
      drag.mode = e.shiftKey ? 'pan' : 'orbit'; drag.keepSel = true;
      return;
    }
    const hit = hitTestFat(p, e);
    if (hit) {
      if (sel !== hit.id) select(hit.id);
      drag.L = hit;
      if (is3D(hit)) {
        drag.mode = e.altKey || gizmoMode === 'rotate' ? 'rot3' : 'move3';
        drag.start = { x: hit.x, y: hit.y, z: hit.z, ry: hit.ry };
        drag.py = (R3.pick(hit, p.nx, p.ny) || { point: { y: hit.y } }).point.y; // o chão do arrasto passa pelo ponto agarrado
        drag.hit0 = planeHit(drag.start, p, drag.plane, drag.py);
        if (!drag.hit0 && drag.plane === 'ground') { drag.plane = 'screen'; drag.hit0 = planeHit(drag.start, p, 'screen'); }
      } else if (e.altKey) {
        drag.mode = 'rot2'; drag.start = { rot: hit.rot, a: Math.atan2(p.y - hit.y, p.x - hit.x) };
      } else { drag.mode = 'move2'; drag.start = { x: hit.x, y: hit.y }; }
      overlay.style.cursor = 'grabbing';
    } else drag.mode = e.shiftKey ? 'pan' : 'orbit';
  });
  overlay.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touchMove(e)) return;
    if (pinch) return;
    if (!drag) {
      if (e.pointerType === 'touch') return;
      // destaca a parte do gizmo sob o mouse
      const p = docPt(e), g = currentGizmo(), gh = g && hitGizmo(g, p);
      const key = gh ? gh.type + gh.axis : '', old = gzHover ? gzHover.type + gzHover.axis : '';
      if (key !== old) { gzHover = gh; markOverlay(); }
      // editando a pose: mãozinha em cima das partes que dá pra pegar e girar
      const L = selLayer(), onPart = !gh && editing && L && R3.pickPart(L, p.nx, p.ny);
      overlay.style.cursor = gh ? 'pointer' : onPart ? 'grab' : '';
      return;
    }
    const p = docPt(e), L = drag.L;
    if (drag.mode === 'gzRot' || drag.mode === 'gzMove') {
      const mx = p.x - drag.last.x, my = p.y - drag.last.y;
      drag.last = p; drag.moved = true;
      if (drag.mode === 'gzRot') {
        const ang = (mx * drag.tan.x + my * drag.tan.y) / drag.ppr;
        const v = R3.rotateBy(L, drag.part, drag.axis, ang);
        if (v) { if (drag.part) L.pose[drag.part] = v; else [L.rx, L.ry, L.rz] = v; }
      } else {
        const pu = drag.pu, l2 = pu.x * pu.x + pu.y * pu.y;
        if (l2 > 1e-6) {
          drag.acc += (mx * pu.x + my * pu.y) / l2;
          let v = drag.start[drag.axis] + drag.acc;
          if (prefs.snap && !e.ctrlKey && L.type === 'structure') v = Math.round(v);
          L[drag.axis] = r3(v);
        }
      }
      markDirty();
      return;
    }
    if (drag.mode === 'none') return;
    if (drag.mode === 'pose') {
      if (!drag.moved && Math.hypot(p.cx - drag.p0.cx, p.cy - drag.p0.cy) < 3) return;
      drag.moved = true;
      const b = R3.arcPoint(p.x - drag.c.x, p.y - drag.c.y, drag.R);
      const v = R3.arcPose(L, drag.part, drag.q0, drag.a, b);
      if (v) { L.pose[drag.part] = v; markDirty(); }
      return;
    }
    let dxC = p.cx - drag.last.cx, dyC = p.cy - drag.last.cy;
    if (!drag.moved) {
      if (Math.hypot(p.cx - drag.p0.cx, p.cy - drag.p0.cy) < (drag.touch ? 9 : 4)) return; // dedo treme: só começa a arrastar depois de um limite
      dxC = dyC = 0; drag.last = p;
      if (drag.mode === 'move3' && drag.L) { // sem pulo: o objeto continua de onde está
        drag.start = { x: drag.L.x, y: drag.L.y, z: drag.L.z, ry: drag.L.ry };
        drag.hit0 = planeHit(drag.start, p, drag.plane, drag.py) || drag.hit0;
      }
    }
    drag.moved = true;
    if (drag.mode === 'build') drag.mode = e.shiftKey ? 'pan' : 'orbit';
    const m = drag.mode, V = viewCam();
    if (V && (m === 'orbit' || m === 'pan')) { // pela câmera: arrastar olha em volta, Shift/meio move de lado
      if (m === 'orbit') camLook(V, dxC, dyC); else camMove(V, 0, -dxC * 0.01, dyC * 0.01);
      drag.cam = true;
    } else if (m === 'orbit') {
      S.cam.theta -= dxC * 0.008;
      S.cam.phi = Math.max(-1.45, Math.min(1.45, S.cam.phi + dyC * 0.008));
      drag.vx = -dxC * 0.008; drag.vy = dyC * 0.008; drag.vt = performance.now();
    } else if (m === 'pan') {
      const { r, u } = R3.cameraBasis(), k = S.cam.dist * 0.0018;
      S.cam.tx += (-r.x * dxC + u.x * dyC) * k; S.cam.ty += (-r.y * dxC + u.y * dyC) * k; S.cam.tz += (-r.z * dxC + u.z * dyC) * k;
    } else if (m === 'move3' && drag.hit0) {
      const snap = prefs.snap && !e.ctrlKey;
      if (!(snap && snapTo(L, p))) {
        const hp = planeHit(drag.start, p, drag.plane, drag.py);
        if (hp) {
          const pl = drag.plane;
          if (pl !== 'height') {
            let dx = hp.x - drag.hit0.x, dz = hp.z - drag.hit0.z;
            if (pl === 'ground') { // câmera quase na altura do chão: 1 pixel vira metros de profundidade; amortece a profundidade para o arrasto ficar suave
              const { r, u } = R3.cameraBasis(), rl = Math.hypot(r.x, r.z) || 1, rx = r.x / rl, rz = r.z / rl;
              const side = dx * rx + dz * rz, depth = (dx * rz - dz * rx) * Math.max(0.3, Math.min(1, Math.sqrt(Math.max(0, 1 - u.y * u.y)) * 4));
              dx = side * rx + depth * rz; dz = side * rz - depth * rx;
            }
            L.x = r3(drag.start.x + dx); L.z = r3(drag.start.z + dz);
          }
          if (pl !== 'ground') L.y = r3(drag.start.y + hp.y - drag.hit0.y);
          // solto no ar, bloco anda de 1 em 1 pra continuar alinhado com os outros
          if (snap && L.type === 'structure') { L.x = Math.round(L.x); L.y = Math.round(L.y); L.z = Math.round(L.z); }
        }
      }
    } else if (m === 'rot3') {
      L.ry = Math.round(drag.start.ry + (p.x - drag.p0.x) * 0.4);
    } else if (m === 'move2') {
      L.x = Math.round(drag.start.x + p.x - drag.p0.x); L.y = Math.round(drag.start.y + p.y - drag.p0.y);
    } else if (m === 'rot2') {
      L.rot = Math.round(drag.start.rot + (Math.atan2(p.y - L.y, p.x - L.x) - drag.start.a) * 180 / Math.PI);
    }
    drag.last = p;
    markDirty();
  });
  overlay.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch' && touchUp(e)) return;
    if (!drag) return;
    const d = drag; drag = null;
    overlay.style.cursor = ''; gzActive = null;
    if (d.mode === 'build' && !d.moved) return buildAction(d.L, d.p0, d.remove);
    if (!d.moved) { if (d.mode === 'orbit' && d.button === 0 && !d.keepSel) select(null); markDirty(); return; }
    if (d.cam) { commit(); refreshInspectorSoon(); return; }
    if (d.mode === 'orbit' && d.touch && d.vx !== undefined && performance.now() - d.vt < 90) startInertia(d.vx, d.vy); // solta e a câmera continua girando um pouco
    if (d.mode === 'orbit' || d.mode === 'pan') { saveSoon(); return; }
    commit(); refreshInspector();
  });
  // duplo clique no jogador: já entra editando a parte clicada
  overlay.addEventListener('dblclick', e => {
    const p = docPt(e), hit = hitTest(p);
    if (!hit || !posableOf(hit).length) return;
    if (sel !== hit.id) select(hit.id);
    if (!editing) enterEdit();
    editPart = R3.pickPart(hit, p.nx, p.ny);
    refreshInspector(); markDirty();
  });
  overlay.addEventListener('wheel', e => {
    e.preventDefault();
    const f = e.deltaY < 0 ? 1.08 : 1 / 1.08, L = selLayer();
    if ((e.altKey || e.ctrlKey) && L && L.type !== 'backdrop') {
      if (is3D(L)) L.scale = +(L.scale * f).toFixed(3);
      else if (L.type === 'image') L.scale = +(L.scale * f).toFixed(4);
      else L.size = Math.max(4, Math.round(L.size * f));
      markDirty(); commitSoon(); refreshInspectorSoon();
    } else if (viewCam()) { // pela câmera: a roda anda pra frente e pra trás
      camMove(viewCam(), e.deltaY < 0 ? 0.4 : -0.4, 0, 0);
      markDirty(); commitSoon(); refreshInspectorSoon();
    } else {
      S.cam.dist = Math.max(1, Math.min(60, S.cam.dist / f));
      markDirty(); saveSoon();
    }
  }, { passive: false });

  // ---- câmera voando estilo Minecraft: WASD anda, Espaço sobe, Shift/C desce, Q/E giram ----
  // (aqui o Espaço toca a animação: a câmera sobe com E e desce com Q ou Shift)
  const flyKeys = new Set(), FLY = ['w', 'a', 's', 'd', 'c', 'q', 'e'];
  let flyRaf = 0, flyT = 0, shiftHeld = false;
  function flyStep(now) {
    const V = viewCam();
    if (!flyKeys.size) { flyRaf = 0; if (V) { commit(); refreshInspectorSoon(); } else saveSoon(); return; }
    const dt = Math.min(0.05, (now - (flyT || now)) / 1000); flyT = now;
    const c = S.cam, has = k => flyKeys.has(k);
    if (V) { // andando com o objeto câmera (cada passo vira quadro-chave se "Gravar" estiver ligado)
      const sp = 3 * dt;
      camMove(V, ((has('w') ? 1 : 0) - (has('s') ? 1 : 0)) * sp, ((has('d') ? 1 : 0) - (has('a') ? 1 : 0)) * sp,
        ((has('e') ? 1 : 0) - (shiftHeld || has('c') || has('q') ? 1 : 0)) * sp, true);
      markDirty();
      flyRaf = requestAnimationFrame(flyStep);
      return;
    }
    const sp = Math.max(2, c.dist * 0.9) * dt;   // anda mais rápido quando está longe
    const st = Math.sin(c.theta), ct = Math.cos(c.theta);
    const fw = (has('w') ? 1 : 0) - (has('s') ? 1 : 0), rt = (has('d') ? 1 : 0) - (has('a') ? 1 : 0);
    const up = (has('e') ? 1 : 0) - (shiftHeld || has('c') || has('q') ? 1 : 0);
    c.tx += (-st * fw + ct * rt) * sp; c.tz += (-ct * fw - st * rt) * sp; c.ty += up * sp;
    markDirty();
    flyRaf = requestAnimationFrame(flyStep);
  }
  function flyKey(e, down) {
    const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
    if (k === 'shift') { shiftHeld = down; return false; }    // Shift sozinho não voa (Shift+arrastar continua igual)
    if (!FLY.includes(k)) return false;
    if (!down) { flyKeys.delete(k); return true; }
    flyKeys.add(k);
    if (!flyRaf) { flyT = 0; flyRaf = requestAnimationFrame(flyStep); }
    return true;
  }
  document.addEventListener('keyup', e => flyKey(e, false));
  window.addEventListener('blur', () => { flyKeys.clear(); shiftHeld = false; });

  document.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    if (AN && !e.ctrlKey && !e.metaKey && !e.altKey && AN.handleKey(e, e.key.toLowerCase())) return;
    if (!e.metaKey && !e.altKey && !(e.ctrlKey && e.key.length === 1) && flyKey(e, true)) {
      e.preventDefault(); return;
    }
    const L = selLayer(), k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); if (L) duplicate(L.id); return; }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); saveProjectFile(); return; }
    if (k === 'escape') {
      if (editPart) { editPart = null; refreshInspector(); markDirty(); }
      else if (editing) exitEdit();
      else if (buildMode) { buildMode = false; refreshInspector(); markDirty(); }
      else select(null);
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === '?') { showHelp(); return; }
      if (k === 'f') { toggleFull(); return; }
      if (k === 'v') { // troca a visão: livre → câmera 1 → câmera 2 → ... → livre
        const cams = S.layers.filter(l => l.type === 'camera');
        if (!cams.length) { toast('Ainda não tem câmera: use "+ Câmera" em cima do palco.'); return; }
        const i = cams.findIndex(c => c.id === (viewCam() || {}).id);
        setView(i + 1 < cams.length ? cams[i + 1].id : null);
        toast(viewCam() ? 'Olhando pela ' + viewCam().name : 'Visão livre');
        return;
      }
      if (k === 'i') { setRight(!(document.body.classList.contains('right-open') && rightView === 'props'), 'props'); return; }
      if (k === 'l') { setRight(!(document.body.classList.contains('right-open') && rightView === 'layers'), 'layers'); return; }
    }
    if (!L) return;
    if (k === 'g' && is3D(L)) { setGizmo('move'); return; }
    if (k === 'r' && is3D(L)) { setGizmo('rotate'); return; }
    if (k === 'p' && posableOf(L).length) { editing ? exitEdit() : enterEdit(); return; }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeLayer(L.id); return; }
    if (k === 'b' && L.type === 'structure') { buildMode = !buildMode; refreshInspector(); markDirty(); return; }
    const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (arrows && L.type !== 'backdrop') {
      e.preventDefault();
      if (is3D(L)) { const s = e.shiftKey ? 1 : 0.1; L.x = +(L.x + arrows[0] * s).toFixed(3); L.y = +(L.y - arrows[1] * s).toFixed(3); }
      else { const s = e.shiftKey ? 10 : 1; L.x += arrows[0] * s; L.y += arrows[1] * s; }
      markDirty(); commitSoon(); refreshInspectorSoon();
    }
  });

  // ---------------- Componentes de UI ----------------
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }
  function slider(label, obj, key, min, max, step = 1, on) {
    const val = h('span', { class: 'val' }, String(fmtNum(obj[key])));
    const inp = h('input', { type: 'range', min, max, step, value: String(obj[key]) });
    inp.addEventListener('input', () => { obj[key] = parseFloat(inp.value); val.textContent = fmtNum(obj[key]); changed(); on && on(); });
    inp.addEventListener('dblclick', () => { const v = prompt(label, obj[key]); if (v !== null && !isNaN(+v)) { obj[key] = +v; inp.value = v; val.textContent = fmtNum(+v); changed(); } });
    return h('div', { class: 'row' }, h('label', { title: 'Duplo clique no controle pra digitar um valor' }, label), inp, val);
  }
  function color(label, obj, key) {
    const inp = h('input', { type: 'color', value: obj[key] });
    inp.addEventListener('input', () => { obj[key] = inp.value; changed(); });
    return h('div', { class: 'row' }, h('label', {}, label), inp);
  }
  function check(label, obj, key, on) {
    const inp = h('input', { type: 'checkbox', checked: !!obj[key] });
    inp.addEventListener('change', () => { obj[key] = inp.checked; changed(); on && on(); });
    return h('div', { class: 'row check' }, inp, h('label', {}, label));
  }
  function choose(label, obj, key, options, on) {
    const s = h('select', {}, options.map(([v, t]) => h('option', { value: v }, t)));
    s.value = obj[key];
    s.addEventListener('change', () => { obj[key] = s.value; changed(); on && on(); });
    return h('div', { class: 'row' }, h('label', {}, label), s);
  }
  const btn = (label, on, cls) => h('button', { class: cls, onclick: on }, label);
  // cartão que abre/fecha; lembra o estado pelo título
  const openState = JSON.parse(localStorage.getItem('animmaker.open') || '{}');
  function card(title, open, ...kids) {
    const d = h('details', { class: 'card' }, h('summary', {}, title), h('div', { class: 'card-body' }, ...kids));
    d.open = title in openState ? openState[title] : open;
    d.addEventListener('toggle', () => { openState[title] = d.open; localStorage.setItem('animmaker.open', JSON.stringify(openState)); });
    return d;
  }
  const sec = (title, ...kids) => card(title, true, ...kids);
  const itemOptions = () => [['', '— nada —'], ...Object.values(PX.ITEMS).map(i => [i.id, i.name])];
  const spriteURL = id => { const it = PX.item(id); if (!it) return ''; return it._u || (it._u = PX.sprite(id).toDataURL()); };
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // grade com busca (a busca fica guardada entre um redesenho e outro do painel)
  const queries = { block: '', item: '' };
  function picker(kind, entries, iconOf, onPick, active) {
    const q = h('input', { type: 'text', placeholder: kind === 'block' ? 'Buscar bloco…' : 'Buscar item…', value: queries[kind] });
    const grid = h('div', { class: 'grid' });
    const fill = () => {
      grid.innerHTML = '';
      const s = norm(q.value);
      for (const [id, name] of entries) {
        if (s && !norm(name).includes(s) && !id.includes(s)) continue;
        grid.append(h('button', { class: id === active ? 'on' : '', title: name, onclick: () => onPick(id) }, h('img', { src: iconOf(id), loading: 'lazy' })));
      }
    };
    q.addEventListener('input', () => { queries[kind] = q.value; fill(); });
    fill();
    return h('div', {}, q, grid);
  }
  const blockPicker = (onPick, active) => picker('block', Object.entries(PX.BLOCKS).map(([id, b]) => [id, b.name]), PX.blockIcon, onPick, active);
  const itemPicker = (onPick, active) => picker('item', Object.values(PX.ITEMS).map(i => [i.id, i.name]), spriteURL, onPick, active);

  // ---------------- Painel esquerdo ----------------
  let tab = 'anim';
  // Painéis laterais recolhíveis (estilo Canva): clicar no ícone abre, clicar de novo recolhe
  let rightView = 'props';
  function markRails() {
    const lo = document.body.classList.contains('left-open'), ro = document.body.classList.contains('right-open');
    for (const x of $('#tabs').children) x.classList.toggle('on', lo && x.dataset.tab === tab);
    for (const x of $('#rightRail').querySelectorAll('[data-panel]')) x.classList.toggle('on', ro && x.dataset.panel === rightView);
    $('.right').className = 'right view-' + rightView;
  }
  // no celular os painéis viram uma gaveta embaixo do palco: só cabe um de cada vez
  const narrow = () => window.innerWidth <= 820;
  function setLeft(open, t) {
    if (t && t !== tab) { tab = t; refreshLeft(); }
    if (open && narrow()) document.body.classList.remove('right-open');
    document.body.classList.toggle('left-open', open); markRails();
  }
  function setRight(open, view) {
    if (view) rightView = view;
    if (open && narrow()) document.body.classList.remove('left-open');
    document.body.classList.toggle('right-open', open); markRails();
  }
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]'); if (!b) return;
    const same = b.dataset.tab === tab && document.body.classList.contains('left-open');
    setLeft(!same, b.dataset.tab);
  });
  $('#rightRail').addEventListener('click', e => {
    const b = e.target.closest('button[data-panel]'); if (!b) return;
    const same = b.dataset.panel === rightView && document.body.classList.contains('right-open');
    setRight(!same, b.dataset.panel);
  });
  for (const b of document.querySelectorAll('.panel-close')) b.addEventListener('click', () => b.dataset.close === 'left' ? setLeft(false) : setRight(false));
  // Tela cheia do navegador (o editor inteiro)
  let appFull = false; // no app Android: tela cheia = esconder as barras do sistema
  function toggleFull() {
    if (window.GsAndroid && GsAndroid.fullscreen) {
      appFull = !document.body.classList.contains('fullscreen'); GsAndroid.fullscreen(appFull); // o Voltar do celular também sai
      document.body.classList.toggle('fullscreen', appFull);
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => toast('O navegador não deixou entrar em tela cheia.'));
  }
  $('#btnFull').addEventListener('click', toggleFull);
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    document.body.classList.toggle('fullscreen', on);
    $('#btnFull').lastChild.textContent = on ? 'Sair' : 'Tela cheia';
  });
  function refreshLeft() {
    const p = $('#leftPanel'); p.innerHTML = '';
    if (tab === 'anim') { if (AN) p.append(AN.actionsPanel()); return; }
    if (tab === 'player') {
      const nick = h('input', { type: 'text', placeholder: 'Nick do Minecraft (ex: Notch)' });
      const add = async () => {
        const L = mkPlayer(null, nick.value.trim() || 'Jogador');
        Object.assign(L, { x: 1.2, pose: fullPose(POSES['Em pé']) });
        addLayer(L);
        if (nick.value.trim()) await applySkinByName(L, nick.value);
      };
      nick.addEventListener('keydown', e => e.key === 'Enter' && add());
      p.append(h('h3', {}, 'Adicionar jogador'), nick,
        h('div', { class: 'btns' }, btn('Adicionar', add, 'primary'),
          btn('Com skin de arquivo…', async () => { const L = mkPlayer(null, 'Jogador'); L.x = 1.2; addLayer(L); await applySkinFile(L); })),
        h('h3', { style: 'margin-top:14px' }, 'Minhas skins'), skinGrid(playerWithSkin), skinLink(),
        h('div', { class: 'note' }, 'A skin é buscada pelo nick (mc-heads.net, precisa de internet). Sem nick, entra com a skin padrão. Também dá para soltar um PNG de skin direto no palco. Depois de adicionar, o painel da direita tem poses, itens na mão e efeitos.'));
    } else if (tab === 'blocks') {
      const grid = blockPicker(id => {
        const L = selLayer();
        if (L && L.type === 'structure' && buildMode) { buildBlock = id; refreshInspector(); markDirty(); return; }
        const nb = mkStructure([[0, 0, 0, id]], PX.block(id).name);
        if (L && L.type === 'structure') stackOn(nb, L);
        addLayer(nb);
      });
      const plat = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) plat.push([x, 0, z, 'grass']);
      const island = [];
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) island.push([x, 0, z, 'grass']);
      island.push([0, -1, 0, 'dirt'], [1, -1, 0, 'dirt'], [0, -1, 1, 'dirt'], [-1, -1, 0, 'dirt'], [0, -1, -1, 'dirt'], [0, -2, 0, 'stone']);
      const ores = [[0, 0, 0, 'diamond_ore'], [1, 0, 0, 'gold_ore'], [0, 0, 1, 'emerald_ore'], [1, 0, 1, 'stone'], [0, 1, 0, 'diamond_block'], [1, 1, 0, 'gold_block'], [0, 2, 0, 'emerald_block']];
      const addPreset = (blocks, name) => { const nb = mkStructure(blocks, name), L = selLayer(); if (L && L.type === 'structure') stackOn(nb, L); addLayer(nb); };
      p.append(h('h3', {}, 'Blocos'), h('div', { class: 'muted' }, 'Clique pra adicionar. Com um bloco selecionado, o novo entra encaixado em cima dele.'), texNote(), grid,
        h('h4', {}, 'Construções prontas'),
        h('div', { class: 'btns' },
          btn('Plataforma 5×5', () => addLayer(mkStructure(clone(plat), 'Plataforma'))),
          btn('Plataforma 10×10', () => addGround(platform(10), 'Plataforma 10×10', 10)),
          btn('Plataforma 20×20', () => addGround(platform(20), 'Plataforma 20×20', 20)),
          btn('Ilha flutuante', () => addLayer(mkStructure(clone(island), 'Ilha'))),
          btn('Torre de TNT', () => addLayer(mkStructure([[0, 0, 0, 'tnt'], [0, 1, 0, 'tnt'], [0, 2, 0, 'tnt'], [1, 0, 0, 'tnt']], 'TNT'))),
          btn('Minérios', () => addLayer(mkStructure(clone(ores), 'Minérios')))),
        h('h4', {}, 'Natureza'),
        h('div', { class: 'btns' },
          btn('Carvalho', () => addPreset(tree('oak'), 'Carvalho')),
          btn('Bétula', () => addPreset(tree('birch'), 'Bétula')),
          btn('Pinheiro', () => addPreset(tree('spruce'), 'Pinheiro')),
          btn('Cerejeira', () => addPreset(tree('cherry'), 'Cerejeira')),
          btn('Planície 10×10', () => addPlains(10)),
          btn('Planície 15×15', () => addPlains(15)),
          btn('Planície 20×20', () => addPlains(20))),
        h('div', { class: 'muted' }, 'Com um bloco ou construção selecionado, a árvore entra em cima dele.'),
        h('div', { class: 'note' }, 'Encaixe: arraste um bloco até a face de outro e ele gruda ali (o jogador fica em pé em cima). Segure Ctrl pra arrastar solto. Pra montar vários blocos numa camada só: "Modo construir" (tecla B).'));
    } else if (tab === 'mobs') {
      p.append(h('h3', {}, 'Mobs'), h('div', { class: 'muted' }, 'Clique pra pôr na cena. Com um bloco selecionado, o mob entra em cima dele. Depois dá pra girar cabeça, braços e patas em "Editar pose".'),
        mobGrid(id => place3D(mkMob(id))), texNote());
    } else if (tab === 'items') {
      const mode = h('div', { class: 'seg wide' },
        h('button', { class: prefs.item3d ? 'on' : '', onclick: () => { prefs.item3d = true; localStorage.setItem('animmaker.item3d', '1'); refreshLeft(); } }, ICON('cube'), '3D na cena'),
        h('button', { class: prefs.item3d ? '' : 'on', onclick: () => { prefs.item3d = false; localStorage.setItem('animmaker.item3d', '0'); refreshLeft(); } }, ICON('sticker'), '2D adesivo'));
      const grid = itemPicker(id => prefs.item3d ? place3D(mkItem3D(id)) : addLayer(mkItem(id, PX.item(id).name)));
      p.append(h('h3', {}, 'Itens'), mode,
        h('div', { class: 'muted' }, prefs.item3d ? 'Entram como objeto 3D na cena: giram com a câmera, ficam atrás ou na frente das coisas e encaixam em cima dos blocos.' : 'Entram como figura 2D na frente de tudo (bom pra item gigante com brilho e encantamento).'), grid,
        h('div', { class: 'btns' }, btn('Enviar item (PNG)…', async () => {
          const f = await pickFile('image/*'); if (!f) return;
          const id = addAsset(await readDataURL(f));
          getImg(id);
          addLayer(mkItem(null, f.name.replace(/\.[^.]+$/, ''), id));
        })),
        h('div', { class: 'note' }, 'Pra pôr um item na MÃO do personagem: selecione o jogador, clique em "Editar pose" e depois no braço.'), texNote());
    } else if (tab === 'text') {
      p.append(h('h3', {}, 'Texto'), h('div', { class: 'muted' }, 'Escolha um estilo; o painel de Ajustes abre à direita pra você digitar o texto.'));
      for (const name of Object.keys(TEXT_PRESETS)) {
        const pr = TEXT_PRESETS[name];
        const b = h('button', { style: `display:block;width:100%;margin:6px 0;padding:10px;font:22px "${pr.font}";color:${pr.fill};-webkit-text-stroke:1px ${pr.stroke};background:#0f1115`,
          onclick: () => { addLayer(mkText(name, 'TEXTO AQUI')); setRight(true, 'props'); } }, name);
        p.append(b);
      }
    } else if (tab === 'image') {
      p.append(h('h3', {}, 'Imagem'),
        h('div', { class: 'btns' }, btn('Enviar imagem…', async () => {
          const f = await pickFile('image/*'); if (!f) return;
          await addImageLayer(await readDataURL(f), f.name.replace(/\.[^.]+$/, ''));
        }, 'primary')),
        h('div', { class: 'muted' }, 'Rosto, print, emoji, logo… PNG com fundo transparente fica melhor.'),
        h('h4', {}, 'Formas prontas'),
        h('div', { class: 'btns' },
          btn('Seta', () => addImageLayer(shapeArrow(), 'Seta')),
          btn('Círculo', () => addImageLayer(shapeCircle(), 'Círculo')),
          btn('X', () => addImageLayer(shapeX(), 'X')),
          btn('Selo "NOVO"', () => addImageLayer(shapeBadge('NOVO!'), 'Selo'))));
    } else if (tab === 'light') {
      const kinds = h('div', { class: 'light-grid' }, Object.entries(LIGHT_KINDS).map(([k, v]) =>
        h('button', { onclick: () => { const L = mkLight(k); if (k === 'side') L.x = Math.round(W() * 0.1); addLayer(L); } },
          h('span', { class: 'lk lk-' + k }), v.name)));
      p.append(h('h3', {}, 'Bloco de luz'), h('div', { class: 'muted' }, 'Uma lâmpada 3D: ilumina e faz sombra nos jogadores, mobs e blocos. Arraste no palco para mudar a direção das sombras.'),
        h('button', { class: 'primary big', onclick: addLamp }, '+ Bloco de luz', h('small', {}, 'com sombras nos objetos')),
        h('h3', { style: 'margin-top:16px' }, 'Efeitos de luz'), h('div', { class: 'muted' }, 'Entram por cima de tudo e clareiam a imagem. Arraste o centro no palco pra posicionar.'), kinds,
        h('h3', { style: 'margin-top:16px' }, 'Clima da cena 3D'), h('div', { class: 'muted' }, 'Muda a cor e a direção da luz em todos os jogadores e blocos.'),
        h('div', { class: 'btns' }, Object.keys(LIGHT_PRESETS).map(n => btn(n, () => { S.light = Object.assign(defaultLight(), LIGHT_PRESETS[n]); changed(true); toast('Clima: ' + n); }))),
        h('div', { class: 'note' }, 'Ajuste fino (cores, contraluz, direção do sol): clique no vazio do palco e abra Ajustes (I) → "Luz da cena 3D".'), ...shaderSection().flat());
    } else if (tab === 'bg') {
      const b = S.layers.find(l => l.type === 'backdrop');
      const grid = h('div', { class: 'sky-grid' });
      for (const [k, st] of Object.entries(BG)) {
        if (k === 'imagem') continue;
        const mini = PX.canvas(160, 90), mg = mini.getContext('2d');
        drawBackdrop(mg, Object.assign(mkBackdrop(k), b ? { c1: b.c1, c2: b.c2 } : {}), 160, 90);
        grid.append(h('button', { class: b && b.style === k ? 'on' : '', title: st.name, onclick: () => { const bd = getBackdrop(); bd.style = k; bd.sunY = null; bd.ownColors = false; sel = bd.id; changed(true); refreshLeft(); } },
          mini, h('span', {}, st.name)));
      }
      p.append(h('h3', {}, 'Fundo'), grid,
        h('div', { class: 'btns' }, btn('Imagem de fundo…', async () => {
          const f = await pickFile('image/*'); if (!f) return;
          const bd = getBackdrop(); bd.img = addAsset(await readDataURL(f)); bd.style = 'imagem'; sel = bd.id; changed(true); refreshLeft();
        })),
        h('div', { class: 'note' }, 'Cores, nuvens e desfoque do fundo ficam no painel da direita quando o Fundo está selecionado.'));
    }
  }
  // objeto 3D novo: em cima do bloco selecionado, ou no chão perto do centro da câmera
  function place3D(L) {
    const T = selLayer();
    if (T && T.type === 'structure') { render(); stackOn(L, T); }
    else {
      const n = S.layers.filter(l => l.type === 'mob' || l.type === 'item3d').length;
      Object.assign(L, { x: r3(S.cam.tx + 2.4 - (n % 4) * 1.2), y: 0, z: r3(S.cam.tz + 0.8) });
    }
    addLayer(L);
  }
  // aviso quando o site está com as texturas desenhadas (sem as do jogo)
  function texNote() {
    if (PX.usingMC()) return '';
    return h('div', { class: 'note' }, 'As texturas do Minecraft são baixadas sozinhas (precisa de internet). Se não carregarem, dá pra abrir o .jar do seu jogo: ',
      btn('Abrir .jar do Minecraft…', openJar, 'primary'));
  }
  async function addImageLayer(dataURL, name) {
    const id = addAsset(dataURL);
    const img = await loadImage(dataURL);
    const L = mkImage(id, name);
    L.scale = +Math.min((H() * 0.45) / img.height, (W() * 0.45) / img.width).toFixed(4);
    getImg(id);
    addLayer(L);
  }
  function shapeArrow() {
    const c = PX.canvas(420, 220), g = c.getContext('2d');
    const path = () => { g.beginPath(); g.moveTo(20, 80); g.lineTo(250, 80); g.lineTo(250, 25); g.lineTo(400, 110); g.lineTo(250, 195); g.lineTo(250, 140); g.lineTo(20, 140); g.closePath(); };
    path(); g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#ffffff'; g.stroke();
    path(); g.fillStyle = '#ff2a2a'; g.fill();
    return c.toDataURL();
  }
  function shapeCircle() {
    const c = PX.canvas(400, 400), g = c.getContext('2d');
    g.lineWidth = 44; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(200, 200, 160, 0, 7); g.stroke();
    g.lineWidth = 26; g.strokeStyle = '#ff2a2a'; g.stroke();
    return c.toDataURL();
  }
  function shapeX() {
    const c = PX.canvas(320, 320), g = c.getContext('2d');
    g.lineCap = 'round';
    for (const [w, col] of [[70, '#ffffff'], [44, '#ff2a2a']]) {
      g.lineWidth = w; g.strokeStyle = col;
      g.beginPath(); g.moveTo(50, 50); g.lineTo(270, 270); g.moveTo(270, 50); g.lineTo(50, 270); g.stroke();
    }
    return c.toDataURL();
  }
  function shapeBadge(text) {
    const c = PX.canvas(380, 160), g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(6, 6, 368, 148, 26); g.fill();
    g.fillStyle = '#ff2a2a'; g.beginPath(); g.roundRect(18, 18, 344, 124, 18); g.fill();
    g.fillStyle = '#ffffff'; g.font = '92px "Luckiest Guy", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 190, 88);
    return c.toDataURL();
  }

  // ---------------- Inspetor ----------------
  let inspTimer = 0;
  const refreshInspectorSoon = () => { clearTimeout(inspTimer); inspTimer = setTimeout(refreshInspector, 200); };
  function refreshInspector() {
    const box = $('#inspector'), scroll = box.scrollTop;
    box.innerHTML = '';
    const L = selLayer();
    if (!L) docInspector(box);
    else {
      const name = h('input', { type: 'text', value: L.name, class: 'name-input' });
      name.addEventListener('change', () => { L.name = name.value; changed(); refreshLayers(); });
      box.append(h('div', { class: 'insp-head' }, h('span', { class: 'insp-type' }, TYPE_NAME[L.type]), name,
        h('div', { class: 'icon-btns' },
          h('button', { title: 'Duplicar', onclick: () => duplicate(L.id) }, '⧉'), h('button', { title: 'Para a frente', onclick: () => moveLayer(L.id, 1) }, '▲'),
          h('button', { title: 'Para trás', onclick: () => moveLayer(L.id, -1) }, '▼'), h('button', { title: 'Apagar', onclick: () => removeLayer(L.id) }, ICON('trash')))));
      if (editing && posableOf(L).length) poseEditor(box, L);
      else ({ player: playerInspector, mob: mobInspector, item3d: item3dInspector, structure: structureInspector, item: itemInspector, text: textInspector, image: imageInspector, backdrop: backdropInspector, light: lightInspector, lamp: lampInspector, camera: cameraInspector })[L.type](box, L);
      if (L.type !== 'backdrop' && L.type !== 'light' && L.type !== 'camera' && L.type !== 'lamp') box.append(fxSection(L));
    }
    box.scrollTop = scroll;
  }
  function transform3D(L) {
    return sec('Posição',
      slider('Esq. / dir. (X)', L, 'x', -10, 10, 0.05), slider('Altura (Y)', L, 'y', -6, 10, 0.05), slider('Frente / trás (Z)', L, 'z', -10, 10, 0.05),
      slider('Girar', L, 'ry', -180, 180, 1), slider('Inclinar', L, 'rx', -90, 90, 1), slider('Tombar', L, 'rz', -90, 90, 1),
      slider('Tamanho', L, 'scale', 0.1, 5, 0.05),
      h('div', { class: 'muted' }, 'Também dá pra arrastar no palco (Alt+arrastar gira).'));
  }
  function transform2D(L, sizeKey, sizeMin, sizeMax, sizeStep) {
    return sec('Posição',
      slider('X', L, 'x', -W() * 0.25, W() * 1.25, 1), slider('Y', L, 'y', -H() * 0.25, H() * 1.25, 1),
      slider('Tamanho', L, sizeKey, sizeMin, sizeMax, sizeStep), slider('Rotação', L, 'rot', -180, 180, 1),
      ('flip' in L) ? check('Espelhar', L, 'flip') : null);
  }
  function playerInspector(box, L) {
    const nick = h('input', { type: 'text', placeholder: 'Nick do Minecraft' });
    nick.addEventListener('keydown', e => e.key === 'Enter' && applySkinByName(L, nick.value));
    const poseBtns = h('div', { class: 'btns' }, Object.keys(POSES).map(n => btn(n, () => { L.pose = fullPose(POSES[n]); changed(true); })));
    const mirror = () => {
      const p = L.pose, sw = (a, b) => { const t = p[a]; p[a] = [p[b][0], -p[b][1], -p[b][2]]; p[b] = [t[0], -t[1], -t[2]]; };
      sw('rArm', 'lArm'); sw('rLeg', 'lLeg'); p.head = [p.head[0], -p.head[1], -p.head[2]];
      L.held = { r: L.held.l, l: L.held.r }; L.heldTwist = { r: L.heldTwist.l, l: L.heldTwist.r }; changed(true);
    };
    box.append(
      h('button', { class: 'primary big', onclick: enterEdit }, ICON('pose'), 'Editar pose', h('small', {}, 'girar braços, pernas, cabeça e trocar itens')),
      sec('Poses prontas', poseBtns, h('div', { class: 'btns' }, btn('⇄ Espelhar pose', mirror))),
      sec('Skin', h('div', { class: 'row' }, nick, btn('Carregar', () => applySkinByName(L, nick.value))),
        h('div', { class: 'muted' }, 'Minhas skins (GsSkinMaker):'), skinGrid(s => useSavedSkin(L, s)), skinLink(),
        h('div', { class: 'btns' }, btn('Arquivo…', () => applySkinFile(L)), btn('Minha skin (padrão)', () => { L.skin = null; L.slim = DEFAULT_SLIM; changed(true); })),
        check('Braços finos (modelo slim)', L, 'slim'), check('Levando dano (vermelho)', L, 'hurt')),
      card('Itens na mão', false, choose('Mão direita', L.held, 'r', itemOptions()), choose('Mão esquerda', L.held, 'l', itemOptions()),
        slider('Ângulo do item', L, 'heldAngle', -180, 180, 1), slider('Virar item (dir.)', L.heldTwist, 'r', -180, 180, 1), slider('Virar item (esq.)', L.heldTwist, 'l', -180, 180, 1), slider('Tamanho do item', L, 'heldScale', 0.3, 2, 0.05)),
      transform3D(L));
  }
  // painel do modo "Editar pose": escolhe a parte e mostra os controles dela
  // poses prontas valem para quem tem corpo de gente (jogador, zumbi, esqueleto...)
  const isHumanoid = L => ['rArm', 'lArm', 'rLeg', 'lLeg'].every(k => posableOf(L).includes(k));
  const applyPose = (L, p) => { L.pose = L.type === 'mob' ? mobPose(L.mob, Object.assign(Object.fromEntries(posableOf(L).map(k => [k, [0, 0, 0]])), p)) : fullPose(p); changed(true); };
  function poseEditor(box, L) {
    const chips = h('div', { class: 'chips' }, posableOf(L).map(k =>
      h('button', { class: k === editPart ? 'on' : '', onclick: () => { editPart = k; refreshInspector(); markDirty(); } }, PART_NAMES[k] || k)));
    box.append(card('Editar pose', true, h('div', { class: 'muted' }, 'Pegue uma parte do corpo no palco e arraste: ela gira na junta seguindo o mouse ou o dedo (pegue o braço pela mão pra mais controle). Os anéis e os controles abaixo servem pro ajuste fino. Esc solta a parte.'), chips,
      h('div', { class: 'btns' }, btn('Concluir', exitEdit, 'primary'), btn('Zerar pose toda', () => applyPose(L, {})))));
    if (!editPart) {
      if (isHumanoid(L)) box.append(sec('Poses prontas', h('div', { class: 'btns' }, Object.keys(POSES).map(n => btn(n, () => applyPose(L, POSES[n]))))));
      return;
    }
    const P = L.pose[editPart];
    box.append(card(PART_NAMES[editPart], true,
      slider('Girar ↕ (X)', P, 0, -180, 180, 1), slider('Girar ↔ (Y)', P, 1, -180, 180, 1), slider('Inclinar (Z)', P, 2, -180, 180, 1),
      h('div', { class: 'btns' }, btn('↺ Zerar esta parte', () => { L.pose[editPart] = [0, 0, 0]; changed(true); }))));
    if ((editPart === 'rArm' || editPart === 'lArm') && canHold(L)) {
      const side = editPart === 'rArm' ? 'r' : 'l', cur = L.held[side];
      const it = cur && PX.item(cur);
      box.append(card('Item na mão', true,
        h('div', { class: 'held-now' }, it ? h('img', { src: spriteURL(cur) }) : null, h('span', {}, it ? it.name : 'Mão vazia'),
          cur ? btn('Tirar', () => { L.held[side] = ''; changed(true); }) : null),
        itemPicker(id => { L.held[side] = id; changed(true); }, cur),
        slider('Ângulo do item', L, 'heldAngle', -180, 180, 1), slider('Virar item', L.heldTwist, side, -180, 180, 1), slider('Tamanho do item', L, 'heldScale', 0.3, 2, 0.05)));
    }
  }
  function mobGrid(onPick, active) {
    return h('div', { class: 'grid mobs' }, Object.values(MOBS.D).map(m =>
      h('button', { class: m.id === active ? 'on' : '', title: m.name, onclick: () => onPick(m.id) }, h('img', { src: MOBS.icon(m.id) }), h('span', {}, m.name))));
  }
  function mobInspector(box, L) {
    const m = mobDef(L), hum = isHumanoid(L);
    box.append(
      posableOf(L).length ? h('button', { class: 'primary big', onclick: enterEdit }, ICON('pose'), 'Editar pose', h('small', {}, m.held ? 'girar cabeça, braços, pernas e trocar itens' : 'girar cabeça e patas')) : null,
      hum ? sec('Poses prontas', h('div', { class: 'btns' }, Object.keys(POSES).map(n => btn(n, () => applyPose(L, POSES[n]))))) : null,
      card('Trocar mob', false, mobGrid(id => { L.mob = id; L.name = MOBS.D[id].name; L.pose = mobPose(id); changed(true); }, L.mob)),
      sec('Aparência', check('Levando dano (vermelho)', L, 'hurt')),
      m.held ? card('Itens na mão', false, choose('Mão direita', L.held, 'r', itemOptions()), choose('Mão esquerda', L.held, 'l', itemOptions()),
        slider('Ângulo do item', L, 'heldAngle', -180, 180, 1), slider('Virar item (dir.)', L.heldTwist, 'r', -180, 180, 1), slider('Virar item (esq.)', L.heldTwist, 'l', -180, 180, 1), slider('Tamanho do item', L, 'heldScale', 0.3, 2, 0.05)) : null,
      transform3D(L));
  }
  function cameraInspector(box, L) {
    const on = viewCam() === L;
    box.append(
      h('button', { class: 'primary big', onclick: () => setView(on ? null : L.id) }, on ? 'Voltar pra visão livre' : 'Olhar por esta câmera',
        h('small', {}, on ? 'pra ver a câmera de fora e mexer nela com as setas' : 'WASD anda, arrastar olha em volta, roda vai pra frente')),
      sec('Lente', slider('Zoom da lente (campo de visão)', L, 'fov', 10, 100, 1),
        h('div', { class: 'btns' }, btn('Trazer pra onde estou olhando', () => {
          const keep = S.view; S.view = null; render(); Object.assign(L, R3.viewPose()); S.view = keep; changed(true);
        }))),
      sec('Posição',
        slider('Esq. / dir. (X)', L, 'x', -30, 30, 0.05), slider('Altura (Y)', L, 'y', -10, 30, 0.05), slider('Frente / trás (Z)', L, 'z', -30, 30, 0.05),
        slider('Virar (para os lados)', L, 'ry', -360, 360, 1), slider('Inclinar (cima / baixo)', L, 'rx', -89, 89, 1), slider('Tombar', L, 'rz', -180, 180, 1)),
      h('div', { class: 'note' }, 'O vídeo é filmado pela câmera que estiver escolhida na exportação (normalmente esta). Com "● Marcar ao mexer" ligado, cada lugar por onde você levar a câmera vira um quadro-chave no tempo do cursor: mude o tempo, ande com ela e aperte ▶.'));
  }
  function item3dInspector(box, L) {
    box.append(sec('Item 3D', itemPicker(id => { L.item = id; L.name = PX.item(id).name; changed(true); }, L.item)), transform3D(L));
  }
  function lightInspector(box, L) {
    const k = L.kind;
    const blends = [['screen', 'Clarear'], ['lighter', 'Somar luz'], ['overlay', 'Sobrepor'], ['soft-light', 'Luz suave'], ['color-dodge', 'Estourar'], ['multiply', 'Escurecer'], ['source-over', 'Normal']];
    box.append(sec('Efeito de luz',
      choose('Tipo', L, 'kind', Object.entries(LIGHT_KINDS).map(([id, v]) => [id, v.name]), () => refreshInspector()),
      color('Cor', L, 'color'), k === 'flare' ? color('Cor 2', L, 'color2') : null,
      slider('Força', L, 'strength', 0, 1.5, 0.01),
      k !== 'vignette' ? slider('Tamanho', L, 'size', 20, Math.max(W(), H()) * 1.5, 1) : null,
      (k === 'rays' || k === 'sparkles') ? slider(k === 'rays' ? 'Raios' : 'Quantidade', L, 'count', 3, 40, 1) : null,
      (k === 'rays' || k === 'beam' || k === 'vignette') ? slider(k === 'vignette' ? 'Alcance' : 'Abertura', L, 'spread', 0.05, 1, 0.01) : null,
      (k === 'rays' || k === 'beam' || k === 'flare') ? slider('Ângulo', L, 'rot', -180, 180, 1) : null,
      (k === 'rays' || k === 'sparkles') ? h('div', { class: 'btns' }, btn('Sortear de novo', () => { L.seed = (Math.random() * 1e6) | 0; changed(); })) : null,
      choose('Mistura', L, 'blend', blends), slider('Opacidade', L, 'opacity', 0, 1, 0.05)),
      k !== 'vignette' ? sec('Posição', slider('X', L, 'x', 0, W(), 1), slider('Y', L, 'y', 0, H(), 1),
        h('div', { class: 'muted' }, k === 'side' ? 'X na metade esquerda = luz vindo da esquerda.' : 'Também dá pra arrastar o centro no palco.')) : null);
  }
  function structureInspector(box, L) {
    const grid = blockPicker(id => { buildBlock = id; buildMode = true; refreshInspector(); markDirty(); }, buildBlock);
    const counts = {};
    for (const b of L.blocks) counts[b[3]] = (counts[b[3]] || 0) + 1;
    box.append(
      sec('Construir',
        h('div', { class: 'btns' }, btn(buildMode ? 'Modo construir: LIGADO' : 'Modo construir: desligado', () => { buildMode = !buildMode; refreshInspector(); markDirty(); }, buildMode ? 'primary' : '')),
        h('div', { class: 'muted' }, 'Ligado: clique numa face coloca bloco · botão direito / Alt+clique remove · arrastar ainda gira a câmera.'),
        grid,
        h('div', { class: 'btns' },
          btn('Trocar todos pelo bloco escolhido', () => { L.blocks.forEach(b => (b[3] = buildBlock)); changed(true); }),
          btn('Voltar a 1 bloco', () => { L.blocks = [L.blocks[0]]; changed(true); })),
        h('div', { class: 'muted' }, L.blocks.length + ' bloco(s)')),
      transform3D(L));
  }
  function itemInspector(box, L) {
    const grid = itemPicker(id => { const it = PX.item(id); L.sprite = id; L.img = null; L.name = it.name; L.glint = it.glint; changed(true); }, L.img ? null : L.sprite);
    box.append(sec('Item', grid, check('Encantado (brilho roxo)', L, 'glint')), transform2D(L, 'size', 8, Math.max(W(), H()), 1));
  }
  function textInspector(box, L) {
    const ta = h('textarea', {}); ta.value = L.text;
    ta.addEventListener('input', () => { L.text = ta.value; changed(); });
    const fonts = ['Luckiest Guy', 'Anton', 'Bangers', 'Lilita One', 'Bungee', 'Press Start 2P', 'Silkscreen', 'Impact', 'Arial Black'].map(f => [f, f]);
    box.append(
      sec('Texto', ta, h('div', { class: 'muted' }, 'Enter quebra linha.'),
        choose('Fonte', L, 'font', fonts), slider('Espaço linhas', L, 'lineH', 0.7, 1.6, 0.01),
        color('Cor', L, 'fill'), check('Degradê', L, 'gradient', () => refreshInspector()), L.gradient ? color('Cor de baixo', L, 'fill2') : null,
        color('Borda', L, 'stroke'), slider('Espessura borda', L, 'strokeW', 0, 40, 1)),
      transform2D(L, 'size', 8, 600, 1));
  }
  function imageInspector(box, L) {
    box.append(sec('Imagem', h('div', { class: 'btns' }, btn('Trocar imagem…', async () => {
      const f = await pickFile('image/*'); if (!f) return;
      L.src = addAsset(await readDataURL(f)); getImg(L.src); changed(true);
    }))), transform2D(L, 'scale', 0.02, 4, 0.01));
  }
  function backdropInspector(box, L) {
    const opts = Object.entries(BG).map(([k, v]) => [k, v.name]);
    const s = L.style, st = BG[s] || {};
    for (const k in SKY_DEF) if (L[k] === undefined) L[k] = SKY_DEF[k];
    if (L.sunY === undefined || L.sunY === null) L.sunY = st.sunY || 0.14;
    const scenic = isScenic(s), hasSun = !!(st.sun || st.moon);
    box.append(...[sec('Fundo', choose('Estilo', L, 'style', opts, () => { L.sunY = null; refreshInspector(); refreshLeft(); }),
      s === 'cor' ? color('Cor', L, 'c1') : null,
      s === 'grad' ? [color('Cor de cima', L, 'c1'), color('Cor de baixo', L, 'c2')] : null,
      s === 'imagem' ? [h('div', { class: 'btns' }, btn('Escolher imagem…', async () => {
        const f = await pickFile('image/*'); if (!f) return; L.img = addAsset(await readDataURL(f)); changed(true);
      })), slider('Desfoque', L, 'imgBlur', 0, 40, 1), slider('Escurecer', L, 'dim', 0, 0.9, 0.05)] : null,
      scenic ? [
        (st.cloud || st.embers) ? check(st.embers ? 'Faíscas' : 'Nuvens', L, 'clouds', refreshInspector) : null,
        hasSun ? check(st.moon ? 'Lua' : 'Sol', L, 'sun', refreshInspector) : st.bolt ? check('Raio', L, 'sun') : null,
        h('div', { class: 'btns' }, btn([ICON('dice'), 'Sortear de novo'], () => { L.seed = (Math.random() * 1e6) | 0; changed(); }))] : null,
      slider('Opacidade', L, 'opacity', 0, 1, 0.05)),
      scenic && hasSun && L.sun ? sec(st.moon ? 'Lua' : 'Sol',
        slider('Posição', L, 'sunX', 0, 1, 0.01), slider('Altura', L, 'sunY', 0, 0.8, 0.01), slider('Tamanho', L, 'sunSize', 0.3, 3, 0.05)) : null,
      scenic && st.cloud && L.clouds ? sec('Nuvens',
        slider('Quantidade', L, 'cloudAmt', 0, 30, 1), slider('Tamanho', L, 'cloudSize', 0.4, 2.5, 0.05), slider('Até que altura', L, 'cloudY', 0.05, 0.9, 0.01)) : null,
      scenic ? sec('Clima e cores',
        choose('Clima', L, 'weather', [['auto', 'Do estilo'], ['limpo', 'Limpo'], ['chuva', 'Chuva'], ['neve', 'Neve']]),
        slider('Brilho no horizonte', L, 'glow', 0, 0.8, 0.02),
        check('Usar minhas cores', L, 'ownColors', refreshInspector),
        L.ownColors ? [color('Cor de cima', L, 'sky1'), color('Cor de baixo', L, 'sky2')] : null) : null].filter(Boolean));
  }
  function docInspector(box) {
    box.append(h('h3', {}, 'Nada selecionado'),
      h('div', { class: 'muted' }, 'Clique em algo no palco ou na lista de camadas.'),
      sec('Encaixe', check('Encaixar blocos e jogador ao arrastar', prefs, 'snap', () => localStorage.setItem('animmaker.snap', prefs.snap ? '1' : '0')),
        h('div', { class: 'muted' }, 'Segurar Ctrl enquanto arrasta solta o encaixe na hora.')),
      sec('Câmera', slider('Zoom da lente', S.cam, 'fov', 15, 90, 1), slider('Distância', S.cam, 'dist', 1, 40, 0.1),
        h('div', { class: 'btns' }, btn('Câmera padrão', resetCam))),
      lightSection(),
      texSection(),
      h('div', { class: 'note' }, 'Dica: cada jogador, mob, construção, item e texto é uma camada separada, com efeitos próprios. ▲▼ decidem o que fica na frente.'));
  }
  function texSection() {
    const where = navigator.platform && /win/i.test(navigator.platform) ? '%APPDATA%\\.minecraft\\versions\\(versão)\\(versão).jar' : '.minecraft/versions/(versão)/(versão).jar';
    return card('Texturas do Minecraft', !PX.usingMC(),
      h('div', { class: 'muted' }, PX.usingMC() ? 'Usando as texturas reais do jogo.' : 'Usando texturas desenhadas por código.'),
      h('div', { class: 'btns' }, btn('Abrir .jar do Minecraft…', openJar, PX.usingMC() ? '' : 'primary'),
        PX.usingMC() && !window.MC_TEX ? btn('Esquecer texturas', async () => { await JAR.forget(); location.reload(); }) : null),
      h('div', { class: 'muted' }, 'O arquivo fica em ' + where + '. É lido só no seu navegador, nada é enviado. Versões novas trazem a maça e a lança; dá pra escolher dois jars juntos (um novo e um 1.20.1) pra ter tudo.'));
  }
  function lightSection() {
    return sec('Luz da cena 3D',
      h('div', { class: 'btns' }, Object.keys(LIGHT_PRESETS).map(n => btn(n, () => { S.light = Object.assign(defaultLight(), LIGHT_PRESETS[n]); changed(true); }))),
      slider('Ambiente', S.light, 'ambient', 0, 1.5, 0.01), color('Cor ambiente', S.light, 'ambColor'),
      slider('Sol', S.light, 'sun', 0, 1.5, 0.01), color('Cor do sol', S.light, 'sunColor'),
      slider('Direção do sol', S.light, 'angle', -180, 180, 1), slider('Altura do sol', S.light, 'height', 0, 90, 1),
      slider('Contraluz', S.light, 'rim', 0, 1.5, 0.01), color('Cor da contraluz', S.light, 'rimColor'),
      choose('Contraluz vem da', S.light, 'rimSide', [['1', 'Direita'], ['-1', 'Esquerda']], () => { S.light.rimSide = +S.light.rimSide; }));
  }
  function resetCam() { S.cam = defaultCam(); S.view = null; refreshViewbar(); markDirty(); saveSoon(); refreshInspector(); }

  function fxSection(L) {
    const fx = L.fx;
    const box = h('div', {});
    const group = (title, o, build) => {
      const body = h('div', { class: 'fx-body' });
      const cb = h('input', { type: 'checkbox', checked: o.on });
      const fill = () => { body.innerHTML = ''; if (o.on) build(body); };
      cb.addEventListener('change', () => { o.on = cb.checked; fill(); changed(); });
      fill();
      box.append(h('div', { class: 'fx-head' }, cb, h('label', {}, title)), body);
    };
    group('Contorno', fx.outline, b => b.append(color('Cor', fx.outline, 'color'), slider('Espessura', fx.outline, 'w', 1, 40, 1)));
    group('Brilho em volta', fx.glow, b => b.append(color('Cor', fx.glow, 'color'), slider('Tamanho', fx.glow, 'size', 2, 80, 1), slider('Força', fx.glow, 'str', 1, 4, 1)));
    group('Sombra', fx.shadow, b => b.append(color('Cor', fx.shadow, 'color'), slider('Desloc. X', fx.shadow, 'x', -80, 80, 1), slider('Desloc. Y', fx.shadow, 'y', -80, 80, 1),
      slider('Desfoque', fx.shadow, 'blur', 0, 60, 1), slider('Opacidade', fx.shadow, 'alpha', 0, 1, 0.05)));
    return h('div', {}, card('Efeitos (contorno, brilho, sombra)', true, box),
      card('Ajustes de cor', false, slider('Brilho', fx.adj, 'bright', 0, 200, 1), slider('Contraste', fx.adj, 'contrast', 0, 200, 1),
        slider('Saturação', fx.adj, 'sat', 0, 200, 1), slider('Desfoque', fx.adj, 'blur', 0, 30, 0.5), slider('Opacidade', L, 'opacity', 0, 1, 0.05)));
  }

  // ---------------- Lista de camadas ----------------
  const headCache = new Map();
  function layerIcon(L) {
    const im = src => h('img', { src });
    if (L.type === 'player') {
      const sk = getSkin(L.skin), key = (L.skin || 'default') + sk.ready;
      if (!headCache.has(key)) {
        const c = PX.canvas(8, 8), g = c.getContext('2d');
        g.drawImage(sk.canvas, 8, 8, 8, 8, 0, 0, 8, 8); g.drawImage(sk.canvas, 40, 8, 8, 8, 0, 0, 8, 8);
        headCache.set(key, c.toDataURL());
      }
      return im(headCache.get(key));
    }
    if (L.type === 'structure') return im(PX.blockIcon(L.blocks[0] ? L.blocks[0][3] : 'stone'));
    if (L.type === 'mob') return im(MOBS.icon(L.mob));
    if (L.type === 'item3d') return PX.item(L.item) ? im(spriteURL(L.item)) : 'I';
    if (L.type === 'item') return L.img ? (S.assets[L.img] ? im(S.assets[L.img]) : 'I') : im(spriteURL(L.sprite));
    if (L.type === 'image') return S.assets[L.src] ? im(S.assets[L.src]) : 'Im';
    if (L.type === 'text') return 'T';
    if (L.type === 'camera') return ICON('camera');
    if (L.type === 'lamp') return h('span', { class: 'ico-light', style: `background:${L.color}` });
    if (L.type === 'light') return h('span', { class: 'ico-light', style: `background:${L.kind === 'vignette' ? '#555' : L.color}` });
    return 'F';
  }
  const TYPE_NAME = { player: 'Jogador', mob: 'Mob', item3d: 'Item 3D', structure: 'Blocos', item: 'Item 2D', text: 'Texto', image: 'Imagem', backdrop: 'Fundo', light: 'Luz', lamp: 'Bloco de luz', camera: 'Câmera' };
  let layersTimer = 0;
  function refreshLayersSoon() { clearTimeout(layersTimer); layersTimer = setTimeout(refreshLayers, 100); }
  function refreshLayers() {
    refreshViewbar();
    const list = $('#layerList'); list.innerHTML = '';
    for (let i = S.layers.length - 1; i >= 0; i--) {
      const L = S.layers[i];
      const row = h('div', { class: 'layer' + (L.id === sel ? ' sel' : '') + (L.visible ? '' : ' hidden'), onclick: () => select(L.id) },
        h('div', { class: 'ico' }, layerIcon(L)),
        h('div', { class: 'nm' }, L.type === 'text' ? String(L.text).split('\n')[0] || L.name : L.name, h('small', {}, TYPE_NAME[L.type])),
        h('button', { title: 'Subir', onclick: e => { e.stopPropagation(); moveLayer(L.id, 1); } }, '▲'),
        h('button', { title: 'Descer', onclick: e => { e.stopPropagation(); moveLayer(L.id, -1); } }, '▼'),
        h('button', { title: L.visible ? 'Esconder' : 'Mostrar', onclick: e => { e.stopPropagation(); L.visible = !L.visible; changed(true); } }, L.visible ? '◉' : '○'),
        h('button', { title: 'Apagar', onclick: e => { e.stopPropagation(); removeLayer(L.id); } }, ICON('close')));
      list.append(row);
    }
  }
  function refreshViewbar() {
    const bar = $('#viewbar'); if (!bar) return;
    const cams = S.layers.filter(l => l.type === 'camera'), V = viewCam();
    bar.innerHTML = '';
    if (cams.length) {
      const s = h('select', { class: V ? 'cam' : '', title: 'Por onde você está olhando (V troca)' },
        h('option', { value: '' }, 'Visão livre'), cams.map(c => h('option', { value: c.id }, c.name)));
      s.value = V ? V.id : '';
      s.addEventListener('change', () => setView(s.value));
      bar.append(s);
    }
    bar.append(h('button', { title: 'Pôr uma câmera onde você está olhando e passar a ver por ela', onclick: addCamera }, ICON('plus'), 'Câmera'));
  }
  function refreshAll() { refreshLeft(); refreshInspector(); refreshLayers(); markDirty(); }

  // ---------------- Topo ----------------
  function stamp() { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; }
  function download(blob, name) {
    if (window.GsAndroid) { saveAndroid(blob, name); return; }
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  // dentro do app Android (GsWolf Apps): o WebView não baixa blobs, então o arquivo vai em pedaços
  // pela ponte GsAndroid e é salvo em Downloads/GsWolf
  async function saveAndroid(blob, name) {
    try {
      const buf = new Uint8Array(await blob.arrayBuffer()), CH = 786432;
      GsAndroid.begin(name, blob.type || 'application/octet-stream');
      for (let i = 0; i < buf.length; i += CH) {
        const sub = buf.subarray(i, i + CH); let s = '';
        for (let j = 0; j < sub.length; j += 8192) s += String.fromCharCode.apply(null, sub.subarray(j, j + 8192));
        GsAndroid.chunk(btoa(s));
      }
      toast('Salvo em ' + GsAndroid.end());
    } catch (e) { toast('Não consegui salvar: ' + (e.message || e)); }
  }
  function exportImage(type) {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    // exporta sempre no tamanho cheio, mesmo que a prévia esteja em resolução menor
    const previewRS = RS;
    RS = 1; R3.resize(W(), H());
    hideCams = true; render(); // o modelo das câmeras não sai na imagem
    const src = PX.canvas(W(), H()), g = src.getContext('2d');
    if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, W(), H()); }
    g.drawImage(view, 0, 0);
    hideCams = false;
    RS = previewRS; R3.resize(SW(), SH()); markDirty();
    src.toBlob(b => {
      download(b, `quadro-${stamp()}.${type === 'image/png' ? 'png' : 'jpg'}`);
      const mb = b.size / 1048576;
      toast(`Exportado (${mb.toFixed(2)} MB)` + (mb > 2 ? ' · acima de 2 MB: o YouTube recusa, use JPG' : ''));
    }, type, 0.92);
  }
  function saveProjectFile() { download(new Blob([projectJSON()], { type: 'application/json' }), `animacao-${stamp()}.anim.json`); toast('Projeto salvo.'); }
  // desenho de um quadro pra exportação, na escala pedida (1 = tamanho cheio)
  let exportRS = null;
  // camId: câmera escolhida na exportação ('' = visão livre, undefined = a que está no palco)
  function renderAt(t, rs, camId) {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (exportRS === null) exportRS = RS;
    if (RS !== rs) { RS = rs; R3.resize(SW(), SH()); }
    hideCams = true; if (camId !== undefined) exportView = camId;
    AN.evaluate(t); render();
    return view;
  }
  function endRender() {
    hideCams = false; exportView = undefined;
    if (exportRS !== null) { RS = exportRS; exportRS = null; R3.resize(SW(), SH()); }
    markDirty();
  }

  $('#docSize').addEventListener('change', e => { const [w, hh] = e.target.value.split('x').map(Number); setDocSize(w, hh); });
  for (const b of document.querySelectorAll('[data-format]')) b.addEventListener('click', () => {
    const f = b.dataset.format;
    if (f === 'tall') setDocSize(1080, 1920); else if (f === 'square') setDocSize(1080, 1080); else setDocSize(1280, 720);
    toast(f === 'tall' ? 'Formato Shorts (1080×1920)' : f === 'square' ? 'Formato quadrado (1080×1080)' : 'Formato YouTube (1280×720)');
  });
  $('#btnHelp').onclick = showHelp;
  $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo; $('#btnCam').onclick = resetCam;
  $('#btnExport').onclick = () => AN.openExport();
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
  $('#btnExportJpg').onclick = () => exportImage('image/png');
  $('#btnSave').onclick = saveProjectFile;
  $('#btnOpen').onclick = async () => {
    const f = await pickFile('.json,application/json'); if (!f) return;
    try {
      const o = JSON.parse(await readText(f));
      if (o.app !== 'animmaker' && o.app !== 'thumbmaker') throw new Error('formato');
      loadProject(o); AN.resync(); applyDocSize(); refreshAll(); hist.stack = []; hist.i = -1; commit();
      toast(o.app === 'thumbmaker' ? 'Thumb aberta: agora é só animar!' : 'Projeto aberto.');
    } catch (e) { toast('Esse arquivo não é um projeto do GsAnimMaker nem do GsThumbMaker.'); }
  };
  $('#btnNew').onclick = () => {
    if (!confirm('Começar um projeto novo? O atual será substituído (salve antes se quiser guardar).')) return;
    S.assets = {}; defaultProject(); AN.resync(); applyDocSize(); refreshAll(); commit();
  };

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  // ---------------- Início ----------------
  start();
  async function start() {
  // texturas: js/mc-textures.js (versão local) ou as guardadas de um .jar aberto antes
  let usedMC = await PX.loadMC(), cached = null;
  if (!usedMC) { cached = await JAR.load(); if (cached) usedMC = await PX.loadMC(cached); }
  // skin padrão: a do arquivo de texturas; no site publicado, img/skin-padrao.png
  const skinURL = window.MC_SKIN || (location.protocol !== 'file:' ? '../img/skin-padrao.png' : null);
  if (skinURL) {
    try { DEFAULT_SKIN = normalizeSkin(await loadImage(skinURL)); } catch (e) { /* fica a desenhada */ }
  }
  DEFAULT_SLIM = isSlim(DEFAULT_SKIN);
  R3.init(W(), H());
  AN = ANIM({
    S, h, toast, W, H, is3D, posableOf, canHold, selLayer, select: id => select(id), markDirty, renderNow: () => render(),
    commit, commitSoon, refreshInspector, layerName: L => L.name, download, stamp,
    frameSize: rs => [Math.max(1, Math.round(W() * rs)), Math.max(1, Math.round(H() * rs))], renderAt, endRender,
    cameras: () => S.layers.filter(l => l.type === 'camera'), viewId: () => (viewCam() || {}).id || '', addCamera, setView,
  });
  let loaded = false;
  try {
    const o = JSON.parse(localStorage.getItem('animmaker.v1') || 'null');
    if (o && o.app === 'animmaker' && !location.hash.includes('fresh')) { loadProject(o); loaded = true; }
  } catch (e) { /* projeto salvo corrompido: começa do zero */ }
  if (!loaded) defaultProject();
  AN.buildTimeline();
  AN.resync();
  applyDocSize();
  refreshAll();
  commit();
  if (document.fonts) document.fonts.ready.then(() => { bumpAssets(); refreshInspectorSoon(); });
  // sem texturas locais: baixa as do jogo em segundo plano (e de novo quando a versão do site muda)
  if (!window.MC_TEX && (!cached || (String(cached.__source || '').startsWith('online-') && cached.__source !== JAR.ONLINE_TAG))) {
    downloadTextures(!cached);
  }
  // Atalhos de teste pela URL: #sel=2&tab=items&build=1
  const qs = new URLSearchParams(location.hash.slice(1));
  markRails();
  const skinQ = new URLSearchParams(location.search).get('skin');
  if (skinQ) {
    history.replaceState(null, '', location.pathname + location.hash);
    const rec = SkinLib.get(skinQ);
    if (rec) { playerWithSkin(rec); refreshAll(); toast('Skin "' + rec.name + '" no palco.'); }
  }
  if (qs.get('sky')) { const bd = getBackdrop(); bd.style = qs.get('sky'); bd.sunY = null; sel = bd.id; changed(true); refreshAll(); }
  // #autokey=1: em 2 s empurra o bloco ? 2 blocos pra esquerda (como se arrastasse) e volta pra 1 s
  if (qs.get('autokey')) {
    const B = S.layers.find(l => l.name === 'Bloco ?');
    AN.setTime(2); render(); B.x -= 3; B.y += 1; changed(); render(); AN.setTime(1);
  }
  // #cam=1: cria uma câmera e, em 2 s, leva ela 2 blocos pra frente olhando 30° pra direita; #view=free volta pra visão livre
  if (qs.get('cam')) {
    addCamera(); const V = viewCam();
    AN.setTime(2); render(); camMove(V, 2, 0, 0, true); camLook(V, 120, 0); render(); AN.setTime(0);
  }
  if (qs.get('view') === 'free') { setView(null); if (qs.get('cam')) select(S.layers.find(l => l.type === 'camera').id); }
  if (qs.get('t')) AN.setTime(+qs.get('t'));
  if (qs.get('play')) AN.play();
  // #exp=gif|mp4|webm: exporta e mostra o tamanho no topo (teste)
  if (qs.get('exp')) setTimeout(async () => {
    const t0 = performance.now();
    try {
      const b = await AN.exportAnim(qs.get('exp'), { scale: +(qs.get('scale') || 0.5), gifW: 320, gifFps: 10 }, f => { $('.brand-sub').textContent = Math.round(f * 100) + '% ' + Math.round(performance.now() - t0) + 'ms'; });
      $('.brand-sub').textContent = `${qs.get('exp')} ${b.size} bytes ${Math.round(performance.now() - t0)}ms`;
      if (qs.get('show')) { const u = URL.createObjectURL(b), el = h(qs.get('exp') === 'gif' ? 'img' : 'video', { src: u, style: 'position:fixed;left:0;top:0;width:640px;z-index:99;background:#000' }); if (el.tagName === 'VIDEO') { el.muted = true; el.addEventListener('loadeddata', () => { el.currentTime = +qs.get('show'); }); } document.body.append(el); }
    } catch (e) { $('.brand-sub').textContent = 'ERRO ' + e.message; console.log('EXPERR', e.stack); }
  }, 500);
  if (qs.get('tab')) setLeft(true, qs.get('tab'));
  if (qs.get('panel')) setRight(true, qs.get('panel'));
  if (qs.get('stack') && S.layers[1] && S.layers[1].type === 'structure') {
    for (const id of qs.get('stack').split(',')) {
      const top = S.layers.filter(l => l.type === 'structure').pop();
      const nb = mkStructure([[0, 0, 0, id]], PX.block(id).name); render(); stackOn(nb, top); addLayer(nb);
    }
  }
  if (qs.get('sel') && S.layers[+qs.get('sel')]) { select(S.layers[+qs.get('sel')].id); if (qs.get('build')) { buildMode = true; refreshInspector(); } }
  if (qs.get('light')) { const L = mkLight(qs.get('light')); addLayer(L); refreshAll(); }
  if (qs.get('gz')) setGizmo(qs.get('gz') === 'rot' ? 'rotate' : 'move');
  if (qs.get('row')) { // fila de mobs sozinhos (teste)
    const ids = qs.get('row').split(','), n = ids.length;
    S.layers = [S.layers.find(l => l.type === 'backdrop')]; sel = null;
    Object.assign(S.cam, { tx: 0, ty: 0.9, tz: 0, dist: 1.6 + n * 1.25, theta: +(qs.get('th') || 0.5), phi: 0.15 });
    ids.forEach((id, i) => { const L = mkMob(id); Object.assign(L, { x: (i - (n - 1) / 2) * 1.7, ry: 0 }); S.layers.push(L); });
    refreshAll();
  }
  if (qs.get('mob')) for (const id of qs.get('mob').split(',')) place3D(mkMob(id));
  if (qs.get('item3d')) for (const id of qs.get('item3d').split(',')) place3D(mkItem3D(id));
  if (qs.get('held')) { // #held=iron_spear ou #held=l:iron_spear (mão esquerda, braço pra cima)
    const L = S.layers.find(l => l.type === 'player'), [side, id] = qs.get('held').includes(':') ? qs.get('held').split(':') : ['r', qs.get('held')];
    L.held[side] = id; L.pose[side + 'Arm'] = side === 'l' ? [0, 0, 150] : [-25, 0, 0];
    if (qs.get('twist')) L.heldTwist[side] = +qs.get('twist');
    changed(true);
  }
  if (qs.get('plains')) addPlains(+qs.get('plains') || 15);
  if (qs.get('plat')) addGround(platform(+qs.get('plat')), 'Plataforma', +qs.get('plat'));
  if (qs.get('fly')) {   // teste: fly=teclas,ms  (ex.: fly=wd,800)
    const [keys, ms] = qs.get('fly').split(','), ev = (t, key) => document.dispatchEvent(new KeyboardEvent(t, { key, bubbles: true }));
    setTimeout(() => { [...keys].forEach(k => ev('keydown', k === '_' ? ' ' : k)); setTimeout(() => [...keys].forEach(k => ev('keyup', k === '_' ? ' ' : k)), +ms || 800); }, 300);
  }
  // #posedrag=rArm,dx,dy: simula pegar a parte do jogador selecionado e arrastar (dx,dy em pixels do documento)
  if (qs.get('posedrag')) {
    const [part, dx, dy] = qs.get('posedrag').split(','), L = S.layers.find(l => l.type === 'player');
    select(L.id); enterEdit(); render();
    const pb = R3.partBox(L, part, W(), H()), r = overlay.getBoundingClientRect();
    const toC = (x, y) => ({ clientX: r.left + x * r.width / W(), clientY: r.top + y * r.height / H(), pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true });
    // procura um ponto que acerte a parte, do meio pra ponta
    let x0 = (pb[0] + pb[2]) / 2, y0 = (pb[1] + pb[3]) / 2;
    for (let t = 0.5; t <= 0.95; t += 0.05) {
      for (let s = 0.2; s <= 0.8; s += 0.1) {
        const x = pb[0] + (pb[2] - pb[0]) * s, y = pb[1] + (pb[3] - pb[1]) * t;
        if (R3.pickPart(L, x / W() * 2 - 1, -(y / H() * 2 - 1)) === part) { x0 = x; y0 = y; }
      }
    }
    overlay.dispatchEvent(new PointerEvent('pointerdown', toC(x0, y0)));
    for (let i = 1; i <= 10; i++) overlay.dispatchEvent(new PointerEvent('pointermove', toC(x0 + dx * i / 10, y0 + dy * i / 10)));
    overlay.dispatchEvent(new PointerEvent('pointerup', toC(x0 + +dx, y0 + +dy)));
    $('.brand-sub').textContent = part + ' = ' + JSON.stringify(L.pose[part]);
  }
  // #perf=1: mede o tempo de desenho girando a câmera (mostra no topo)
  if (qs.get('perf')) setTimeout(() => {
    const n = 12, L = S.layers.find(l => l.type === 'player'), out = [];
    const run = (label, crop) => {
      noCrop = !crop;
      const g = view.getContext('2d'), t0 = performance.now();
      for (let i = 0; i < n; i++) { S.cam.theta += 0.02; L.x += 0.005; render(); g.getImageData(0, 0, 1, 1); } // getImageData: espera a GPU terminar
      out.push(label + ' ' + ((performance.now() - t0) / n).toFixed(1) + 'ms');
    };
    run('recorte', true); run('inteiro', false); run('recorte', true); run('inteiro', false);
    noCrop = false;
    $('.brand-sub').textContent = `RS=${RS} · ` + out.join(' · ');
  }, 1500);
  if (qs.get('nat')) { // fila de árvores / planície sozinhas (teste)
    const ids = qs.get('nat').split(','), n = ids.length;
    S.layers = [S.layers.find(l => l.type === 'backdrop')]; sel = null;
    Object.assign(S.cam, { tx: 0, ty: 3, tz: 0, dist: ids.includes('plains') ? 26 : 8 + n * 5, theta: 0.5, phi: 0.3 });
    ids.forEach((k, i) => { const L = mkStructure(k === 'plains' ? plains() : tree(k), k); L.x = (i - (n - 1) / 2) * 7; S.layers.push(L); });
    refreshAll();
  }
  if (qs.get('fmt')) setDocSize(...qs.get('fmt').split('x').map(Number));
  if (qs.get('edit')) { enterEdit(); editPart = qs.get('edit'); refreshInspector(); markDirty(); }
  requestAnimationFrame(fitStage);
  // o palco acompanha a abertura/fechamento dos painéis (inclusive durante a animação)
  if (window.ResizeObserver) new ResizeObserver(() => { fitStage(); markDirty(); }).observe($('#stageWrap'));
  if (!usedMC) toast('Texturas simplificadas. Pra usar as reais: Blocos → "Abrir .jar do Minecraft".');
  }
})();
