// Arte em pixel gerada por código: texturas de blocos, itens e a skin padrão.
// Tudo é desenhado aqui (nenhuma textura externa é usada).
const PX = (() => {
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  function hex(c) {
    c = c.replace('#', '');
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }
  function shade(rgb, f) { return `rgb(${clamp(rgb[0] * f)},${clamp(rgb[1] * f)},${clamp(rgb[2] * f)})`; }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function px(g, x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  function noise(g, x0, y0, w, h, base, amt, r) {
    const b = hex(base);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(g, x0 + x, y0 + y, shade(b, 1 + (r() - 0.5) * amt));
  }

  // ---------- Texturas de blocos (16x16) ----------
  const TEX = {};
  function tex(id, seed, draw) {
    const c = canvas(16, 16), g = c.getContext('2d');
    draw(g, rng(seed));
    TEX[id] = c;
  }
  function border(g, light, dark) {
    for (let i = 0; i < 16; i++) { px(g, i, 0, light); px(g, 0, i, light); px(g, i, 15, dark); px(g, 15, i, dark); }
  }
  function metal(id, seed, base, light, dark) {
    tex(id, seed, (g, r) => {
      noise(g, 0, 0, 16, 16, base, 0.12, r);
      border(g, light, dark);
      for (let i = 2; i < 14; i += 4) { px(g, i, 2, light); px(g, i + 1, 2, light); px(g, 13, i + 1, dark); }
      for (let i = 3; i < 7; i++) px(g, i, 10 - i, light);
    });
  }
  function ore(id, seed, color, dark) {
    tex(id, seed, (g, r) => {
      g.drawImage(TEX.stone, 0, 0);
      const spots = [[3, 3], [10, 2], [6, 8], [12, 10], [2, 12], [8, 13]];
      for (const [x, y] of spots) {
        px(g, x, y, color); px(g, x + 1, y, color); px(g, x, y + 1, dark); px(g, x + 1, y + 1, color);
        if (r() > 0.4) px(g, x + 2, y + 1, dark);
      }
    });
  }

  tex('dirt', 11, (g, r) => { noise(g, 0, 0, 16, 16, '#86603f', 0.4, r); for (let i = 0; i < 10; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, '#5e4229'); });
  tex('grass_top', 12, (g, r) => { noise(g, 0, 0, 16, 16, '#6cae4a', 0.35, r); for (let i = 0; i < 14; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, '#4f8a35'); });
  tex('grass_side', 13, (g, r) => {
    g.drawImage(TEX.dirt, 0, 0);
    const b = hex('#6cae4a');
    for (let x = 0; x < 16; x++) {
      const h = 3 + (r() < 0.45 ? 1 : 0) + (r() < 0.15 ? 1 : 0);
      for (let y = 0; y < h; y++) px(g, x, y, shade(b, 0.9 + r() * 0.25));
    }
  });
  tex('stone', 14, (g, r) => {
    noise(g, 0, 0, 16, 16, '#8b8b8b', 0.22, r);
    for (let i = 0; i < 6; i++) { const x = (r() * 13) | 0, y = (r() * 16) | 0; px(g, x, y, '#6c6c6c'); px(g, x + 1, y, '#6c6c6c'); px(g, x + 2, y, '#747474'); }
  });
  tex('cobble', 15, (g, r) => {
    g.fillStyle = '#4d4d4d'; g.fillRect(0, 0, 16, 16);
    const rows = [[0, 5], [5, 5], [10, 6]];
    rows.forEach(([y0, h], ri) => {
      let x = ri % 2 ? -2 : 0;
      while (x < 16) {
        const w = 4 + ((r() * 3) | 0);
        const base = hex(r() > 0.5 ? '#8f8f8f' : '#7b7b7b');
        for (let yy = 0; yy < h - 1; yy++) for (let xx = 0; xx < w - 1; xx++) {
          const X = x + xx, Y = y0 + yy;
          if (X >= 0 && X < 16) px(g, X, Y, shade(base, (yy === 0 || xx === 0 ? 1.15 : 1) * (0.92 + r() * 0.16)));
        }
        x += w;
      }
    });
  });
  tex('planks', 16, (g, r) => {
    for (let row = 0; row < 4; row++) {
      noise(g, 0, row * 4, 16, 3, '#a6854f', 0.18, r);
      g.fillStyle = '#6e5531'; g.fillRect(0, row * 4 + 3, 16, 1);
      const seam = row % 2 ? 4 : 11;
      g.fillStyle = '#7c5f37'; g.fillRect(seam, row * 4, 1, 3);
    }
  });
  tex('log_side', 17, (g, r) => {
    const b = hex('#6a5132');
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) px(g, x, y, shade(b, (x % 4 === 1 ? 0.72 : 1) * (0.9 + r() * 0.2)));
  });
  tex('log_top', 18, (g, r) => {
    g.drawImage(TEX.log_side, 0, 0);
    for (let x = 1; x < 15; x++) for (let y = 1; y < 15; y++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      px(g, x, y, Math.round(d) % 2 ? '#b69564' : '#9c7c4c');
    }
  });
  tex('leaves', 19, (g, r) => { noise(g, 0, 0, 16, 16, '#4b8a2c', 0.55, r); for (let i = 0; i < 18; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, '#2f5e1a'); });
  tex('sand', 20, (g, r) => noise(g, 0, 0, 16, 16, '#dccf9c', 0.14, r));
  tex('snow', 21, (g, r) => noise(g, 0, 0, 16, 16, '#eef4f8', 0.07, r));
  tex('bedrock', 22, (g, r) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) px(g, x, y, r() > 0.5 ? '#3c3c3c' : (r() > 0.4 ? '#7d7d7d' : '#575757')); });
  tex('obsidian', 23, (g, r) => { noise(g, 0, 0, 16, 16, '#1c1230', 0.5, r); for (let i = 0; i < 12; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, '#47306e'); });
  tex('netherrack', 24, (g, r) => { noise(g, 0, 0, 16, 16, '#712b2b', 0.5, r); for (let i = 0; i < 14; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, '#4a1717'); });
  tex('brick', 25, (g, r) => {
    g.fillStyle = '#a49b90'; g.fillRect(0, 0, 16, 16);
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 4 : 0;
      for (let bx = -1; bx < 3; bx++) {
        const x0 = bx * 8 + off;
        for (let y = 0; y < 3; y++) for (let x = 0; x < 7; x++) {
          const X = x0 + x; if (X >= 0 && X < 16) px(g, X, row * 4 + y, shade(hex('#97513b'), 0.88 + r() * 0.24));
        }
      }
    }
  });
  tex('glass', 26, (g) => {
    g.clearRect(0, 0, 16, 16);
    border(g, '#d9f1fa', '#a9d3e3');
    [[3, 4], [4, 3], [5, 2], [10, 11], [11, 10]].forEach(([x, y]) => px(g, x, y, '#e8f8ff'));
  });
  tex('tnt_side', 27, (g, r) => {
    noise(g, 0, 0, 16, 16, '#d0381f', 0.2, r);
    for (let x = 0; x < 16; x += 4) { g.fillStyle = '#9e2612'; g.fillRect(x, 0, 1, 16); }
    g.fillStyle = '#e9e6df'; g.fillRect(0, 5, 16, 6);
    const L = { T: ['###', '.#.', '.#.', '.#.'], N: ['#..#', '##.#', '#.##', '#..#'] };
    let x = 2;
    for (const ch of 'TNT') { L[ch].forEach((row, y) => [...row].forEach((c, i) => c === '#' && px(g, x + i, 6 + y, '#1a1a1a'))); x += L[ch][0].length + 1; }
  });
  tex('tnt_top', 28, (g, r) => { noise(g, 0, 0, 16, 16, '#c8361e', 0.2, r); g.fillStyle = '#5b5b5b'; g.fillRect(6, 6, 4, 4); g.fillStyle = '#9a9a9a'; g.fillRect(7, 7, 2, 2); });
  tex('tnt_bottom', 29, (g, r) => noise(g, 0, 0, 16, 16, '#b83119', 0.2, r));
  tex('lucky', 30, (g, r) => {
    noise(g, 0, 0, 16, 16, '#f4c22e', 0.15, r);
    border(g, '#ffe680', '#b57d07');
    for (let i = 1; i < 15; i++) { px(g, i, 1, '#ffd84a'); px(g, 14, i, '#d99a10'); }
    const Q = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..'];
    Q.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') px(g, 5 + x + 1, 4 + y + 1, '#8a5600'); }));
    Q.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') px(g, 5 + x, 4 + y, '#fff8dc'); }));
  });
  ore('diamond_ore', 31, '#5ef0de', '#1f9e92');
  ore('gold_ore', 32, '#f8d74a', '#b8860b');
  ore('emerald_ore', 33, '#41de76', '#13883d');
  metal('diamond_block', 34, '#58e3d3', '#c9fff7', '#1f9d92');
  metal('gold_block', 35, '#f6cf3f', '#fff4a8', '#b88509');
  metal('emerald_block', 36, '#3fcf6c', '#b6ffcc', '#178a3d');
  metal('iron_block', 37, '#d9d9d9', '#ffffff', '#9a9a9a');

  // Faces: [lado, topo, fundo]
  const BLOCKS = {
    lucky: { name: 'Bloco ?', t: ['lucky', 'lucky', 'lucky'] },
    grass: { name: 'Grama', t: ['grass_side', 'grass_top', 'dirt'] },
    dirt: { name: 'Terra', t: ['dirt', 'dirt', 'dirt'] },
    stone: { name: 'Pedra', t: ['stone', 'stone', 'stone'] },
    cobble: { name: 'Pedregulho', t: ['cobble', 'cobble', 'cobble'] },
    planks: { name: 'Tábuas', t: ['planks', 'planks', 'planks'] },
    log: { name: 'Tronco', t: ['log_side', 'log_top', 'log_top'] },
    leaves: { name: 'Folhas', t: ['leaves', 'leaves', 'leaves'] },
    sand: { name: 'Areia', t: ['sand', 'sand', 'sand'] },
    snow: { name: 'Neve', t: ['snow', 'snow', 'snow'] },
    glass: { name: 'Vidro', t: ['glass', 'glass', 'glass'], clear: true },
    brick: { name: 'Tijolos', t: ['brick', 'brick', 'brick'] },
    tnt: { name: 'TNT', t: ['tnt_side', 'tnt_top', 'tnt_bottom'] },
    bedrock: { name: 'Rocha-mãe', t: ['bedrock', 'bedrock', 'bedrock'] },
    obsidian: { name: 'Obsidiana', t: ['obsidian', 'obsidian', 'obsidian'] },
    netherrack: { name: 'Pedra do inferno', t: ['netherrack', 'netherrack', 'netherrack'] },
    diamond_ore: { name: 'Minério de diamante', t: ['diamond_ore', 'diamond_ore', 'diamond_ore'] },
    gold_ore: { name: 'Minério de ouro', t: ['gold_ore', 'gold_ore', 'gold_ore'] },
    emerald_ore: { name: 'Minério de esmeralda', t: ['emerald_ore', 'emerald_ore', 'emerald_ore'] },
    diamond_block: { name: 'Bloco de diamante', t: ['diamond_block', 'diamond_block', 'diamond_block'] },
    gold_block: { name: 'Bloco de ouro', t: ['gold_block', 'gold_block', 'gold_block'] },
    emerald_block: { name: 'Bloco de esmeralda', t: ['emerald_block', 'emerald_block', 'emerald_block'] },
    iron_block: { name: 'Bloco de ferro', t: ['iron_block', 'iron_block', 'iron_block'] },
  };

  // Ícone isométrico de bloco (para os botões)
  const iconCache = {};
  function blockIcon(id) {
    if (iconCache[id]) return iconCache[id];
    const b = block(id), c = canvas(48, 48), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const [side, top, front] = [TEX[b.t[0]], TEX[b.t[1]], TEX[b.t[3]] || TEX[b.t[0]]];
    g.save(); g.setTransform(1, 0.5, -1, 0.5, 24, 2); g.drawImage(top, 0, 0, 16, 16, 0, 0, 22, 22); g.restore();
    g.save(); g.setTransform(1, 0.5, 0, 1, 2, 13); g.drawImage(front, 0, 0, 16, 16, 0, 0, 22, 22);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, 22, 22); g.restore();
    g.save(); g.setTransform(1, -0.5, 0, 1, 24, 24); g.drawImage(side, 0, 0, 16, 16, 0, 0, 22, 22);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 22, 22); g.restore();
    return (iconCache[id] = c.toDataURL());
  }

  // ---------- Itens (sprites 16x16) ----------
  function outline(c, col) {
    if (!col) return c;
    const g = c.getContext('2d'), d = g.getImageData(0, 0, 16, 16).data;
    const op = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && d[(y * 16 + x) * 4 + 3] > 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) px(g, x, y, col);
    }
    return c;
  }
  function art(rows, pal, ol) {
    const c = canvas(16, 16), g = c.getContext('2d');
    rows.forEach((row, y) => [...row.padEnd(16, '.').slice(0, 16)].forEach((ch, x) => { if (pal[ch]) px(g, x, y, pal[ch]); }));
    return outline(c, ol);
  }
  function cells(fn, ol) {
    const c = canvas(16, 16), g = c.getContext('2d');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const col = fn(x, y); if (col) px(g, x, y, col); }
    return outline(c, ol);
  }

  const TIERS = {
    diamond: { n: 'diamante', w: '#d8fff7', c: '#4cecd8', d: '#2aa79f', g: '#1d7c75', o: '#0d2f2c' },
    netherite: { n: 'netherita', w: '#857c82', c: '#4f4a4f', d: '#353035', g: '#262025', o: '#0b090b' },
    gold: { n: 'ouro', w: '#fffbd2', c: '#fad64b', d: '#d19b1a', g: '#a26c00', o: '#3a2600' },
    iron: { n: 'ferro', w: '#ffffff', c: '#d9d9d9', d: '#a8a8a8', g: '#7a7a7a', o: '#262626' },
    stone: { n: 'pedra', w: '#b0b0b0', c: '#8b8b8b', d: '#656565', g: '#4b4b4b', o: '#1c1c1c' },
    wood: { n: 'madeira', w: '#cfa96d', c: '#a47c43', d: '#7b5a2a', g: '#5b411c', o: '#2a1d0c' },
  };
  const HANDLE = ['#7c5631', '#4f3419'];
  const SWORD = [
    '', '.............wc.', '............wcd.', '...........wcd..', '..........wcd...', '.........wcd....',
    '........wcd.....', '.......wcd......', '...g..wcd.......', '....gwcd........', '.....gd.........',
    '....h.g.........', '...h...g........', '..h.............', '.g..............',
  ];

  const ITEMS = {};
  function item(id, name, make, grip = [7.5, 8]) { ITEMS[id] = { id, name, make, grip, _c: null }; }

  for (const [k, t] of Object.entries(TIERS)) {
    item('sword_' + k, 'Espada de ' + t.n, () => art(SWORD, { w: t.w, c: t.c, d: t.d, g: t.g, h: HANDLE[0] }, t.o), [3, 12]);
  }
  for (const [k, t] of Object.entries(TIERS)) {
    item('pick_' + k, 'Picareta de ' + t.n, () => cells((x, y) => {
      const dx = x + 0.5 - 2, dy = 13.5 - y, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
      if (r >= 10.2 && r <= 12.4 && a >= 8 && a <= 82) return r < 10.9 ? t.d : (r < 11.7 ? t.c : t.w);
      if (x + y === 15 && x >= 2 && x <= 10) return x % 2 ? HANDLE[0] : HANDLE[1];
      return null;
    }, t.o), [4, 11]);
  }
  item('diamond', 'Diamante', () => art(['', '', '....cccccccc....', '...cwwcwwccdc...', '..cwwccwcccdcc..', '..wcccccccccdc..',
    '..cccccccccddc..', '...cccccccddc...', '....cccccddc....', '.....cccddc.....', '......ccdc......', '.......cc.......'],
    { w: '#e8fffb', c: '#4fe3d0', d: '#22a89c' }, '#0f3b37'));
  item('emerald', 'Esmeralda', () => art(['', '', '.......ww.......', '......wccc......', '.....wccccd.....', '.....wccccd.....',
    '....wcccccdd....', '....wcccccdd....', '....ccccccdd....', '....cccccddd....', '.....cccddd.....', '.....cccddd.....',
    '......cddd......', '.......dd.......'], { w: '#a8ffc4', c: '#3ad16a', d: '#17994a' }, '#0a3a1c'));
  const APPLE = ['', '........b.......', '........bll.....', '....rrr.brrr....', '...rwwrrrrrrr...', '..rwwrrrrrrrrr..',
    '..rwrrrrrrrrrd..', '..rrrrrrrrrrrd..', '..rrrrrrrrrrdd..', '...rrrrrrrrrdd..', '...rrrrrrrrdd...', '....rrrrrrddd...', '.....rrdd.dd....'];
  item('apple', 'Maçã', () => art(APPLE, { r: '#e0242b', w: '#ff9a9a', d: '#8f1016', b: '#5a3a1a', l: '#4caf3a' }, '#3a0608'));
  item('golden_apple', 'Maçã dourada', () => art(APPLE, { r: '#f5c518', w: '#fff7b0', d: '#b8860b', b: '#5a3a1a', l: '#4caf3a' }, '#4a3000'));
  const INGOT = ['', '', '', '', '', '......wwwwwww...', '.....wcccccccd..', '....wcccccccccd.', '...wcccccccccdd.',
    '..wccccccccccdd.', '..ccccccccccddd.', '..ddddddddddd...'];
  item('gold_ingot', 'Barra de ouro', () => art(INGOT, { w: '#fffbd0', c: '#f6d04d', d: '#c08a10' }, '#4a3000'));
  item('iron_ingot', 'Barra de ferro', () => art(INGOT, { w: '#ffffff', c: '#d8d8d8', d: '#9a9a9a' }, '#333333'));
  item('netherite_ingot', 'Barra de netherita', () => art(INGOT, { w: '#7a7276', c: '#4a454a', d: '#2b2629' }, '#0e0b0e'));
  item('heart', 'Coração', () => art(['', '', '', '...rrr...rrr....', '..rwwrr.rrrrr...', '..rwrrrrrrrrr...', '..rrrrrrrrrrr...',
    '..rrrrrrrrrrd...', '...rrrrrrrrd....', '....rrrrrrd.....', '.....rrrrd......', '......rrd.......', '.......d........'],
    { r: '#e8202a', w: '#ffc0c0', d: '#9a0a10' }, '#1a0000'));
  const POTION = ['', '.......bb.......', '......gbbg......', '.......gg.......', '......g..g......', '.....g....g.....',
    '....gppppppg....', '...gpwppppppg...', '...gwpppppppg...', '...gpppppppdg...', '...gppppppddg...', '....gppppddg....', '.....gggggg.....'];
  [['red', 'vermelha', '#e0303a', '#8a1018'], ['blue', 'azul', '#3a6ae8', '#1a2f8a'], ['purple', 'roxa', '#b04ae0', '#5a1a8a'], ['green', 'verde', '#4ae05a', '#1a8a2a']]
    .forEach(([k, n, p, d]) => item('potion_' + k, 'Poção ' + n, () => art(POTION, { g: '#cfe8f2', b: '#8a5a2a', p, d, w: '#ffffff' }, '#1c2230')));
  item('ender_pearl', 'Pérola', () => cells((x, y) => {
    const r = Math.hypot(x - 7.5, y - 7.5);
    if ((x === 5 && y === 5) || (x === 6 && y === 5) || (x === 5 && y === 6)) return '#b4fff0';
    return r <= 5.6 ? (r < 2 ? '#0b4a40' : r < 4 ? '#1f8a74' : '#2bb592') : null;
  }, '#062a24'));
  item('xp_orb', 'Orbe de XP', () => cells((x, y) => {
    const r = Math.hypot(x - 7.5, y - 7.5);
    if (x === 6 && y === 6) return '#ffffff';
    return r <= 4.6 ? (r < 2.2 ? '#e8ff6a' : '#8fdb1e') : null;
  }, '#2a4a00'));
  item('arrow', 'Flecha', () => cells((x, y) => {
    if ([[11, 2], [12, 2], [13, 2], [13, 3], [13, 4], [12, 3], [14, 1]].some(([a, b]) => a === x && b === y)) return '#c9c9c9';
    if ([[2, 12], [1, 13], [3, 13], [2, 14], [1, 12]].some(([a, b]) => a === x && b === y)) return '#f0f0f0';
    if (x + y === 15 && x >= 3 && x <= 11) return '#7a5530';
    return null;
  }, '#1e1e1e'), [5, 10]);

  // ---------- Texturas do Minecraft (js/mc-textures.js, gerado do jar do jogo por tools/gerar_texturas.ps1) ----------
  // id | nome | lado | topo | base | frente | flags (c = tem transparência, g = grama com camada pintada)
  const MC_BLOCKS = `
grass_block|Grama|grass_block_side|grass_block_top|dirt||g
dirt|Terra|dirt
coarse_dirt|Terra grossa|coarse_dirt
podzol|Podzol|podzol_side|podzol_top|dirt
mycelium|Micélio|mycelium_side|mycelium_top|dirt
stone|Pedra|stone
cobblestone|Pedregulho|cobblestone
mossy_cobblestone|Pedregulho musgoso|mossy_cobblestone
stone_bricks|Tijolos de pedra|stone_bricks
mossy_stone_bricks|Tijolos de pedra musgosos|mossy_stone_bricks
cracked_stone_bricks|Tijolos de pedra rachados|cracked_stone_bricks
smooth_stone|Pedra lisa|smooth_stone
andesite|Andesito|andesite
granite|Granito|granite
diorite|Diorito|diorite
deepslate|Ardósia|deepslate|deepslate_top
cobbled_deepslate|Pedregulho de ardósia|cobbled_deepslate
tuff|Tufo|tuff
calcite|Calcita|calcite
oak_planks|Tábuas de carvalho|oak_planks
spruce_planks|Tábuas de pinheiro|spruce_planks
birch_planks|Tábuas de bétula|birch_planks
jungle_planks|Tábuas da selva|jungle_planks
acacia_planks|Tábuas de acácia|acacia_planks
dark_oak_planks|Tábuas de carvalho escuro|dark_oak_planks
mangrove_planks|Tábuas de mangue|mangrove_planks
cherry_planks|Tábuas de cerejeira|cherry_planks
crimson_planks|Tábuas carmesins|crimson_planks
warped_planks|Tábuas distorcidas|warped_planks
oak_log|Tronco de carvalho|oak_log|oak_log_top|oak_log_top
spruce_log|Tronco de pinheiro|spruce_log|spruce_log_top|spruce_log_top
birch_log|Tronco de bétula|birch_log|birch_log_top|birch_log_top
jungle_log|Tronco da selva|jungle_log|jungle_log_top|jungle_log_top
acacia_log|Tronco de acácia|acacia_log|acacia_log_top|acacia_log_top
dark_oak_log|Tronco de carvalho escuro|dark_oak_log|dark_oak_log_top|dark_oak_log_top
cherry_log|Tronco de cerejeira|cherry_log|cherry_log_top|cherry_log_top
oak_leaves|Folhas de carvalho|oak_leaves||||c
birch_leaves|Folhas de bétula|birch_leaves||||c
spruce_leaves|Folhas de pinheiro|spruce_leaves||||c
cherry_leaves|Folhas de cerejeira|cherry_leaves||||c
flowering_azalea_leaves|Folhas de azaleia florida|flowering_azalea_leaves||||c
sand|Areia|sand
red_sand|Areia vermelha|red_sand
sandstone|Arenito|sandstone|sandstone_top|sandstone_bottom
gravel|Cascalho|gravel
clay|Argila|clay
snow_block|Neve|snow
ice|Gelo|ice||||c
packed_ice|Gelo compactado|packed_ice
blue_ice|Gelo azul|blue_ice
glass|Vidro|glass||||c
bricks|Tijolos|bricks
bookshelf|Estante|bookshelf|oak_planks|oak_planks
tnt|TNT|tnt_side|tnt_top|tnt_bottom
crafting_table|Mesa de trabalho|crafting_table_side|crafting_table_top|oak_planks|crafting_table_front
furnace|Fornalha|furnace_side|furnace_top|furnace_top|furnace_front
barrel|Barril|barrel_side|barrel_top|barrel_bottom
jukebox|Toca-discos|jukebox_side|jukebox_top
note_block|Bloco musical|note_block
pumpkin|Abóbora|pumpkin_side|pumpkin_top|pumpkin_top
carved_pumpkin|Abóbora esculpida|pumpkin_side|pumpkin_top|pumpkin_top|carved_pumpkin
jack_o_lantern|Abóbora de Halloween|pumpkin_side|pumpkin_top|pumpkin_top|jack_o_lantern
melon|Melancia|melon_side|melon_top|melon_top
hay_block|Fardo de feno|hay_block_side|hay_block_top|hay_block_top
sponge|Esponja|sponge
slime_block|Bloco de slime|slime_block||||c
honey_block|Bloco de mel|honey_block_side|honey_block_top|honey_block_bottom||c
target|Alvo|target_side|target_top
spawner|Gerador de monstros|spawner||||c
bedrock|Rocha-mãe|bedrock
obsidian|Obsidiana|obsidian
crying_obsidian|Obsidiana chorona|crying_obsidian
netherrack|Netherrack|netherrack
nether_bricks|Tijolos do Nether|nether_bricks
red_nether_bricks|Tijolos vermelhos do Nether|red_nether_bricks
soul_sand|Areia das almas|soul_sand
glowstone|Pedra luminosa|glowstone
magma_block|Bloco de magma|magma
quartz_block|Bloco de quartzo|quartz_block_side|quartz_block_top|quartz_block_bottom
basalt|Basalto|basalt_side|basalt_top
blackstone|Pedra-negra|blackstone|blackstone_top
ancient_debris|Detritos ancestrais|ancient_debris_side|ancient_debris_top
crimson_nylium|Nylium carmesim|crimson_nylium_side|crimson_nylium|netherrack
warped_nylium|Nylium distorcido|warped_nylium_side|warped_nylium|netherrack
shroomlight|Fungiluz|shroomlight
end_stone|Pedra do End|end_stone
end_stone_bricks|Tijolos de pedra do End|end_stone_bricks
purpur_block|Bloco de púrpura|purpur_block
coal_ore|Minério de carvão|coal_ore
iron_ore|Minério de ferro|iron_ore
copper_ore|Minério de cobre|copper_ore
gold_ore|Minério de ouro|gold_ore
redstone_ore|Minério de redstone|redstone_ore
lapis_ore|Minério de lápis-lazúli|lapis_ore
diamond_ore|Minério de diamante|diamond_ore
emerald_ore|Minério de esmeralda|emerald_ore
deepslate_diamond_ore|Minério de diamante de ardósia|deepslate_diamond_ore
nether_gold_ore|Minério de ouro do Nether|nether_gold_ore
nether_quartz_ore|Minério de quartzo|nether_quartz_ore
coal_block|Bloco de carvão|coal_block
iron_block|Bloco de ferro|iron_block
copper_block|Bloco de cobre|copper_block
gold_block|Bloco de ouro|gold_block
redstone_block|Bloco de redstone|redstone_block
lapis_block|Bloco de lápis-lazúli|lapis_block
diamond_block|Bloco de diamante|diamond_block
emerald_block|Bloco de esmeralda|emerald_block
netherite_block|Bloco de netherita|netherite_block
amethyst_block|Bloco de ametista|amethyst_block
raw_gold_block|Bloco de ouro bruto|raw_gold_block
raw_iron_block|Bloco de ferro bruto|raw_iron_block
sea_lantern|Lanterna do mar|sea_lantern
prismarine|Prismarinho|prismarine
dark_prismarine|Prismarinho escuro|dark_prismarine
white_wool|Lã branca|white_wool
orange_wool|Lã laranja|orange_wool
magenta_wool|Lã magenta|magenta_wool
light_blue_wool|Lã azul-clara|light_blue_wool
yellow_wool|Lã amarela|yellow_wool
lime_wool|Lã verde-limão|lime_wool
pink_wool|Lã rosa|pink_wool
gray_wool|Lã cinza|gray_wool
light_gray_wool|Lã cinza-clara|light_gray_wool
cyan_wool|Lã ciano|cyan_wool
purple_wool|Lã roxa|purple_wool
blue_wool|Lã azul|blue_wool
brown_wool|Lã marrom|brown_wool
green_wool|Lã verde|green_wool
red_wool|Lã vermelha|red_wool
black_wool|Lã preta|black_wool`;

  // id | nome | textura | flags (t = ferramenta, segurada pelo cabo; e = brilho de encantamento)
  // (itens que a versão do jogo não tiver, como cobre e lança nas versões antigas, ficam de fora sozinhos)
  const MAT = [['wooden', 'madeira'], ['stone', 'pedra'], ['copper', 'cobre'], ['iron', 'ferro'], ['golden', 'ouro'], ['diamond', 'diamante'], ['netherite', 'netherita']];
  const TOOLS = [['sword', 'Espada'], ['spear', 'Lança'], ['axe', 'Machado'], ['pickaxe', 'Picareta'], ['shovel', 'Pá'], ['hoe', 'Enxada']];
  const MC_ITEMS = [['mace', 'Maça', 'mace', 't'], ['shield', 'Escudo', 'entity/shield', 's']];
  for (const [t, tn] of TOOLS) for (const [m, mn] of MAT) MC_ITEMS.push([`${m}_${t}`, `${tn} de ${mn}`, `${m}_${t}`, 't']);
  `bow|Arco|bow|t
crossbow|Besta|crossbow_standby|t
arrow|Flecha|arrow|t
trident|Tridente|trident|t
fishing_rod|Vara de pesca|fishing_rod|t
blaze_rod|Vara de blaze|blaze_rod|t
stick|Graveto|stick|t
flint_and_steel|Isqueiro|flint_and_steel
spyglass|Luneta|spyglass
apple|Maçã|apple
golden_apple|Maçã dourada|golden_apple
enchanted_golden_apple|Maçã encantada|golden_apple|e
bread|Pão|bread
cooked_beef|Bife|cooked_beef
cooked_porkchop|Costeleta|cooked_porkchop
cooked_chicken|Frango assado|cooked_chicken
cookie|Biscoito|cookie
cake|Bolo|cake
pumpkin_pie|Torta de abóbora|pumpkin_pie
carrot|Cenoura|carrot
golden_carrot|Cenoura dourada|golden_carrot
melon_slice|Fatia de melancia|melon_slice
sweet_berries|Bagas doces|sweet_berries
honey_bottle|Garrafa de mel|honey_bottle
diamond|Diamante|diamond
emerald|Esmeralda|emerald
gold_ingot|Barra de ouro|gold_ingot
iron_ingot|Barra de ferro|iron_ingot
netherite_ingot|Barra de netherita|netherite_ingot
copper_ingot|Barra de cobre|copper_ingot
netherite_scrap|Fragmento de netherita|netherite_scrap
gold_nugget|Pepita de ouro|gold_nugget
raw_gold|Ouro bruto|raw_gold
coal|Carvão|coal
redstone|Redstone|redstone
lapis_lazuli|Lápis-lazúli|lapis_lazuli
amethyst_shard|Fragmento de ametista|amethyst_shard
quartz|Quartzo|quartz
ender_pearl|Pérola do Ender|ender_pearl
ender_eye|Olho do Ender|ender_eye
nether_star|Estrela do Nether|nether_star|e
totem_of_undying|Totem da imortalidade|totem_of_undying
elytra|Élitros|elytra
experience_bottle|Frasco de experiência|experience_bottle
dragon_breath|Bafo do dragão|dragon_breath
heart_of_the_sea|Coração do mar|heart_of_the_sea
echo_shard|Fragmento de eco|echo_shard
blaze_powder|Pó de blaze|blaze_powder
ghast_tear|Lágrima de ghast|ghast_tear
magma_cream|Creme de magma|magma_cream
slime_ball|Bola de slime|slime_ball
egg|Ovo|egg
snowball|Bola de neve|snowball
bone|Osso|bone
string|Linha|string
feather|Pena|feather
gunpowder|Pólvora|gunpowder
spider_eye|Olho de aranha|spider_eye
rotten_flesh|Carne podre|rotten_flesh
leather|Couro|leather
paper|Papel|paper
book|Livro|book
enchanted_book|Livro encantado|enchanted_book|e
writable_book|Livro e pena|writable_book
name_tag|Etiqueta|name_tag
saddle|Sela|saddle
lead|Laço|lead
bucket|Balde|bucket
water_bucket|Balde de água|water_bucket
lava_bucket|Balde de lava|lava_bucket
milk_bucket|Balde de leite|milk_bucket
axolotl_bucket|Balde com axolote|axolotl_bucket
compass|Bússola|compass_00
clock|Relógio|clock_00
map|Mapa|map
firework_rocket|Foguete|firework_rocket
minecart|Carrinho|minecart
tnt_minecart|Carrinho com TNT|tnt_minecart
music_disc_cat|Disco (cat)|music_disc_cat
music_disc_pigstep|Disco (Pigstep)|music_disc_pigstep
goat_horn|Chifre de cabra|goat_horn
diamond_helmet|Capacete de diamante|diamond_helmet
diamond_chestplate|Peitoral de diamante|diamond_chestplate
diamond_leggings|Calças de diamante|diamond_leggings
diamond_boots|Botas de diamante|diamond_boots
netherite_helmet|Capacete de netherita|netherite_helmet
netherite_chestplate|Peitoral de netherita|netherite_chestplate
netherite_leggings|Calças de netherita|netherite_leggings
netherite_boots|Botas de netherita|netherite_boots
iron_chestplate|Peitoral de ferro|iron_chestplate
golden_helmet|Capacete de ouro|golden_helmet
golden_chestplate|Peitoral de ouro|golden_chestplate
chainmail_chestplate|Peitoral de malha|chainmail_chestplate
turtle_helmet|Casco de tartaruga|turtle_helmet
potion_red|Poção de cura|misc/potion_red
potion_blue|Poção de velocidade|misc/potion_blue
potion_purple|Poção de regeneração|misc/potion_pink
potion_green|Poção de salto|misc/potion_green
potion_orange|Poção de resistência ao fogo|misc/potion_orange
potion_black|Poção de cegueira|misc/potion_black
potion_violet|Poção de força|misc/potion_purple
potion_cyan|Poção de respiração|misc/potion_cyan
heart|Coração|gui/heart
heart_half|Meio coração|gui/heart_half
golden_heart|Coração dourado|gui/golden_heart
hunger|Fome|gui/hunger
armor_icon|Armadura (HUD)|gui/armor
xp_orb|Orbe de XP|misc/xp_orb`.split('\n').forEach(l => MC_ITEMS.push(l.trim().split('|')));

  // nomes antigos (projetos salvos antes das texturas reais)
  const BLOCK_ALIAS = { grass: 'grass_block', cobble: 'cobblestone', planks: 'oak_planks', log: 'oak_log', leaves: 'oak_leaves', snow: 'snow_block', brick: 'bricks' };
  const ITEM_ALIAS = { ender_pearl: 'ender_pearl' };
  for (const [old, now] of [['wood', 'wooden'], ['stone', 'stone'], ['iron', 'iron'], ['gold', 'golden'], ['diamond', 'diamond'], ['netherite', 'netherite']]) {
    ITEM_ALIAS['sword_' + old] = now + '_sword'; ITEM_ALIAS['pick_' + old] = now + '_pickaxe';
  }

  // texturas cinzas que o jogo pinta com a cor do bioma (cores padrão de planície)
  const TINTS = {
    'block/grass_block_top': '#79C05A', 'block/grass_block_side_overlay': '#79C05A', 'block/grass': '#79C05A', 'block/short_grass': '#79C05A',
    'block/tall_grass_top': '#79C05A', 'block/tall_grass_bottom': '#79C05A', 'block/fern': '#79C05A', 'block/large_fern_top': '#79C05A',
    'block/large_fern_bottom': '#79C05A', 'block/oak_leaves': '#48B518', 'block/jungle_leaves': '#48B518', 'block/acacia_leaves': '#48B518',
    'block/dark_oak_leaves': '#48B518', 'block/mangrove_leaves': '#92BD59', 'block/vine': '#48B518', 'block/spruce_leaves': '#619961',
    'block/birch_leaves': '#80A755', 'block/lily_pad': '#208030', 'block/sugar_cane': '#79C05A', 'block/water_still': '#3F76E4', 'block/water_flow': '#3F76E4',
  };
  function tint(c, hexCol) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), n = parseInt(hexCol.slice(1), 16);
    const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i] * r / 255; d.data[i + 1] = d.data[i + 1] * gg / 255; d.data[i + 2] = d.data[i + 2] * b / 255; }
    g.putImageData(d, 0, 0);
    return c;
  }
  function crop(src, x, y, w, h, outW = w, outH = h) {
    const c = canvas(outW, outH), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, x, y, w, h, 0, 0, outW, outH);
    return c;
  }
  // qualquer fonte (data URL, Blob, ImageBitmap, canvas) vira canvas
  function toCanvas(v) {
    if (v instanceof HTMLCanvasElement) return Promise.resolve(v);
    if (typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap) { const c = canvas(v.width, v.height); c.getContext('2d').drawImage(v, 0, 0); return Promise.resolve(c); }
    if (v instanceof Blob) return createImageBitmap(v).then(toCanvas);
    return new Promise(res => {
      const i = new Image();
      i.onload = () => { const c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); res(c); };
      i.onerror = () => res(null);
      i.src = v;
    });
  }

  let usingMC = false;
  // raw: { 'block/stone': fonte, 'item/...': ..., 'mob/pig': ..., 'entity/shield': ..., 'gui/...': ... }
  // (window.MC_TEX, gerado pelo script, ou as texturas lidas de um .jar no navegador)
  function loadMC(raw = window.MC_TEX) {
    if (!raw || !Object.keys(raw).length) return Promise.resolve(false);
    return Promise.all(Object.entries(raw).filter(([k]) => !k.startsWith('__')).map(([k, v]) => toCanvas(v).then(c => [k, c]))).then(list => {
      for (const k of Object.keys(TEX)) if (k.startsWith('mc:')) delete TEX[k];
      for (const k of Object.keys(iconCache)) delete iconCache[k];
      for (let [k, c] of list) {
        if (!c) continue;
        if (/^(block|item)\//.test(k)) {
          if (c.height > c.width) c = crop(c, 0, 0, c.width, c.width); // animada: primeiro quadro
          if (c.width > 64) continue;
          if (TINTS[k]) c = tint(c, TINTS[k]);
        }
        TEX['mc:' + k] = c;
      }
      const M = k => TEX['mc:' + k];
      // corações, fome e armadura: sprites separados (versões novas) ou recortes do gui/icons (antigas)
      const icons = M('gui/icons');
      const hud = { 'gui/heart': ['gui/heart_full', 52, 0], 'gui/heart_half': ['gui/heart_half', 61, 0], 'gui/golden_heart': ['gui/heart_golden', 52, 45],
        'gui/hunger': ['gui/food_full', 52, 27], 'gui/armor': ['gui/armor_full', 34, 9] };
      for (const [out, [spr, x, y]] of Object.entries(hud)) {
        if (M(spr)) TEX['mc:' + out] = M(spr);
        else if (icons) TEX['mc:' + out] = crop(icons, x, y, 9, 9);
      }
      if (M('entity/xp_orb')) TEX['mc:misc/xp_orb'] = crop(M('entity/xp_orb'), 0, 0, 16, 16);
      // poções coloridas: líquido pintado + garrafa
      const bottle = M('item/potion'), liquid = M('item/potion_overlay');
      if (bottle && liquid) {
        for (const [n, col] of [['red', '#F82423'], ['blue', '#385DC6'], ['purple', '#8932C8'], ['green', '#4E9331'], ['pink', '#CD5CAB'], ['orange', '#E49A3A'], ['black', '#1F1F23'], ['cyan', '#2E9FB0']]) {
          const c = canvas(16, 16), g = c.getContext('2d');
          g.drawImage(tint(crop(liquid, 0, 0, liquid.width, liquid.height), col), 0, 0, 16, 16); g.drawImage(bottle, 0, 0, 16, 16);
          TEX['mc:misc/potion_' + n] = c;
        }
      }
      const T = n => 'mc:' + (n.includes('/') ? n : 'block/' + n);
      const lucky = BLOCKS.lucky;
      for (const k of Object.keys(BLOCKS)) delete BLOCKS[k];
      BLOCKS.lucky = lucky;
      for (const line of MC_BLOCKS.trim().split('\n')) {
        const [id, name, side, top, bottom, front, flags = ''] = line.trim().split('|');
        if (!TEX[T(side)]) continue;
        let sideKey = T(side);
        const ov = TEX['mc:block/grass_block_side_overlay'];
        if (flags.includes('g') && ov) {
          const c = canvas(16, 16), g = c.getContext('2d');
          g.drawImage(TEX[sideKey], 0, 0); g.drawImage(ov, 0, 0);
          sideKey = 'mc:block/' + id + '__side'; TEX[sideKey] = c;
        }
        BLOCKS[id] = { name, t: [sideKey, T(top || side), T(bottom || top || side), front ? T(front) : null], clear: flags.includes('c') };
      }
      for (const k of Object.keys(ITEMS)) delete ITEMS[k];
      for (const [id, name, tex, flags = ''] of MC_ITEMS) {
        const key = 'mc:' + (tex.includes('/') ? tex : 'item/' + tex);
        if (!TEX[key]) continue;
        if (flags.includes('s')) { addShield(name, TEX[key]); continue; }
        ITEMS[id] = { id, name, make: () => TEX[key], grip: flags.includes('t') ? [3, 12] : null, glint: flags.includes('e'), _c: null };
        // lança: na mão o jogo usa outra textura (32x32, comprida) com a ponta pro outro lado;
        // espelha pra ficar igual às espadas (ponta em cima à direita) e segura no cabo
        const hand = /_spear$/.test(tex) && TEX['mc:item/' + tex + '_in_hand'];
        if (hand) {
          const c = canvas(hand.width, hand.height), g = c.getContext('2d');
          g.translate(hand.width, 0); g.scale(-1, 1); g.drawImage(hand, 0, 0);
          Object.assign(ITEMS[id], { hand: c, handGrip: [Math.round(hand.width * 10 / 32), Math.round(hand.height * 21 / 32)] });
        }
      }
      usingMC = true;
      return true;
    });
  }

  // ---------- Escudo (modelo 3D: placa 12x22x1 + alça, textura 64x64) ----------
  function addShield(name, texCanvas) {
    // ícone = frente da placa
    ITEMS.shield = { id: 'shield', name, model: 'shield', tex: texCanvas, grip: [12, 12], glint: false, _c: null,
      make: () => { const c = canvas(24, 24), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(texCanvas, 1, 1, 12, 22, 6, 1, 12, 22); return c; } };
  }
  function shieldFallback() {
    const c = canvas(64, 64), g = c.getContext('2d'), r = rng(5);
    noise(g, 0, 0, 28, 24, '#785430', 0.12, r);
    noise(g, 1, 1, 12, 22, '#8f653a', 0.1, r);
    g.fillStyle = '#9a9a9a'; g.fillRect(1, 1, 12, 1); g.fillRect(1, 22, 12, 1); g.fillRect(1, 1, 1, 22); g.fillRect(12, 1, 1, 22); g.fillRect(6, 1, 2, 22);
    noise(g, 26, 0, 16, 12, '#5a3e22', 0.1, r);
    return c;
  }
  addShield('Escudo', shieldFallback());
  // sem a textura exata (ex.: texturas simplificadas): tronco/folhas de qualquer madeira viram o genérico
  const block = id => BLOCKS[id] || BLOCKS[BLOCK_ALIAS[id]] || BLOCKS[(/_log$/.test(id) && 'log') || (/_leaves$/.test(id) && 'leaves') || ''] ||
    BLOCKS.stone || BLOCKS.lucky;
  const itemDef = id => ITEMS[id] || ITEMS[ITEM_ALIAS[id]] || null;
  function sprite(id) { const it = itemDef(id); if (!it) return null; return it._c || (it._c = it.make()); }

  // ---------- Skin padrão (original) ----------
  function defaultSkin() {
    const c = canvas(64, 64), g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const skin = '#c98f68', hair = '#3a2414', shirt = '#2e7fd6', shirt2 = '#2569b3', pants = '#2c3160', shoes = '#232323';
    R(0, 0, 32, 16, skin);
    R(8, 0, 8, 8, hair); R(0, 8, 32, 2, hair); R(24, 8, 8, 8, hair);
    R(0, 8, 3, 6, hair); R(21, 8, 3, 6, hair); R(8, 10, 1, 1, hair); R(15, 10, 1, 1, hair);
    R(9, 12, 1, 1, '#ffffff'); R(10, 12, 1, 1, '#2a4ad6'); R(13, 12, 1, 1, '#2a4ad6'); R(14, 12, 1, 1, '#ffffff');
    R(11, 13, 2, 1, '#a8705a'); R(10, 14, 4, 1, '#7a4a3a');
    R(16, 16, 24, 16, shirt); R(20, 30, 8, 2, shirt2); R(22, 22, 4, 3, '#ffd84a');
    R(40, 16, 16, 16, skin); R(40, 20, 16, 4, shirt); R(44, 16, 4, 4, shirt);
    R(32, 48, 16, 16, skin); R(32, 52, 16, 4, shirt); R(36, 48, 4, 4, shirt);
    R(0, 16, 16, 16, pants); R(0, 29, 16, 3, shoes); R(8, 16, 4, 4, shoes);
    R(16, 48, 16, 16, pants); R(16, 61, 16, 3, shoes); R(24, 48, 4, 4, shoes);
    const d = g.getImageData(0, 0, 64, 64), r = rng(99);
    for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]) { const f = 0.94 + r() * 0.12; d.data[i] *= f; d.data[i + 1] *= f; d.data[i + 2] *= f; }
    g.putImageData(d, 0, 0);
    return c;
  }

  // texturas block/* e item/* que o editor realmente usa (pra baixar só essas no site publicado)
  function mcKeys() {
    const T = n => (n.includes('/') ? n : 'block/' + n), keys = new Set(Object.keys(TINTS));
    for (const line of MC_BLOCKS.trim().split('\n')) {
      const [, , side, top, bottom, front] = line.trim().split('|');
      for (const n of [side, top, bottom, front]) if (n) keys.add(T(n));
    }
    for (const [, , tex] of MC_ITEMS) {
      keys.add(tex.includes('/') ? tex : 'item/' + tex);
      if (/_spear$/.test(tex)) keys.add('item/' + tex + '_in_hand'); // lança na mão
    }
    for (const k of ['block/grass_block_side_overlay', 'item/potion', 'item/potion_overlay']) keys.add(k);
    return [...keys].filter(k => /^(block|item)\//.test(k));
  }

  return { TEX, BLOCKS, ITEMS, TIERS, sprite, blockIcon, defaultSkin, rng, canvas, noise, loadMC, mcKeys, block, item: itemDef, usingMC: () => usingMC };
})();
