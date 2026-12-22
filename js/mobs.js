// Modelos dos mobs no formato de modelo do Minecraft (versão 1.20):
// cada parte tem pivô [x, y, z] em pixels (y para baixo, 24 = chão), giro fixo [x, y, z] em radianos
// e caixas [u, v, x, y, z, largura, altura, profundidade, inflar, espelhar, textura].
// Partes em `posable` (sem giro fixo) podem ser giradas no "Editar pose".
const MOBS = (() => {
  const PI = Math.PI;
  const box = (u, v, x, y, z, w, h, d, inflate = 0, mirror = false, tex = 0) => [u, v, x, y, z, w, h, d, inflate, mirror, tex];
  const HUMAN = ['head', 'body', 'rArm', 'lArm', 'rLeg', 'lLeg'];

  // corpo de jogador 64x64 (zumbi, afogado, husk): mesma disposição da skin
  function human64(hat = true) {
    return {
      head: { pivot: [0, 0, 0], boxes: [box(0, 0, -4, -8, -4, 8, 8, 8), ...(hat ? [box(32, 0, -4, -8, -4, 8, 8, 8, 0.5)] : [])] },
      body: { pivot: [0, 0, 0], boxes: [box(16, 16, -4, 0, -2, 8, 12, 4), box(16, 32, -4, 0, -2, 8, 12, 4, 0.25)] },
      rArm: { pivot: [-5, 2, 0], boxes: [box(40, 16, -3, -2, -2, 4, 12, 4), box(40, 32, -3, -2, -2, 4, 12, 4, 0.25)] },
      lArm: { pivot: [5, 2, 0], boxes: [box(32, 48, -1, -2, -2, 4, 12, 4), box(48, 48, -1, -2, -2, 4, 12, 4, 0.25)] },
      rLeg: { pivot: [-1.9, 12, 0], boxes: [box(0, 16, -2, 0, -2, 4, 12, 4), box(0, 32, -2, 0, -2, 4, 12, 4, 0.25)] },
      lLeg: { pivot: [1.9, 12, 0], boxes: [box(16, 48, -2, 0, -2, 4, 12, 4), box(0, 48, -2, 0, -2, 4, 12, 4, 0.25)] },
    };
  }
  function skeleton() {
    return {
      head: { pivot: [0, 0, 0], boxes: [box(0, 0, -4, -8, -4, 8, 8, 8), box(32, 0, -4, -8, -4, 8, 8, 8, 0.5)] },
      body: { pivot: [0, 0, 0], boxes: [box(16, 16, -4, 0, -2, 8, 12, 4)] },
      rArm: { pivot: [-5, 2, 0], boxes: [box(40, 16, -1, -2, -1, 2, 12, 2)] },
      lArm: { pivot: [5, 2, 0], boxes: [box(40, 16, -1, -2, -1, 2, 12, 2, 0, true)] },
      rLeg: { pivot: [-2, 12, 0], boxes: [box(0, 16, -1, 0, -1, 2, 12, 2)] },
      lLeg: { pivot: [2, 12, 0], boxes: [box(0, 16, -1, 0, -1, 2, 12, 2, 0, true)] },
    };
  }
  const legs4 = (u, v, w, h, d, x, y, zb, zf, mirrorLeft = false) => ({
    rhLeg: { pivot: [-x, y, zb], boxes: [box(u, v, -w / 2, 0, -d / 2, w, h, d)] },
    lhLeg: { pivot: [x, y, zb], boxes: [box(u, v, -w / 2, 0, -d / 2, w, h, d, 0, mirrorLeft)] },
    rfLeg: { pivot: [-x, y, zf], boxes: [box(u, v, -w / 2, 0, -d / 2, w, h, d)] },
    lfLeg: { pivot: [x, y, zf], boxes: [box(u, v, -w / 2, 0, -d / 2, w, h, d, 0, mirrorLeft)] },
  });
  const QUAD = ['head', 'rfLeg', 'lfLeg', 'rhLeg', 'lhLeg'];

  function spider() {
    const f = PI / 4, f1 = PI / 8;
    const leg = (side, z, zr, yr) => ({ pivot: [side * 4, 15, z], rot: [0, yr, zr],
      boxes: [side < 0 ? box(18, 0, -15, -1, -1, 16, 2, 2) : box(18, 0, -1, -1, -1, 16, 2, 2)] });
    return {
      head: { pivot: [0, 15, -3], boxes: [box(32, 4, -4, -4, -8, 8, 8, 8)] },
      neck: { pivot: [0, 15, 0], boxes: [box(0, 0, -3, -3, -3, 6, 6, 6)] },
      abdomen: { pivot: [0, 15, 9], boxes: [box(0, 12, -5, -4, -6, 10, 8, 12)] },
      leg1: leg(-1, 2, -f, f1 * 2), leg2: leg(1, 2, f, -f1 * 2),
      leg3: leg(-1, 1, -f * 0.74, f1), leg4: leg(1, 1, f * 0.74, -f1),
      leg5: leg(-1, 0, -f * 0.74, -f1), leg6: leg(1, 0, f * 0.74, f1),
      leg7: leg(-1, -1, -f, -f1 * 2), leg8: leg(1, -1, f, f1 * 2),
    };
  }
  function blaze() {
    const parts = { head: { pivot: [0, 4, 0], boxes: [box(0, 0, -4, -4, -4, 8, 8, 8)] }, rods: { pivot: [0, 0, 0], boxes: [] } };
    const rings = [[9, 8, PI / 4], [7, 12, 0], [5, 15, PI / 4]];
    for (const [r, y, a0] of rings) for (let i = 0; i < 4; i++) {
      const a = a0 + i * PI / 2;
      parts.rods.boxes.push(box(0, 16, Math.cos(a) * r - 1, y, Math.sin(a) * r - 1, 2, 8, 2));
    }
    return parts;
  }
  function piglin() {
    const p = human64(false);
    p.head = { pivot: [0, 0, 0], boxes: [box(0, 0, -5, -8, -4, 10, 8, 8), box(31, 1, -2, -4, -5, 4, 4, 1), box(2, 4, 2, -2, -5, 1, 2, 1), box(2, 0, -3, -2, -5, 1, 2, 1)],
      children: {
        lEar: { pivot: [4.5, -6, 0], rot: [0, 0, -PI / 6], boxes: [box(51, 6, 0, 0, -2, 1, 5, 4)] },
        rEar: { pivot: [-4.5, -6, 0], rot: [0, 0, PI / 6], boxes: [box(39, 6, -1, 0, -2, 1, 5, 4)] },
      } };
    return p;
  }

  // cavalo (textura 64x64): pescoço+cabeça numa parte só, inclinada 30° pra frente por padrão (pose editável)
  function horse() {
    const legH = (x, z, mirror) => ({ pivot: [x, 14, z], boxes: [box(48, 21, mirror ? -3 : -1, -1.01, z < 0 ? -1.9 : -1, 4, 11, 4, 0, mirror)] });
    return {
      head: { pivot: [0, 4, -12], boxes: [
        box(0, 13, -3, -11, -2, 6, 5, 7),            // cabeça
        box(0, 35, -2.05, -6, -2, 4, 12, 7),          // pescoço
        box(56, 36, -1, -11, 5.01, 2, 16, 2),         // crina
        box(0, 25, -2, -11, -7, 4, 5, 5),             // focinho
        box(19, 16, 0.55, -13, 4, 2, 3, 1), box(19, 16, -2.55, -13, 4, 2, 3, 1)] }, // orelhas
      body: { pivot: [0, 11, 5], boxes: [box(0, 32, -5, -8, -17, 10, 10, 22, 0.05)] },
      tail: { pivot: [0, 6, 7], rot: [PI / 6, 0, 0], boxes: [box(42, 36, -1.5, 0, 0, 3, 14, 4)] },
      lhLeg: legH(4, 7, true), rhLeg: legH(-4, 7, false), lfLeg: legH(4, -12, true), rfLeg: legH(-4, -12, false),
    };
  }
  const HORSE = (id, name, fb) => ({ name, tex: ['mob/' + id], size: [64, 64], parts: horse(), posable: QUAD, pose: { head: [30, 0, 0] }, scale: 1.1, iconSide: true, fb });

  const D = {
    zombie: { name: 'Zumbi', tex: ['mob/zombie'], size: [64, 64], parts: human64(), posable: HUMAN, held: true, pose: { rArm: [-90, 0, 0], lArm: [-90, 0, 0] }, fb: ['#4a7a3a', '#2a2a2a'] },
    husk: { name: 'Husk (zumbi do deserto)', tex: ['mob/husk'], size: [64, 64], parts: human64(), posable: HUMAN, held: true, pose: { rArm: [-90, 0, 0], lArm: [-90, 0, 0] }, fb: ['#9a8a5a', '#3a2a1a'] },
    drowned: { name: 'Afogado', tex: ['mob/drowned'], size: [64, 64], parts: human64(), posable: HUMAN, held: true, pose: { rArm: [-90, 0, 0], lArm: [-90, 0, 0] }, fb: ['#3a8a8a', '#8ae0ff'] },
    skeleton: { name: 'Esqueleto', tex: ['mob/skeleton'], size: [64, 32], parts: skeleton(), posable: HUMAN, held: true, fb: ['#c8c8c0', '#202020'] },
    stray: { name: 'Errante', tex: ['mob/stray'], size: [64, 32], parts: skeleton(), posable: HUMAN, held: true, fb: ['#a8b8b8', '#202020'] },
    wither_skeleton: { name: 'Esqueleto Wither', tex: ['mob/wither_skeleton'], size: [64, 32], parts: skeleton(), posable: HUMAN, held: true, scale: 1.2, fb: ['#2a2a2a', '#555555'] },
    creeper: { name: 'Creeper', tex: ['mob/creeper'], size: [64, 32], posable: QUAD, fb: ['#4cae3a', '#101010'],
      parts: { head: { pivot: [0, 6, 0], boxes: [box(0, 0, -4, -8, -4, 8, 8, 8)] }, body: { pivot: [0, 6, 0], boxes: [box(16, 16, -4, 0, -2, 8, 12, 4)] }, ...legs4(0, 16, 4, 6, 4, 2, 18, 4, -4) } },
    enderman: { name: 'Enderman', tex: ['mob/enderman'], size: [64, 32], posable: HUMAN, fb: ['#141414', '#d070ff'],
      parts: {
        head: { pivot: [0, -14, 0], boxes: [box(0, 0, -4, -8, -4, 8, 8, 8)] },
        body: { pivot: [0, -14, 0], boxes: [box(32, 16, -4, 0, -2, 8, 12, 4)] },
        rArm: { pivot: [-5, -12, 0], boxes: [box(56, 0, -1, -2, -1, 2, 30, 2)] },
        lArm: { pivot: [5, -12, 0], boxes: [box(56, 0, -1, -2, -1, 2, 30, 2, 0, true)] },
        rLeg: { pivot: [-2, -6, 0], boxes: [box(56, 0, -1, 0, -1, 2, 30, 2)] },
        lLeg: { pivot: [2, -6, 0], boxes: [box(56, 0, -1, 0, -1, 2, 30, 2, 0, true)] },
      } },
    spider: { name: 'Aranha', tex: ['mob/spider'], size: [64, 32], parts: spider(), posable: ['head'], fb: ['#3a3028', '#ff2020'], icon: 'head' },
    cave_spider: { name: 'Aranha das cavernas', tex: ['mob/cave_spider'], size: [64, 32], parts: spider(), posable: ['head'], scale: 0.7, fb: ['#1a4a5a', '#ff2020'] },
    pig: { name: 'Porco', tex: ['mob/pig'], size: [64, 32], posable: QUAD, fb: ['#f0a0a0', '#202020'],
      parts: { head: { pivot: [0, 12, -6], boxes: [box(0, 0, -4, -4, -8, 8, 8, 8), box(16, 16, -2, 0, -9, 4, 3, 1)] },
        body: { pivot: [0, 11, 2], rot: [PI / 2, 0, 0], boxes: [box(28, 8, -5, -10, -7, 10, 16, 8)] }, ...legs4(0, 16, 4, 6, 4, 3, 18, 7, -5) } },
    cow: { name: 'Vaca', tex: ['mob/cow'], size: [64, 32], posable: QUAD, fb: ['#4a3426', '#f0f0f0'],
      parts: { head: { pivot: [0, 4, -8], boxes: [box(0, 0, -4, -4, -6, 8, 8, 6), box(22, 0, -5, -5, -4, 1, 3, 1), box(22, 0, 4, -5, -4, 1, 3, 1)] },
        body: { pivot: [0, 5, 2], rot: [PI / 2, 0, 0], boxes: [box(18, 4, -6, -10, -7, 12, 18, 10), box(52, 0, -2, 2, -8, 4, 6, 1)] }, ...legs4(0, 16, 4, 12, 4, 4, 12, 7, -6) } },
    sheep: { name: 'Ovelha', tex: ['mob/sheep', 'mob/sheep_wool'], size: [64, 32], posable: QUAD, fb: ['#e8e8e8', '#202020'],
      parts: {
        head: { pivot: [0, 6, -8], boxes: [box(0, 0, -3, -4, -6, 6, 6, 8), box(0, 0, -3, -4, -4, 6, 6, 6, 0.6, false, 1)] },
        body: { pivot: [0, 5, 2], rot: [PI / 2, 0, 0], boxes: [box(28, 8, -4, -10, -7, 8, 16, 6), box(28, 8, -4, -10, -7, 8, 16, 6, 1.75, false, 1)] },
        ...(() => { const l = legs4(0, 16, 4, 12, 4, 3, 12, 7, -5); for (const k in l) l[k].boxes.push(box(0, 16, -2, 0, -2, 4, 6, 4, 0.5, false, 1)); return l; })(),
      } },
    chicken: { name: 'Galinha', tex: ['mob/chicken'], size: [64, 32], posable: ['head', 'rWing', 'lWing', 'rLeg', 'lLeg'], fb: ['#f4f4f4', '#202020'],
      parts: {
        head: { pivot: [0, 15, -4], boxes: [box(0, 0, -2, -6, -2, 4, 6, 3), box(14, 0, -2, -4, -4, 4, 2, 2), box(14, 4, -1, -2, -3, 2, 2, 2)] },
        body: { pivot: [0, 16, 0], rot: [PI / 2, 0, 0], boxes: [box(0, 9, -3, -4, -3, 6, 8, 6)] },
        rLeg: { pivot: [-2, 19, 1], boxes: [box(26, 0, -1, 0, -3, 3, 5, 3)] },
        lLeg: { pivot: [1, 19, 1], boxes: [box(26, 0, -1, 0, -3, 3, 5, 3)] },
        rWing: { pivot: [-4, 13, 0], boxes: [box(24, 13, 0, 0, -3, 1, 4, 6)] },
        lWing: { pivot: [4, 13, 0], boxes: [box(24, 13, -1, 0, -3, 1, 4, 6)] },
      } },
    wolf: { name: 'Lobo', tex: ['mob/wolf'], size: [64, 32], posable: QUAD, fb: ['#d8d0c8', '#202020'],
      parts: {
        head: { pivot: [-1, 13.5, -7], boxes: [box(0, 0, -2, -3, -2, 6, 6, 4), box(16, 14, -2, -5, 0, 2, 2, 1), box(16, 14, 2, -5, 0, 2, 2, 1), box(0, 10, -0.5, 0, -5, 3, 3, 4)] },
        body: { pivot: [0, 14, 2], rot: [PI / 2, 0, 0], boxes: [box(18, 14, -3, -2, -3, 6, 9, 6)] },
        mane: { pivot: [-1, 14, -3], rot: [PI / 2, 0, 0], boxes: [box(21, 0, -3, -3, -3, 8, 6, 7)] },
        rhLeg: { pivot: [-2.5, 16, 7], boxes: [box(0, 18, 0, 0, -1, 2, 8, 2)] }, lhLeg: { pivot: [0.5, 16, 7], boxes: [box(0, 18, 0, 0, -1, 2, 8, 2)] },
        rfLeg: { pivot: [-2.5, 16, -4], boxes: [box(0, 18, 0, 0, -1, 2, 8, 2)] }, lfLeg: { pivot: [0.5, 16, -4], boxes: [box(0, 18, 0, 0, -1, 2, 8, 2)] },
        tail: { pivot: [-1, 12, 8], rot: [0.9, 0, 0], boxes: [box(9, 18, 0, 0, -1, 2, 8, 2)] },
      } },
    horse: HORSE('horse', 'Cavalo', ['#7a4e2c', '#1a1008']),
    horse_white: HORSE('horse_white', 'Cavalo branco', ['#e8e4dc', '#202020']),
    horse_black: HORSE('horse_black', 'Cavalo preto', ['#26201c', '#6a6a6a']),
    villager: { name: 'Aldeão', tex: ['mob/villager'], size: [64, 64], posable: ['head', 'rLeg', 'lLeg'], fb: ['#b08060', '#3a7a3a'],
      parts: {
        head: { pivot: [0, 0, 0], boxes: [box(0, 0, -4, -10, -4, 8, 10, 8), box(32, 0, -4, -10, -4, 8, 10, 8, 0.5), box(24, 0, -1, -3, -6, 2, 4, 2)] },
        body: { pivot: [0, 0, 0], boxes: [box(16, 20, -4, 0, -3, 8, 12, 6), box(0, 38, -4, 0, -3, 8, 18, 6, 0.5)] },
        arms: { pivot: [0, 3, -1], rot: [-0.75, 0, 0], boxes: [box(44, 22, -8, -2, -2, 4, 8, 4), box(44, 22, 4, -2, -2, 4, 8, 4, 0, true), box(40, 38, -4, 2, -2, 8, 4, 4)] },
        rLeg: { pivot: [-2, 12, 0], boxes: [box(0, 22, -2, 0, -2, 4, 12, 4)] },
        lLeg: { pivot: [2, 12, 0], boxes: [box(0, 22, -2, 0, -2, 4, 12, 4, 0, true)] },
      } },
    iron_golem: { name: 'Golem de ferro', tex: ['mob/iron_golem'], size: [128, 128], posable: ['head', 'rArm', 'lArm', 'rLeg', 'lLeg'], fb: ['#d8d0c8', '#8a2a1a'],
      parts: {
        head: { pivot: [0, -7, -2], boxes: [box(0, 0, -4, -12, -5.5, 8, 10, 8), box(24, 0, -1, -5, -7.5, 2, 4, 2)] },
        body: { pivot: [0, -7, 0], boxes: [box(0, 40, -9, -2, -6, 18, 12, 11), box(0, 70, -4.5, 10, -3, 9, 5, 6, 0.5)] },
        rArm: { pivot: [-11, -7, 0], boxes: [box(60, 21, -2, -2.5, -3, 4, 30, 6)] },
        lArm: { pivot: [11, -7, 0], boxes: [box(60, 58, -2, -2.5, -3, 4, 30, 6)] },
        rLeg: { pivot: [-4, 11, 0], boxes: [box(37, 0, -3.5, -3, -3, 6, 16, 5)] },
        lLeg: { pivot: [5, 11, 0], boxes: [box(60, 0, -3.5, -3, -3, 6, 16, 5, 0, true)] },
      } },
    slime: { name: 'Slime', tex: ['mob/slime'], size: [64, 32], posable: [], scale: 2, fb: ['#6ac44a', '#1a4a10'], icon: 'body',
      parts: { body: { pivot: [0, 0, 0], boxes: [box(0, 16, -3, 17, -3, 6, 6, 6), box(32, 0, -3.25, 18, -3.5, 2, 2, 2), box(32, 4, 1.25, 18, -3.5, 2, 2, 2), box(32, 8, 0, 21, -3.5, 1, 1, 1)] },
        shell: { pivot: [0, 0, 0], translucent: true, boxes: [box(0, 0, -4, 16, -4, 8, 8, 8)] } } },
    blaze: { name: 'Blaze', tex: ['mob/blaze'], size: [64, 32], parts: blaze(), posable: ['head'], fb: ['#e8b020', '#3a2000'] },
    piglin: { name: 'Piglin', tex: ['mob/piglin'], size: [64, 64], parts: piglin(), posable: HUMAN, held: true, fb: ['#e0a080', '#3a2a1a'] },
    zombified_piglin: { name: 'Piglin zumbi', tex: ['mob/zombified_piglin'], size: [64, 64], parts: piglin(), posable: HUMAN, held: true, fb: ['#d08a80', '#4a7a3a'] },
  };
  for (const [id, m] of Object.entries(D)) m.id = id;

  // textura reserva (sem as texturas do jogo): cor do mob com ruído e um par de olhos na cara
  const fbCache = {};
  function fallbackTex(m) {
    if (fbCache[m.id]) return fbCache[m.id];
    const [tw, th] = m.size, c = PX.canvas(tw, th), g = c.getContext('2d');
    PX.noise(g, 0, 0, tw, th, m.fb[0], 0.18, PX.rng(m.id.length * 31));
    const f = faceRect(m);
    if (f) {
      const ew = Math.max(1, Math.round(f.w / 4)), ey = f.y + Math.round(f.h / 2);
      g.fillStyle = m.fb[1];
      g.fillRect(f.x + Math.round(f.w / 8), ey, ew, 1); g.fillRect(f.x + f.w - Math.round(f.w / 8) - ew, ey, ew, 1);
    }
    return (fbCache[m.id] = c);
  }
  // retângulo da cara (frente da 1ª caixa da cabeça) na textura
  function faceRect(m) {
    const part = m.parts[m.icon || 'head'] || Object.values(m.parts)[0];
    const b = part && part.boxes[0]; if (!b) return null;
    const [u, v, , , , w, h, d] = b;
    if (m.iconSide) return { x: u, y: v + d, w: d, h }; // lado da cabeça (cavalo: o olho fica do lado)
    return { x: u + d, y: v + d, w, h };
  }
  function textures(m) {
    return m.tex.map((k, i) => PX.TEX['mc:' + k] || (i === 0 ? fallbackTex(m) : null));
  }
  const iconCache = {};
  function icon(id) {
    const m = D[id]; if (!m) return '';
    const key = id + (PX.usingMC() ? ':mc' : '');
    if (iconCache[key]) return iconCache[key];
    const t = textures(m)[0], f = faceRect(m), s = 32, c = PX.canvas(s, s), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const k = s / Math.max(f.w, f.h);
    g.drawImage(t, f.x, f.y, f.w, f.h, (s - f.w * k) / 2, (s - f.h * k) / 2, f.w * k, f.h * k);
    return (iconCache[key] = c.toDataURL());
  }
  return { D, textures, icon, fallbackTex };
})();
