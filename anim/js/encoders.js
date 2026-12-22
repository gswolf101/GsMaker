// Codificadores que rodam no navegador: MP4 (H.264) e WebM (VP9) via WebCodecs com muxer próprio,
// e GIF com paleta por corte de mediana + LZW. Nada é enviado pra fora.
window.ENC = (() => {
  // ---------------- utilidades de bytes ----------------
  class Bytes {
    constructor() { this.parts = []; this.len = 0; }
    push(a) { this.parts.push(a); this.len += a.length; return this; }
    u8(v) { return this.push(Uint8Array.of(v & 255)); }
    u16(v) { return this.push(Uint8Array.of((v >> 8) & 255, v & 255)); }
    u32(v) { return this.push(Uint8Array.of((v >>> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255)); }
    str(s) { return this.push(new TextEncoder().encode(s)); }
    zeros(n) { return this.push(new Uint8Array(n)); }
    done() { const o = new Uint8Array(this.len); let p = 0; for (const a of this.parts) { o.set(a, p); p += a.length; } return o; }
  }
  const cat = arr => { const b = new Bytes(); arr.forEach(a => b.push(a)); return b.done(); };

  // ---------------- MP4 ----------------
  function box(type, ...payload) {
    const body = cat(payload), b = new Bytes();
    return b.u32(8 + body.length).str(type).push(body).done();
  }
  const full = (ver, flags) => new Bytes().u8(ver).u8(flags >> 16).u8(flags >> 8).u8(flags).done();
  const u32s = (...v) => { const b = new Bytes(); v.forEach(x => b.u32(x)); return b.done(); };
  const MATRIX = u32s(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

  function muxMP4({ width, height, fps, chunks, description }) {
    const TS = fps * 100, delta = 100, n = chunks.length, durTS = n * delta, durMs = Math.round(n * 1000 / fps);
    const ftyp = box('ftyp', new Bytes().str('isom').u32(512).str('isom').str('iso2').str('avc1').str('mp41').done());
    const dataLen = chunks.reduce((s, c) => s + c.data.length, 0);
    const mdatHead = new Bytes().u32(8 + dataLen).str('mdat').done();
    const offset = ftyp.length + 8;
    const avc1 = box('avc1', new Bytes().zeros(6).u16(1).u16(0).u16(0).zeros(12).u16(width).u16(height)
      .u32(0x00480000).u32(0x00480000).u32(0).u16(1).zeros(32).u16(0x18).u16(0xffff).done(), box('avcC', new Uint8Array(description)));
    const keys = chunks.map((c, i) => c.key ? i + 1 : 0).filter(Boolean);
    const stbl = box('stbl',
      box('stsd', full(0, 0), u32s(1), avc1),
      box('stts', full(0, 0), u32s(1, n, delta)),
      box('stss', full(0, 0), u32s(keys.length, ...keys)),
      box('stsc', full(0, 0), u32s(1, 1, n, 1)),
      box('stsz', full(0, 0), u32s(0, n, ...chunks.map(c => c.data.length))),
      box('stco', full(0, 0), u32s(1, offset)));
    const minf = box('minf', box('vmhd', full(0, 1), new Uint8Array(8)),
      box('dinf', box('dref', full(0, 0), u32s(1), box('url ', full(0, 1)))), stbl);
    const mdia = box('mdia',
      box('mdhd', full(0, 0), u32s(0, 0, TS, durTS), new Bytes().u16(0x55c4).u16(0).done()),
      box('hdlr', full(0, 0), u32s(0), new Bytes().str('vide').zeros(12).str('GsAnimMaker\0').done()), minf);
    const tkhd = box('tkhd', full(0, 3), u32s(0, 0, 1, 0, durMs, 0, 0), new Bytes().u16(0).u16(0).u16(0).u16(0).done(), MATRIX, u32s(width << 16, height << 16));
    const mvhd = box('mvhd', full(0, 0), u32s(0, 0, 1000, durMs, 0x10000), new Bytes().u16(0x100).zeros(10).done(), MATRIX, new Uint8Array(24), u32s(2));
    const moov = box('moov', mvhd, box('trak', tkhd, mdia));
    return new Blob([ftyp, mdatHead, ...chunks.map(c => c.data), moov], { type: 'video/mp4' });
  }

  // ---------------- WebM ----------------
  const idBytes = id => { const a = []; while (id > 0) { a.unshift(id & 255); id = Math.floor(id / 256); } return Uint8Array.from(a); };
  function vsize(n) { // tamanho EBML em 8 bytes
    const b = new Uint8Array(8); b[0] = 1; let v = n;
    for (let i = 7; i >= 1; i--) { b[i] = v % 256; v = Math.floor(v / 256); }
    return b;
  }
  const el = (id, ...payload) => { const body = cat(payload); return cat([idBytes(id), vsize(body.length), body]); };
  const uint = v => { const a = []; do { a.unshift(v % 256); v = Math.floor(v / 256); } while (v > 0); return Uint8Array.from(a); };
  const f64 = v => { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, v); return new Uint8Array(d.buffer); };
  const txt = s => new TextEncoder().encode(s);
  function muxWebM({ width, height, fps, chunks, codec }) {
    const head = el(0x1A45DFA3, el(0x4286, uint(1)), el(0x42F7, uint(1)), el(0x42F2, uint(4)), el(0x42F3, uint(8)),
      el(0x4282, txt('webm')), el(0x4287, uint(2)), el(0x4285, uint(2)));
    const ms = i => Math.round(i * 1000 / fps);
    const info = el(0x1549A966, el(0x2AD7B1, uint(1000000)), el(0x4D80, txt('GsAnimMaker')), el(0x5741, txt('GsAnimMaker')), el(0x4489, f64(ms(chunks.length))));
    const tracks = el(0x1654AE6B, el(0xAE, el(0xD7, uint(1)), el(0x73C5, uint(1)), el(0x83, uint(1)), el(0x86, txt(codec)),
      el(0xE0, el(0xB0, uint(width)), el(0xBA, uint(height)))));
    const clusters = []; let cur = null, base = 0;
    chunks.forEach((c, i) => {
      const t = ms(i);
      if (!cur || c.key || t - base > 30000) { if (cur) clusters.push(el(0x1F43B675, ...cur)); cur = [el(0xE7, uint(t))]; base = t; }
      const rel = t - base, hd = Uint8Array.of(0x81, (rel >> 8) & 255, rel & 255, c.key ? 0x80 : 0);
      cur.push(el(0xA3, hd, c.data));
    });
    if (cur) clusters.push(el(0x1F43B675, ...cur));
    return new Blob([head, el(0x18538067, info, tracks, ...clusters)], { type: 'video/webm' });
  }

  // ---------------- Vídeo via WebCodecs ----------------
  const even = v => Math.max(2, Math.round(v / 2) * 2);
  async function pickConfig(kind, width, height, fps) {
    if (!window.VideoEncoder) return null;
    const bitrate = Math.round(Math.min(16e6, Math.max(2e6, width * height * fps * 0.12)));
    const codecs = kind === 'mp4' ? ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42e01f'] : ['vp09.00.41.08', 'vp09.00.31.08', 'vp8'];
    for (const codec of codecs) {
      const cfg = { codec, width, height, bitrate, framerate: fps };
      if (kind === 'mp4') cfg.avc = { format: 'avc' };
      try { const s = await VideoEncoder.isConfigSupported(cfg); if (s.supported) return s.config; } catch (e) { /* tenta o próximo */ }
    }
    return null;
  }
  async function canVideo(kind, width, height, fps) { return !!(await pickConfig(kind, even(width), even(height), fps)); }

  // frames: async (i) => canvas desenhado; onProgress(f); isCancelled()
  async function video(kind, { width, height, fps, count, frame, onProgress, cancelled }) {
    width = even(width); height = even(height);
    const cfg = await pickConfig(kind, width, height, fps);
    if (!cfg) throw new Error('Este navegador não grava ' + kind.toUpperCase() + '. Use o Chrome ou o Edge atualizados, ou exporte em GIF.');
    const chunks = []; let description = null, err = null;
    const enc = new VideoEncoder({
      output: (chunk, meta) => {
        const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
        chunks.push({ data, key: chunk.type === 'key' });
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !description) description = meta.decoderConfig.description;
      },
      error: e => { err = e; },
    });
    enc.configure(cfg);
    const tmp = document.createElement('canvas'); tmp.width = width; tmp.height = height;
    const tg = tmp.getContext('2d');
    for (let i = 0; i < count; i++) {
      if (err) throw err;
      if (cancelled && cancelled()) { enc.close(); return null; }
      const src = await frame(i);
      tg.fillStyle = '#000'; tg.fillRect(0, 0, width, height); tg.drawImage(src, 0, 0, width, height);
      const vf = new VideoFrame(tmp, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      vf.close();
      while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 1));
      onProgress && onProgress((i + 1) / count);
    }
    await enc.flush(); enc.close();
    if (err) throw err;
    if (kind === 'mp4') {
      if (!description) throw new Error('O codificador não devolveu a configuração do H.264.');
      return muxMP4({ width, height, fps, chunks, description: description instanceof ArrayBuffer ? description : description.buffer.slice(description.byteOffset, description.byteOffset + description.byteLength) });
    }
    return muxWebM({ width, height, fps, chunks, codec: cfg.codec.startsWith('vp8') ? 'V_VP8' : 'V_VP9' });
  }

  // ---------------- GIF ----------------
  // paleta: histograma em 5 bits por canal + corte de mediana
  function palette(samples, max = 255) {
    const hist = new Uint32Array(32768);
    for (const d of samples) for (let i = 0; i < d.length; i += 4) hist[((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)]++;
    const bins = []; for (let k = 0; k < 32768; k++) if (hist[k]) bins.push(k);
    const ch = (k, c) => c === 0 ? k >> 10 : c === 1 ? (k >> 5) & 31 : k & 31;
    let boxes = [bins];
    const span = b => { let best = 0, ax = 0; for (let c = 0; c < 3; c++) { let lo = 31, hi = 0; for (const k of b) { const v = ch(k, c); if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > best) { best = hi - lo; ax = c; } } return [best, ax]; };
    while (boxes.length < max) {
      let bi = -1, score = 0, axis = 0;
      boxes.forEach((b, i) => { if (b.length < 2) return; const [s, a] = span(b); let n = 0; for (const k of b) n += hist[k]; const sc = s * Math.sqrt(n); if (sc > score) { score = sc; bi = i; axis = a; } });
      if (bi < 0) break;
      const b = boxes[bi].sort((p, q) => ch(p, axis) - ch(q, axis));
      let tot = 0; for (const k of b) tot += hist[k];
      let acc = 0, cut = 1;
      for (let i = 0; i < b.length - 1; i++) { acc += hist[b[i]]; if (acc >= tot / 2) { cut = i + 1; break; } }
      boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
    }
    const pal = boxes.map(b => { let r = 0, g = 0, bl = 0, n = 0; for (const k of b) { const w = hist[k]; r += ch(k, 0) * w; g += ch(k, 1) * w; bl += ch(k, 2) * w; n += w; } return [Math.round(r / n * 8.226), Math.round(g / n * 8.226), Math.round(bl / n * 8.226)]; });
    while (pal.length < 256) pal.push([0, 0, 0]);
    return pal.slice(0, 256);
  }
  function lookup(pal, used) {
    const cache = new Int16Array(32768).fill(-1);
    return (r, g, b) => {
      const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let v = cache[k];
      if (v < 0) {
        let best = 1e9; v = 0;
        for (let i = 0; i < used; i++) { const p = pal[i], d = (p[0] - r) ** 2 * 2 + (p[1] - g) ** 2 * 4 + (p[2] - b) ** 2 * 3; if (d < best) { best = d; v = i; } }
        cache[k] = v;
      }
      return v;
    };
  }
  function lzw(idx, minCode, out) {
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, next = eoi + 1, cur = 0, bits = 0;
    const bytes = []; const dict = new Map();
    const emit = c => { cur |= c << bits; bits += size; while (bits >= 8) { bytes.push(cur & 255); cur >>>= 8; bits -= 8; } };
    emit(clear);
    let prefix = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i], key = (prefix << 8) | k, c = dict.get(key);
      if (c !== undefined) { prefix = c; continue; }
      emit(prefix);
      if (next === 4096) { emit(clear); dict.clear(); next = eoi + 1; size = minCode + 1; }
      else { if (next >= (1 << size)) size++; dict.set(key, next++); }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (bits > 0) bytes.push(cur & 255);
    out.u8(minCode);
    for (let i = 0; i < bytes.length; i += 255) { const n = Math.min(255, bytes.length - i); out.u8(n); out.push(Uint8Array.from(bytes.slice(i, i + n))); }
    out.u8(0);
  }
  // frame(i) -> canvas no tamanho width×height; sample: índices dos quadros usados pra montar a paleta
  async function gif({ width, height, fps, count, frame, onProgress, cancelled }) {
    const TR = 255;
    // 1ª passada: amostra alguns quadros pra paleta
    const n = Math.min(count, 12), samples = [];
    for (let s = 0; s < n; s++) {
      if (cancelled && cancelled()) return null;
      const i = Math.round(s * (count - 1) / Math.max(1, n - 1));
      const c = await frame(i); samples.push(c.getContext('2d').getImageData(0, 0, width, height).data);
      onProgress && onProgress(0.15 * (s + 1) / n);
    }
    const pal = palette(samples, 255), near = lookup(pal, 255);
    const out = new Bytes();
    out.str('GIF89a').push(Uint8Array.of(width & 255, width >> 8, height & 255, height >> 8, 0xF7, 0, 0));
    for (const p of pal) out.push(Uint8Array.from(p));
    out.push(Uint8Array.of(0x21, 0xFF, 0x0B)).str('NETSCAPE2.0').push(Uint8Array.of(3, 1, 0, 0, 0));
    let prev = null;
    for (let i = 0; i < count; i++) {
      if (cancelled && cancelled()) return null;
      const d = (await frame(i)).getContext('2d').getImageData(0, 0, width, height).data;
      const idx = new Uint8Array(width * height);
      for (let p = 0, q = 0; q < idx.length; p += 4, q++) idx[q] = near(d[p], d[p + 1], d[p + 2]);
      // só a área que mudou, com o que não mudou transparente
      let x0 = 0, y0 = 0, x1 = width - 1, y1 = height - 1, sub = idx;
      if (prev) {
        x0 = width; y0 = height; x1 = -1; y1 = -1;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const q = y * width + x; if (idx[q] !== prev[q]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
        const w = x1 - x0 + 1, hh = y1 - y0 + 1; sub = new Uint8Array(w * hh);
        for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const q = (y + y0) * width + x + x0; sub[y * w + x] = idx[q] === prev[q] ? TR : idx[q]; }
      }
      const w = x1 - x0 + 1, hh = y1 - y0 + 1;
      const delay = Math.round((i + 1) * 100 / fps) - Math.round(i * 100 / fps);
      out.push(Uint8Array.of(0x21, 0xF9, 4, prev ? 0x05 : 0x04, delay & 255, delay >> 8, TR, 0));
      out.push(Uint8Array.of(0x2C, x0 & 255, x0 >> 8, y0 & 255, y0 >> 8, w & 255, w >> 8, hh & 255, hh >> 8, 0));
      lzw(sub, 8, out);
      prev = idx;
      onProgress && onProgress(0.15 + 0.85 * (i + 1) / count);
      if (i % 4 === 3) await new Promise(r => setTimeout(r, 0));
    }
    out.u8(0x3B);
    return new Blob([out.done()], { type: 'image/gif' });
  }

  return { video, gif, canVideo, even };
})();
