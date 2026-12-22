// GsAnimMaker: linha do tempo, quadros-chave, animações prontas e exportação (MP4, WebM, GIF).
// Cada propriedade numérica de uma camada (ou da câmera) pode ter uma trilha: [[tempo, valor, curva], ...].
// Mexer em algo com o cursor do tempo em outro ponto grava um quadro-chave sozinho.
window.ANIM = api => {
  const { S, h, toast } = api;
  const defaults = () => ({ dur: 5, fps: 30, t: 0, loop: true, rec: true, camRec: false, tracks: {} });
  const A = () => S.anim || (S.anim = defaults());
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------- caminhos animáveis ----------------
  const CAM = ['theta', 'phi', 'dist', 'tx', 'ty', 'tz', 'fov'];
  function pathsOf(obj, id) {
    if (id === 'cam') return CAM;
    const L = obj;
    if (L.type === 'camera') return ['x', 'y', 'z', 'rx', 'ry', 'rz', 'fov'];
    if (api.is3D(L)) {
      const p = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'scale', 'opacity'];
      for (const part of api.posableOf(L)) p.push(part + '.0', part + '.1', part + '.2');
      if (api.canHold(L)) p.push('heldAngle');
      return p.map(k => k.includes('.') ? 'pose.' + k : k);
    }
    if (L.type === 'text' || L.type === 'item') return ['x', 'y', 'size', 'rot', 'opacity'];
    if (L.type === 'image') return ['x', 'y', 'scale', 'rot', 'opacity'];
    if (L.type === 'light') return ['x', 'y', 'size', 'strength', 'rot', 'opacity'];
    if (L.type === 'backdrop') return ['opacity', 'sunX', 'sunY', 'glow'];
    return [];
  }
  function get(o, p) { for (const k of p.split('.')) { if (o == null) return undefined; o = o[k]; } return o; }
  function set(o, p, v) {
    const ks = p.split('.'), last = ks.pop();
    for (const k of ks) { if (o[k] == null) return; o = o[k]; }
    o[last] = v;
  }
  const target = id => id === 'cam' ? S.cam : S.layers.find(l => l.id === id);
  const targets = () => [['cam', S.cam], ...S.layers.map(l => [l.id, l])];

  // ---------------- curvas ----------------
  const c1 = 1.70158, c3 = c1 + 1;
  const EASE = {
    suave: u => u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2,
    linear: u => u,
    saida: u => 1 - (1 - u) ** 3,
    entrada: u => u * u * u,
    elastico: u => 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2,
    constante: u => u >= 1 ? 1 : 0,
  };
  const EASE_NAMES = { suave: 'Suave', linear: 'Linear', saida: 'Rápido → devagar', entrada: 'Devagar → rápido', elastico: 'Com elástico', constante: 'Pulo (sem transição)' };
  function sample(keys, t) {
    if (!keys.length) return undefined;
    if (t <= keys[0][0]) return keys[0][1];
    const n = keys.length;
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (i < n - 2 && keys[i + 1][0] <= t) i++;
    const [t0, v0] = keys[i], [t1, v1, e] = keys[i + 1];
    const u = (t - t0) / Math.max(1e-9, t1 - t0);
    return v0 + (v1 - v0) * (EASE[e] || EASE.suave)(u);
  }

  // ---------------- avaliação e gravação automática ----------------
  const lastEval = new Map();
  let busy = false; // tocando ou exportando: nada é gravado
  const record = (id, obj) => { const r = {}; for (const p of pathsOf(obj, id)) { const v = get(obj, p); if (typeof v === 'number') r[p] = v; } lastEval.set(id, r); };
  function evaluate(t) {
    const an = A();
    for (const [id, tr] of Object.entries(an.tracks)) {
      if (id === 'cam' && !an.camRec) continue;
      const obj = target(id);
      if (!obj) { if (id !== 'cam') delete an.tracks[id]; continue; }
      for (const [p, keys] of Object.entries(tr)) { const v = sample(keys, t); if (v !== undefined) set(obj, p, v); }
    }
    for (const [id, obj] of targets()) record(id, obj);
  }
  function upsert(keys, t, v, e = 'suave') {
    const k = keys.find(k => Math.abs(k[0] - t) < 1e-4);
    if (k) k[1] = v; else { keys.push([t, v, e]); keys.sort((a, b) => a[0] - b[0]); }
  }
  // chamado antes de cada desenho: o que mudou desde a última avaliação vira quadro-chave no tempo atual
  function autoKey() {
    if (busy) return false;
    const an = A(), T = an.t; let keyed = false;
    for (const [id, obj] of targets()) {
      const rec = lastEval.get(id);
      if (!rec) { record(id, obj); continue; }
      const active = id === 'cam' ? an.camRec : an.rec;
      for (const p of pathsOf(obj, id)) {
        const cur = get(obj, p);
        if (typeof cur !== 'number') continue;
        const prev = rec[p];
        rec[p] = cur;
        if (prev === undefined || Math.abs(cur - prev) < 1e-9 || !active) continue;
        const tr = an.tracks[id] || (an.tracks[id] = {});
        if (!tr[p]) { if (T <= 0) continue; tr[p] = [[0, prev, 'suave'], [T, cur, 'suave']]; }
        else upsert(tr[p], T, cur);
        keyed = true;
      }
    }
    if (keyed) { drawTimeline(); api.commitSoon(); }
    return keyed;
  }
  function resync() { lastEval.clear(); evaluate(A().t); drawTimeline(); updateBar(); }

  // ---------------- tempo e reprodução ----------------
  const snap = t => Math.round(t * A().fps) / A().fps;
  function setTime(t, exact) {
    const an = A();
    an.t = clamp(exact ? t : snap(t), 0, an.dur);
    evaluate(an.t); api.markDirty(); drawTimeline(); updateClock();
  }
  let playing = false, playRaf = 0, playStart = 0;
  function play() {
    const an = A();
    if (playing) return pause();
    if (an.t >= an.dur - 1e-6) an.t = 0;
    playing = true; busy = true; playStart = performance.now() - an.t * 1000;
    const step = now => {
      if (!playing) return;
      let t = (now - playStart) / 1000;
      if (t >= an.dur) { if (an.loop) { playStart = now; t = 0; } else { an.t = an.dur; pause(); return; } }
      an.t = t; evaluate(t); api.renderNow(); drawTimeline(); updateClock();
      playRaf = requestAnimationFrame(step);
    };
    playRaf = requestAnimationFrame(step); updateBar();
  }
  function pause() {
    playing = false; busy = false; cancelAnimationFrame(playRaf);
    setTime(A().t); updateBar(); api.refreshInspector();
  }

  // ---------------- quadros-chave ----------------
  let selKey = null; // { id, t }
  function keyTimes(id) {
    const tr = A().tracks[id]; if (!tr) return [];
    const set = new Set(); for (const keys of Object.values(tr)) for (const k of keys) set.add(Math.round(k[0] * 1000) / 1000);
    return [...set].sort((a, b) => a - b);
  }
  // "Marcar": grava todas as propriedades da camada no tempo atual
  function markKey(id) {
    const an = A(), obj = target(id); if (!obj) return;
    if (id === 'cam') an.camRec = true;
    const tr = an.tracks[id] || (an.tracks[id] = {});
    for (const p of pathsOf(obj, id)) { const v = get(obj, p); if (typeof v === 'number') upsert(tr[p] || (tr[p] = []), an.t, v); }
    selKey = { id, t: an.t };
    record(id, obj); drawTimeline(); updateBar(); api.commit();
  }
  function eachKeyAt(id, t, fn) {
    const tr = A().tracks[id]; if (!tr) return;
    for (const p of Object.keys(tr)) {
      tr[p] = tr[p].filter(k => !(Math.abs(k[0] - t) < 1e-3 && fn(k) === 'del'));
      if (!tr[p].length) delete tr[p];
    }
    if (!Object.keys(tr).length) delete A().tracks[id];
  }
  // o quadro-chave em que os botões agem: o clicado, ou o da camada selecionada bem no cursor
  function curKey() {
    if (selKey) return selKey;
    const L = api.selLayer(), id = L ? L.id : 'cam', t = A().t;
    const hit = keyTimes(id).find(k => Math.abs(k - t) < 1e-3);
    return hit === undefined ? null : { id, t: hit };
  }
  function deleteKey() {
    const k = curKey(); if (!k) return false;
    eachKeyAt(k.id, k.t, () => 'del');
    selKey = null; resync(); api.markDirty(); api.commit();
    return true;
  }
  function moveKey(id, from, to) {
    const tr = A().tracks[id]; if (!tr || Math.abs(from - to) < 1e-6) return;
    for (const keys of Object.values(tr)) {
      // o que já estava no destino é substituído
      const moving = keys.filter(k => Math.abs(k[0] - from) < 1e-3);
      if (!moving.length) continue;
      for (let i = keys.length - 1; i >= 0; i--) if (Math.abs(keys[i][0] - to) < 1e-3 && !moving.includes(keys[i])) keys.splice(i, 1);
      moving.forEach(k => { k[0] = to; });
      keys.sort((a, b) => a[0] - b[0]);
    }
  }
  function easeAt(id, t) {
    const tr = A().tracks[id];
    if (tr) for (const keys of Object.values(tr)) for (const k of keys) if (Math.abs(k[0] - t) < 1e-3) return k[2] || 'suave';
    return 'suave';
  }
  function setEase(id, t, e) { eachKeyAt(id, t, k => { k[2] = e; }); resync(); api.markDirty(); api.commit(); }
  function clearTracks(id) { delete A().tracks[id]; selKey = null; resync(); api.markDirty(); api.commit(); }

  // ---------------- animações prontas ----------------
  // cada ação gera quadros-chave a partir do tempo atual; 'shift' = trilhas cujo valor final continua depois (andar, girar)
  function bake(id, action, dur) {
    const an = A(), obj = target(id); if (!obj) return;
    const t0 = an.t, t1 = Math.min(an.dur, t0 + dur);
    if (t1 - t0 < 0.05) { toast('Sem espaço na linha do tempo: volte o cursor ou aumente a duração.'); return; }
    if (id === 'cam') an.camRec = true;
    const tr = an.tracks[id] || (an.tracks[id] = {});
    const base = p => tr[p] ? sample(tr[p], t0) : get(obj, p);
    const gen = {};
    const put = (p, t, v, e = 'suave') => { if (typeof base(p) !== 'number') return; (gen[p] || (gen[p] = [])).push([Math.round(clamp(t, t0, t1) * 1000) / 1000, v, e]); };
    const ctx = { L: obj, t0, t1, d: t1 - t0, base, put, parts: id === 'cam' ? [] : api.posableOf(obj), W: api.W(), H: api.H() };
    action.run(ctx);
    for (const [p, keys] of Object.entries(gen)) {
      const b = base(p), endV = keys[keys.length - 1][1];
      const old = tr[p] || [];
      const after = old.filter(k => k[0] > t1 + 1e-4).map(k => [k[0], k[1] + ((action.shift || []).includes(p) ? endV - b : 0), k[2]]);
      const before = old.filter(k => k[0] < t0 - 1e-4);
      const mid = []; for (const k of keys) { const i = mid.findIndex(m => Math.abs(m[0] - k[0]) < 1e-4); if (i >= 0) mid[i] = k; else mid.push(k); }
      tr[p] = [...before, ...mid.sort((a, c) => a[0] - c[0]), ...after];
    }
    selKey = null; resync(); api.markDirty(); api.commit();
    if (!quiet) toast(`${action.name.replace(/^\S+\s/, '')}: ${(t1 - t0).toFixed(1)} s a partir de ${t0.toFixed(2)} s`);
  }
  let quiet = false;
  const ALL_ACTIONS = () => [...CHAR, ...OBJ3D, ...TWO_D, ...CAMERA, ...CAMOBJ];
  // usado pela cena de exemplo: aplica uma ação num tempo sem mexer no cursor
  function runAction(id, aid, t0, dur) {
    const a = ALL_ACTIONS().find(x => x.id === aid), an = A(), keep = an.t;
    an.t = t0; evaluate(t0); quiet = true;
    try { bake(id, a, dur || a.dur); } finally { quiet = false; an.t = keep; evaluate(keep); }
  }
  function key(id, p, t, v, e = 'suave') { const tr = A().tracks[id] || (A().tracks[id] = {}); upsert(tr[p] || (tr[p] = []), t, v, e); }
  // sequência de valores em passos iguais
  const steps = (c, p, vals, e = 'suave') => vals.forEach((v, i) => c.put(p, c.t0 + c.d * i / (vals.length - 1), v, e));
  const has = (c, part) => c.parts.includes(part);
  const legPairs = c => has(c, 'rLeg') ? [['rLeg', -1], ['lLeg', 1]] : has(c, 'rfLeg') ? [['rfLeg', 1], ['lhLeg', 1], ['lfLeg', -1], ['rhLeg', -1]] : [];
  function gait(c, period, amp, speed) {
    const n = Math.max(1, Math.round(c.d / period * 4));
    for (let i = 0; i <= n; i++) {
      const t = c.t0 + c.d * i / n, s = i === n ? 0 : Math.sin(i / 4 * Math.PI * 2);
      if (has(c, 'rArm')) { c.put('pose.rArm.0', t, c.base('pose.rArm.0') + amp * s); c.put('pose.lArm.0', t, c.base('pose.lArm.0') - amp * s); }
      for (const [leg, sg] of legPairs(c)) c.put(`pose.${leg}.0`, t, c.base(`pose.${leg}.0`) + sg * amp * s);
      if (speed > 3) c.put('y', t, c.base('y') + (i % 2 ? 0.08 : 0));
    }
    const ry = (c.L.ry || 0) * Math.PI / 180, dist = speed * c.d;
    c.put('x', c.t0, c.base('x'), 'linear'); c.put('x', c.t1, c.base('x') + Math.sin(ry) * dist, 'linear');
    c.put('z', c.t0, c.base('z'), 'linear'); c.put('z', c.t1, c.base('z') + Math.cos(ry) * dist, 'linear');
  }
  const jitter = (c, p, amt, every = 0.05) => { const n = Math.max(2, Math.round(c.d / every)); for (let i = 0; i <= n; i++) c.put(p, c.t0 + c.d * i / n, c.base(p) + (i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * amt * (1 - i / n * 0.5)), 'linear'); };
  const sizeKey = L => L.type === 'image' ? 'scale' : 'size';

  const CHAR = [
    { id: 'andar', name: '🚶 Andar', dur: 2, shift: ['x', 'z'], run: c => gait(c, 0.8, 32, 1.4) },
    { id: 'correr', name: '🏃 Correr', dur: 1.5, shift: ['x', 'z'], run: c => gait(c, 0.5, 62, 4) },
    { id: 'pular', name: '⤴️ Pular', dur: 0.8, run: c => {
      const y = c.base('y'); c.put('y', c.t0, y); c.put('y', c.t0 + c.d * 0.45, y + 1.25, 'saida'); c.put('y', c.t1, y, 'entrada');
      if (has(c, 'rArm')) for (const [p, s] of [['pose.rArm.2', -1], ['pose.lArm.2', 1]]) { const b = c.base(p); c.put(p, c.t0, b); c.put(p, c.t0 + c.d * 0.45, b + s * 70); c.put(p, c.t1, b); }
      for (const [leg] of legPairs(c)) { const p = `pose.${leg}.0`, b = c.base(p); c.put(p, c.t0, b); c.put(p, c.t0 + c.d * 0.45, b + 20); c.put(p, c.t1, b); }
    } },
    { id: 'acenar', name: '👋 Acenar', dur: 2, need: 'rArm', run: c => {
      const p = 'pose.rArm.2', b = c.base(p), n = Math.max(3, Math.round(c.d / 0.25));
      for (let i = 0; i <= n; i++) c.put(p, c.t0 + c.d * i / n, i === 0 || i === n ? b : (i % 2 ? -165 : -130));
    } },
    { id: 'atacar', name: '⚔️ Atacar', dur: 0.6, need: 'rArm', run: c => {
      const p = 'pose.rArm.0', b = c.base(p);
      c.put(p, c.t0, b); c.put(p, c.t0 + c.d * 0.4, b - 150, 'saida'); c.put(p, c.t0 + c.d * 0.62, b + 25, 'entrada'); c.put(p, c.t1, b);
      if (has(c, 'body')) { const q = 'pose.body.1', bb = c.base(q); c.put(q, c.t0, bb); c.put(q, c.t0 + c.d * 0.4, bb + 18); c.put(q, c.t0 + c.d * 0.62, bb - 18); c.put(q, c.t1, bb); }
    } },
    { id: 'dancar', name: '🕺 Dançar', dur: 3, need: 'rArm', run: c => {
      const n = Math.max(2, Math.round(c.d / 0.5));
      for (let i = 0; i <= n; i++) {
        const t = c.t0 + c.d * i / n, end = i === 0 || i === n, odd = i % 2;
        c.put('pose.rArm.2', t, end ? c.base('pose.rArm.2') : odd ? -150 : -20);
        c.put('pose.lArm.2', t, end ? c.base('pose.lArm.2') : odd ? 20 : 150);
        c.put('ry', t, c.base('ry') + (end ? 0 : odd ? 18 : -18));
        if (has(c, 'head')) c.put('pose.head.2', t, end ? c.base('pose.head.2') : odd ? 10 : -10);
        c.put('y', t, c.base('y') + (end ? 0 : odd ? 0.12 : 0));
      }
    } },
    { id: 'comemorar', name: '🎉 Comemorar', dur: 1.6, need: 'rArm', run: c => {
      const y = c.base('y'), n = 4;
      for (let i = 0; i <= n; i++) {
        const t = c.t0 + c.d * i / n, end = i === 0 || i === n;
        c.put('y', t, y + (end || i % 2 === 0 ? 0 : 0.55), i % 2 ? 'saida' : 'entrada');
        c.put('pose.rArm.2', t, end ? c.base('pose.rArm.2') : -155 + (i % 2 ? 10 : -10));
        c.put('pose.lArm.2', t, end ? c.base('pose.lArm.2') : 155 + (i % 2 ? -10 : 10));
      }
    } },
    { id: 'olhar', name: '👀 Olhar em volta', dur: 2, need: 'head', run: c => { const p = 'pose.head.1', b = c.base(p); steps(c, p, [b, b + 45, b + 45, b - 45, b - 45, b]); } },
    { id: 'apontar', name: '👉 Apontar', dur: 1.2, need: 'rArm', run: c => { const p = 'pose.rArm.0', b = c.base(p); c.put(p, c.t0, b); c.put(p, c.t0 + 0.25 * c.d, -90, 'saida'); c.put(p, c.t0 + 0.8 * c.d, -90); c.put(p, c.t1, b); } },
    { id: 'cair', name: '😵 Cair', dur: 0.9, run: c => { const b = c.base('rx'); c.put('rx', c.t0, b); c.put('rx', c.t0 + c.d * 0.8, b - 90, 'entrada'); c.put('rx', c.t0 + c.d * 0.9, b - 84, 'saida'); c.put('rx', c.t1, b - 90, 'entrada'); } },
  ];
  const OBJ3D = [
    { id: 'girar', name: '🔄 Girar', dur: 1, shift: ['ry'], run: c => { c.put('ry', c.t0, c.base('ry'), 'linear'); c.put('ry', c.t1, c.base('ry') + 360, 'suave'); } },
    { id: 'aparecer', name: '✨ Aparecer', dur: 0.6, run: c => { c.put('scale', c.t0, 0.001); c.put('scale', c.t1, c.base('scale'), 'elastico'); } },
    { id: 'sumir', name: '💨 Sumir', dur: 0.5, run: c => { c.put('scale', c.t0, c.base('scale')); c.put('scale', c.t1, 0.001, 'entrada'); } },
    { id: 'quicar', name: '⚽ Quicar', dur: 1.2, run: c => { const y = c.base('y'); steps(c, 'y', [y, y + 1, y, y + 0.45, y, y + 0.12, y], 'suave'); } },
    { id: 'flutuar', name: '🎈 Flutuar', dur: 2, run: c => { const y = c.base('y'); steps(c, 'y', [y, y + 0.25, y, y + 0.25, y]); } },
    { id: 'tremer', name: '〰️ Tremer', dur: 0.6, run: c => jitter(c, 'x', 0.07) },
    { id: 'crescer', name: '⬆️ Crescer', dur: 0.8, run: c => { c.put('scale', c.t0, c.base('scale')); c.put('scale', c.t1, c.base('scale') * 1.8, 'elastico'); } },
  ];
  const TWO_D = [
    // tamanho quase zero + transparente (senão o contorno vira um pontinho preto)
    { id: 'pop', name: '✨ Aparecer', dur: 0.5, run: c => {
      const k = sizeKey(c.L); c.put(k, c.t0, k === 'scale' ? 0.001 : 1); c.put(k, c.t1, c.base(k), 'elastico');
      c.put('opacity', c.t0, 0, 'constante'); c.put('opacity', c.t0 + c.d * 0.12, c.base('opacity'), 'linear');
    } },
    { id: 'sumir2', name: '💨 Sumir', dur: 0.4, run: c => {
      const k = sizeKey(c.L); c.put(k, c.t0, c.base(k)); c.put(k, c.t1, k === 'scale' ? 0.001 : 1, 'entrada');
      c.put('opacity', c.t0, c.base('opacity')); c.put('opacity', c.t0 + c.d * 0.88, c.base('opacity')); c.put('opacity', c.t1, 0, 'linear');
    } },
    { id: 'pulsar', name: '💓 Pulsar', dur: 1.2, run: c => { const k = sizeKey(c.L), b = c.base(k); steps(c, k, [b, b * 1.12, b, b * 1.12, b]); } },
    { id: 'tremer2', name: '〰️ Tremer', dur: 0.6, run: c => { jitter(c, 'x', c.W * 0.008); jitter(c, 'rot', 3); } },
    { id: 'esq', name: '⬅️ Entrar pela esquerda', dur: 0.6, run: c => { c.put('x', c.t0, -c.W * 0.35); c.put('x', c.t1, c.base('x'), 'saida'); } },
    { id: 'dir', name: '➡️ Entrar pela direita', dur: 0.6, run: c => { c.put('x', c.t0, c.W * 1.35); c.put('x', c.t1, c.base('x'), 'saida'); } },
    { id: 'cima', name: '⬇️ Cair de cima', dur: 0.7, run: c => { c.put('y', c.t0, -c.H * 0.3); c.put('y', c.t1, c.base('y'), 'elastico'); } },
    { id: 'giro2', name: '🔄 Girar', dur: 0.8, shift: ['rot'], run: c => { c.put('rot', c.t0, c.base('rot')); c.put('rot', c.t1, c.base('rot') + 360); } },
    { id: 'fade', name: '🌫️ Aparecer aos poucos', dur: 0.8, run: c => { c.put('opacity', c.t0, 0); c.put('opacity', c.t1, c.base('opacity')); } },
  ];
  const CAMERA = [
    { id: 'zoomin', name: '🔍 Aproximar', dur: 1.5, run: c => { c.put('dist', c.t0, c.base('dist')); c.put('dist', c.t1, c.base('dist') * 0.6); } },
    { id: 'zoomout', name: '🔭 Afastar', dur: 1.5, run: c => { c.put('dist', c.t0, c.base('dist')); c.put('dist', c.t1, c.base('dist') * 1.6); } },
    { id: 'orbita', name: '🌀 Girar em volta (¼)', dur: 3, shift: ['theta'], run: c => { c.put('theta', c.t0, c.base('theta')); c.put('theta', c.t1, c.base('theta') + Math.PI / 2); } },
    { id: 'orbita360', name: '🌐 Volta completa', dur: 6, shift: ['theta'], run: c => { c.put('theta', c.t0, c.base('theta'), 'linear'); c.put('theta', c.t1, c.base('theta') + Math.PI * 2, 'linear'); } },
    { id: 'subir', name: '🦅 Subir olhando de cima', dur: 2, run: c => { c.put('phi', c.t0, c.base('phi')); c.put('phi', c.t1, Math.min(1.3, c.base('phi') + 0.6)); } },
    { id: 'tremor', name: '💥 Tremor', dur: 0.6, run: c => { jitter(c, 'tx', 0.05 * c.base('dist') / 6); jitter(c, 'ty', 0.04 * c.base('dist') / 6, 0.07); } },
  ];
  // objeto câmera: movimentos de cinema na direção em que ela olha
  const camDir = L => { const y = (L.ry || 0) * Math.PI / 180, p = (L.rx || 0) * Math.PI / 180; return [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]; };
  const dolly = (c, dist) => {
    const d = camDir(c.L);
    ['x', 'y', 'z'].forEach((p, i) => { c.put(p, c.t0, c.base(p)); c.put(p, c.t1, c.base(p) + d[i] * dist); });
  };
  const CAMOBJ = [
    { id: 'cavancar', name: '🎬 Avançar', dur: 2, shift: ['x', 'y', 'z'], run: c => dolly(c, 3) },
    { id: 'crecuar', name: '🔙 Recuar', dur: 2, shift: ['x', 'y', 'z'], run: c => dolly(c, -3) },
    { id: 'cpanesq', name: '↩️ Virar pra esquerda', dur: 2, shift: ['ry'], run: c => { c.put('ry', c.t0, c.base('ry')); c.put('ry', c.t1, c.base('ry') + 45); } },
    { id: 'cpandir', name: '↪️ Virar pra direita', dur: 2, shift: ['ry'], run: c => { c.put('ry', c.t0, c.base('ry')); c.put('ry', c.t1, c.base('ry') - 45); } },
    { id: 'csubir', name: '🦅 Subir', dur: 2, shift: ['y'], run: c => { c.put('y', c.t0, c.base('y')); c.put('y', c.t1, c.base('y') + 2); } },
    { id: 'czoom', name: '🔍 Zoom na lente', dur: 1.5, run: c => { c.put('fov', c.t0, c.base('fov')); c.put('fov', c.t1, Math.max(10, c.base('fov') * 0.55)); } },
    { id: 'ctremor', name: '💥 Tremor', dur: 0.6, run: c => { jitter(c, 'rz', 2.5); jitter(c, 'rx', 1.5, 0.07); } },
  ];
  function actionsFor(id) {
    if (id === 'cam') return CAMERA;
    const L = target(id); if (!L) return [];
    if (L.type === 'camera') return CAMOBJ;
    if (L.type === 'player' || L.type === 'mob') return [...CHAR.filter(a => !a.need || api.posableOf(L).includes(a.need)), ...OBJ3D];
    if (api.is3D(L)) return OBJ3D;
    if (['text', 'item', 'image', 'light'].includes(L.type)) return TWO_D;
    return [];
  }
  const actDur = {};
  function actionsPanel() {
    const L = api.selLayer(), an = A();
    const box = h('div', {});
    box.append(h('h3', {}, 'Animar'),
      h('div', { class: 'muted' }, 'As ações começam onde está o cursor vermelho da linha do tempo. Depois dá pra mexer nos quadros-chave (◆) lá embaixo.'));
    const group = (title, id) => {
      const acts = actionsFor(id); if (!acts.length) return;
      const list = h('div', { class: 'act-grid' });
      for (const a of acts) {
        const key = id === 'cam' ? 'cam:' + a.id : a.id;
        const d = actDur[key] || a.dur;
        const durIn = h('input', { type: 'number', min: 0.2, max: 60, step: 0.1, value: d, title: 'Duração (segundos)' });
        durIn.addEventListener('change', () => { actDur[key] = Math.max(0.1, +durIn.value || a.dur); });
        list.append(h('div', { class: 'act' }, h('button', { onclick: () => bake(id, a, actDur[key] || a.dur) }, a.name), durIn, h('span', { class: 'muted' }, 's')));
      }
      box.append(h('h4', {}, title), list);
    };
    if (L && L.type !== 'backdrop') group('Ações de "' + L.name + '"', L.id);
    else box.append(h('div', { class: 'note' }, 'Selecione um jogador, mob, bloco, texto ou imagem no palco pra ver as ações dele.'));
    box.append(h('h4', {}, '🎥 Câmeras'),
      h('div', { class: 'muted' }, 'Igual no Mine-imator: a câmera é um objeto na cena. Olhando por ela, WASD anda, arrastar olha em volta e a roda vai pra frente. Com "● Marcar ao mexer" ligado, cada posição vira quadro-chave.'),
      h('div', { class: 'btns' }, h('button', { class: 'primary', onclick: api.addCamera }, '+ 🎥 Nova câmera'),
        ...api.cameras().map(c => h('button', { class: api.viewId() === c.id ? 'on' : '', onclick: () => { api.select(c.id); api.setView(c.id); } }, '👁 ' + c.name)),
        api.viewId() ? h('button', { onclick: () => api.setView(null) }, 'Visão livre') : null));
    group('Visão livre (sem objeto câmera)', 'cam');
    box.append(h('h4', {}, 'Como funciona'),
      h('div', { class: 'muted' }, '1. Arraste o cursor vermelho da linha do tempo até um momento.  2. Mexa em alguém (mover, girar, pose) ou use uma ação pronta.  3. Aperte ▶ pra ver. Cada ◆ é um quadro-chave: arraste pra mudar o tempo, clique pra escolher a curva, Del apaga.'),
      h('div', { class: 'muted' }, '● Marcar ao mexer: ligado, tudo que você mexe no palco já vira ◆ sozinho. Desligue pra arrumar a cena sem criar quadros.'),
      h('div', { class: 'muted' }, '👁 Visão livre se move no vídeo: ligado, a visão livre também anima (aproximar, girar em volta...). Desligado, ela fica parada onde você deixou. Os objetos 🎥 câmera animam sempre.'));
    return box;
  }

  // ---------------- linha do tempo ----------------
  const tl = document.getElementById('timeline');
  let LBL = 150; const RUL = 24, ROW = 24;
  let cv, g, rowsEl, clockEl, playBtn, durIn, fpsSel, easeSel, delBtn, easeLbl, recCb, camCb, loopCb, rows = [];
  function buildTimeline() {
    tl.innerHTML = '';
    playBtn = h('button', { class: 'primary tl-play', title: 'Tocar / pausar (Espaço)', onclick: play }, '▶');
    clockEl = h('span', { class: 'tl-clock' }, '0.00 s');
    durIn = h('input', { type: 'number', min: 0.5, max: 120, step: 0.5, value: A().dur, title: 'Duração total (segundos)' });
    durIn.addEventListener('change', () => { A().dur = clamp(+durIn.value || 5, 0.5, 120); setTime(Math.min(A().t, A().dur)); api.commit(); });
    fpsSel = h('select', { title: 'Quadros por segundo' }, [24, 30, 60].map(f => h('option', { value: f }, f + ' fps')));
    fpsSel.value = A().fps;
    fpsSel.addEventListener('change', () => { A().fps = +fpsSel.value; api.commit(); });
    recCb = h('input', { type: 'checkbox', checked: A().rec });
    recCb.addEventListener('change', () => { A().rec = recCb.checked; updateBar(); });
    camCb = h('input', { type: 'checkbox', checked: A().camRec });
    camCb.addEventListener('change', () => { A().camRec = camCb.checked; resync(); api.markDirty(); api.commit(); });
    loopCb = h('input', { type: 'checkbox', checked: A().loop });
    loopCb.addEventListener('change', () => { A().loop = loopCb.checked; });
    easeSel = h('select', { title: 'Como o movimento chega até este quadro-chave' }, Object.entries(EASE_NAMES).map(([k, v]) => h('option', { value: k }, v)));
    easeSel.addEventListener('change', () => { const k = curKey(); if (k) setEase(k.id, k.t, easeSel.value); });
    delBtn = h('button', { title: 'Apagar o quadro-chave selecionado (Del)', onclick: deleteKey }, '✕ Tirar marca');
    easeLbl = h('label', { class: 'tl-opt tl-ease' }, 'Chegar ', h('span', { class: 'lbl-sm' }, 'até '), 'aqui:', easeSel);
    tl.append(h('div', { class: 'tl-bar' },
      h('div', { class: 'tl-line' },
        h('button', { title: 'Início (Home)', onclick: () => setTime(0) }, '⏮'),
        h('button', { title: 'Quadro anterior (,)', onclick: () => setTime(A().t - 1 / A().fps) }, '◀'),
        playBtn,
        h('button', { title: 'Próximo quadro (.)', onclick: () => setTime(A().t + 1 / A().fps) }, '▶︎'),
        clockEl,
        h('label', { class: 'tl-opt', title: 'Duração total da animação' }, 'de ', durIn, ' s'), fpsSel,
        h('label', { class: 'tl-opt', title: 'Repetir ao tocar' }, loopCb, '🔁')),
      h('div', { class: 'tl-line' },
        h('button', { title: 'Marcar quadro-chave do selecionado no tempo atual (K)', onclick: () => markKey(api.selLayer() ? api.selLayer().id : 'cam') }, '◆ Marcar'),
        delBtn, easeLbl,
        h('span', { class: 'tl-opts' },
          h('label', { class: 'tl-opt rec', title: 'Ligado: quando você move, gira ou muda a pose de algo no palco, já vira um quadro-chave (◆) no tempo do cursor, sem precisar apertar Marcar.\nDesligado: dá pra arrumar a cena à vontade; só marca quando você aperta ◆ Marcar.' }, recCb, '● Marcar ao mexer'),
          h('label', { class: 'tl-opt', title: 'Ligado: a visão livre também segue os quadros-chave dela (linha 👁 Visão livre), e mexer a visão marca quadros.\nDesligado: a visão livre fica parada onde você deixar durante o vídeo todo.' }, camCb, '👁 Visão livre se move no vídeo')))));
    cv = h('canvas', { class: 'tl-canvas' });
    rowsEl = h('div', { class: 'tl-rows' }, cv);
    tl.append(rowsEl);
    g = cv.getContext('2d');
    cv.addEventListener('pointerdown', tlDown);
    cv.addEventListener('pointermove', tlMove);
    cv.addEventListener('pointerup', tlUp);
    cv.addEventListener('pointercancel', tlUp);
    cv.addEventListener('dblclick', tlDbl);
    new ResizeObserver(() => drawTimeline()).observe(rowsEl);
    updateBar(); drawTimeline();
  }
  function computeRows() {
    const tracks = A().tracks;
    rows = [{ id: 'cam', name: '👁 Visão livre' }];
    for (const L of [...S.layers].reverse()) if (L.type !== 'backdrop' || tracks[L.id]) rows.push({ id: L.id, name: api.layerName(L) });
  }
  const xOf = t => LBL + 10 + (t / A().dur) * (cv.clientWidth - LBL - 20);
  const tOf = x => clamp((x - LBL - 10) / Math.max(1, cv.clientWidth - LBL - 20) * A().dur, 0, A().dur);
  function refreshKeyCtl() {
    const k = curKey();
    delBtn.disabled = easeSel.disabled = !k;
    easeLbl.classList.toggle('off', !k);
    easeLbl.title = k ? `Quadro-chave em ${k.t.toFixed(2)} s: escolha como o movimento chega até ele` : 'Clique num ◆ da linha do tempo pra escolher como o movimento chega até ele';
    if (k) { const e = easeAt(k.id, k.t); if (easeSel.value !== e) easeSel.value = e; }
  }
  function drawTimeline() {
    if (!cv) return;
    computeRows(); refreshKeyCtl();
    LBL = rowsEl.clientWidth < 520 ? 92 : 150;
    const wpx = rowsEl.clientWidth, hpx = Math.max(rowsEl.clientHeight, RUL + rows.length * ROW + 4), dpr = window.devicePixelRatio || 1;
    cv.style.height = hpx + 'px'; cv.style.width = wpx + 'px';
    if (cv.width !== Math.round(wpx * dpr) || cv.height !== Math.round(hpx * dpr)) { cv.width = Math.round(wpx * dpr); cv.height = Math.round(hpx * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, wpx, hpx);
    const an = A(), sel = api.selLayer();
    // régua
    g.fillStyle = '#17171a'; g.fillRect(0, 0, wpx, RUL);
    g.font = '11px Inter, sans-serif'; g.textBaseline = 'middle';
    const pxPerSec = (wpx - LBL - 20) / an.dur, stepS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30].find(s => s * pxPerSec >= 48) || 60;
    for (let s = 0; s <= an.dur + 1e-6; s += stepS) {
      const x = xOf(s); g.fillStyle = '#3a3a40'; g.fillRect(Math.round(x), RUL - 7, 1, 7);
      g.fillStyle = '#9a9aa2'; g.fillText((+s.toFixed(2)) + 's', x + 3, RUL / 2 - 1);
    }
    // linhas
    rows.forEach((r, i) => {
      const y = RUL + i * ROW;
      const on = (sel && sel.id === r.id) || (!sel && r.id === 'cam' && an.camRec);
      g.fillStyle = on ? '#2a1418' : i % 2 ? '#141416' : '#18181b'; g.fillRect(0, y, wpx, ROW);
      g.fillStyle = on ? '#ff6a73' : r.id === 'cam' && !an.camRec ? '#6b6b73' : '#cfcfd4';
      g.save(); g.beginPath(); g.rect(0, y, LBL - 6, ROW); g.clip(); g.fillText(r.name, 10, y + ROW / 2); g.restore();
      for (const t of keyTimes(r.id)) {
        const x = xOf(t), cy = y + ROW / 2, isSel = selKey && selKey.id === r.id && Math.abs(selKey.t - t) < 1e-3;
        g.fillStyle = isSel ? '#ffe14d' : r.id === 'cam' && !an.camRec ? '#55555c' : '#ff3b47';
        g.beginPath(); g.moveTo(x, cy - 6); g.lineTo(x + 6, cy); g.lineTo(x, cy + 6); g.lineTo(x - 6, cy); g.closePath(); g.fill();
        g.strokeStyle = '#0e0e10'; g.lineWidth = 1; g.stroke();
      }
    });
    g.fillStyle = '#2a2a30'; g.fillRect(LBL, 0, 1, hpx);
    // cursor do tempo
    const px = xOf(an.t);
    g.fillStyle = '#ff3b47'; g.fillRect(Math.round(px) - 1, 0, 2, hpx);
    g.beginPath(); g.moveTo(px - 6, 0); g.lineTo(px + 6, 0); g.lineTo(px, 9); g.closePath(); g.fill();
  }
  let tlDrag = null;
  function hitKey(x, y) {
    const i = Math.floor((y - RUL) / ROW); if (i < 0 || i >= rows.length) return null;
    const r = rows[i];
    for (const t of keyTimes(r.id)) if (Math.abs(xOf(t) - x) <= 7) return { id: r.id, t };
    return null;
  }
  function tlDown(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (playing) pause();
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
    if (x < LBL && y >= RUL) {
      const i = Math.floor((y - RUL) / ROW); const row = rows[i];
      if (row) { if (row.id === 'cam') api.select(null); else api.select(row.id); }
      return;
    }
    const k = y >= RUL && hitKey(x, y);
    if (k) { selKey = k; tlDrag = { mode: 'key', id: k.id, t: k.t, moved: false }; setTime(k.t); updateBar(); return; }
    selKey = null; updateBar();
    tlDrag = { mode: 'scrub' }; setTime(tOf(x));
  }
  function tlMove(e) {
    if (!tlDrag) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left;
    if (tlDrag.mode === 'scrub') setTime(tOf(x));
    else {
      const nt = snap(tOf(x));
      if (Math.abs(nt - tlDrag.t) > 1e-6) { moveKey(tlDrag.id, tlDrag.t, nt); tlDrag.t = nt; tlDrag.moved = true; selKey = { id: tlDrag.id, t: nt }; setTime(nt); }
    }
  }
  function tlUp() { if (tlDrag && tlDrag.moved) { resync(); api.markDirty(); api.commit(); } tlDrag = null; }
  function tlDbl(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const i = Math.floor((y - RUL) / ROW); if (x < LBL || !rows[i]) return;
    setTime(tOf(x)); markKey(rows[i].id);
  }
  function updateClock() { if (clockEl) clockEl.textContent = A().t.toFixed(2) + ' s'; }
  function updateBar() {
    if (!playBtn) return;
    playBtn.textContent = playing ? '⏸' : '▶';
    durIn.value = A().dur; fpsSel.value = A().fps;
    recCb.checked = A().rec; camCb.checked = A().camRec; loopCb.checked = A().loop;
    updateClock(); drawTimeline();
  }
  function handleKey(e, k) {
    if (k === ' ') { e.preventDefault(); play(); return true; }
    if (k === 'home') { setTime(0); return true; }
    if (k === 'end') { setTime(A().dur); return true; }
    if (k === ',') { setTime(A().t - 1 / A().fps); return true; }
    if (k === '.') { setTime(A().t + 1 / A().fps); return true; }
    if (k === 'k') { const L = api.selLayer(); markKey(L ? L.id : 'cam'); return true; }
    if ((k === 'delete' || k === 'backspace') && selKey) { e.preventDefault(); deleteKey(); return true; }
    return false;
  }

  // ---------------- exportação ----------------
  let cancelExp = false;
  function openExport() {
    if (playing) pause();
    const an = A(), W = api.W(), H = api.H();
    const fmt = h('select', {}, h('option', { value: 'mp4' }, 'MP4 (celular, CapCut, YouTube)'), h('option', { value: 'webm' }, 'WebM'), h('option', { value: 'gif' }, 'GIF (figurinha, Discord)'));
    const q = h('select', {}, h('option', { value: '1' }, `Cheia (${W}×${H})`), h('option', { value: '0.5' }, `Metade (${Math.round(W / 2)}×${Math.round(H / 2)})`));
    const gw = h('select', {}, [320, 480, 640].map(v => h('option', { value: v }, v + ' px de largura')));
    gw.value = 480;
    const gf = h('select', {}, [10, 15, 20].map(v => h('option', { value: v }, v + ' quadros/s')));
    gf.value = 15;
    // por qual câmera filmar: a que está no palco, senão a primeira câmera da cena
    const cams = api.cameras();
    const camSel = h('select', {}, h('option', { value: '' }, '👁 Visão livre'), cams.map(c => h('option', { value: c.id }, '🎥 ' + c.name)));
    camSel.value = api.viewId() || (cams[0] ? cams[0].id : '');
    const camRow = h('div', { class: 'row' }, h('label', {}, 'Filmar por'), camSel);
    camRow.hidden = !cams.length;
    const vRow = h('div', { class: 'row' }, h('label', {}, 'Tamanho'), q);
    const gRows = [h('div', { class: 'row' }, h('label', {}, 'Tamanho'), gw), h('div', { class: 'row' }, h('label', {}, 'Fluidez'), gf)];
    const sync = () => { const isG = fmt.value === 'gif'; vRow.hidden = isG; gRows.forEach(r => { r.hidden = !isG; }); };
    fmt.addEventListener('change', sync);
    const bar = h('div', { class: 'progress' }, h('i', {}));
    const msg = h('div', { class: 'muted' }, `${an.dur.toFixed(1)} s · ${an.fps} quadros/s`);
    const go = h('button', { class: 'primary' }, 'Exportar');
    const cancel = h('button', {}, 'Fechar');
    const dlg = h('div', { class: 'modal' }, h('div', { class: 'modal-box' }, h('h3', {}, '🎬 Exportar animação'),
      h('div', { class: 'row' }, h('label', {}, 'Formato'), fmt), camRow, vRow, ...gRows, msg, bar, h('div', { class: 'btns end' }, cancel, go)));
    sync();
    document.body.append(dlg);
    let running = false;
    cancel.onclick = () => { if (running) { cancelExp = true; return; } dlg.remove(); };
    go.onclick = async () => {
      running = true; cancelExp = false; go.disabled = true; fmt.disabled = true; cancel.textContent = 'Cancelar';
      const set = f => { bar.firstChild.style.width = Math.round(f * 100) + '%'; };
      try {
        const blob = await exportAnim(fmt.value, { scale: +q.value, gifW: +gw.value, gifFps: +gf.value, cam: camSel.value }, f => { set(f); msg.textContent = `Gerando… ${Math.round(f * 100)}%`; });
        if (blob) {
          api.download(blob, `animacao-${api.stamp()}.${fmt.value}`);
          msg.textContent = `Pronto! ${(blob.size / 1048576).toFixed(2)} MB`; set(1);
        } else msg.textContent = 'Cancelado.';
      } catch (err) { msg.textContent = err.message || String(err); }
      running = false; go.disabled = false; fmt.disabled = false; cancel.textContent = 'Fechar';
    };
  }
  async function exportAnim(kind, o, onProgress) {
    const an = A(), keepT = an.t;
    busy = true;
    try {
      if (kind === 'gif') {
        const fps = o.gifFps, count = Math.max(1, Math.round(an.dur * fps)), rs = Math.min(1, o.gifW / api.W());
        const size = api.frameSize(rs);
        return await ENC.gif({ width: size[0], height: size[1], fps, count, frame: async i => api.renderAt(i / fps, rs, o.cam), onProgress, cancelled: () => cancelExp });
      }
      const fps = an.fps, count = Math.max(1, Math.round(an.dur * fps)), rs = o.scale, size = api.frameSize(rs);
      return await ENC.video(kind, { width: size[0], height: size[1], fps, count, frame: async i => api.renderAt(i / fps, rs, o.cam), onProgress, cancelled: () => cancelExp });
    } finally {
      api.endRender(); busy = false; setTime(keepT);
    }
  }

  return {
    defaults, evaluate, autoKey, resync, setTime, handleKey, actionsPanel, buildTimeline, drawTimeline,
    isPlaying: () => playing, isBusy: () => busy, copyTracks: (from, to) => { const tr = A().tracks[from]; if (tr) A().tracks[to] = JSON.parse(JSON.stringify(tr)); },
    dropTracks: id => { delete A().tracks[id]; }, clearTracks, markKey, exportAnim, runAction, key, openExport, play,
  };
};
