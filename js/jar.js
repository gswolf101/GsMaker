// Lê as texturas direto do .jar do Minecraft escolhido pela pessoa (tudo no navegador, nada é enviado)
// e guarda no IndexedDB para as próximas visitas.
const JAR = (() => {
  const DB = 'gsthumbmaker', STORE = 'tex', KEY = 'mc';

  // zip: diretório central -> entradas; deflate com DecompressionStream
  function listZip(buf) {
    const dv = new DataView(buf), n = buf.byteLength;
    let eocd = -1;
    for (let i = n - 22; i >= Math.max(0, n - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Esse arquivo não parece um .jar (zip).');
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder(), out = new Map();
    while (p + 46 <= n && dv.getUint32(p, true) === 0x02014b50) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
      out.set(dec.decode(new Uint8Array(buf, p + 46, nlen)), { method, csize, lho });
      p += 46 + nlen + xlen + clen;
    }
    return out;
  }
  async function readEntry(buf, e) {
    const dv = new DataView(buf);
    const start = e.lho + 30 + dv.getUint16(e.lho + 26, true) + dv.getUint16(e.lho + 28, true);
    const data = new Uint8Array(buf, start, e.csize);
    if (e.method === 0) return new Blob([data], { type: 'image/png' });
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Blob([await new Response(stream).arrayBuffer()], { type: 'image/png' });
  }
  const sizeOf = async blob => { const b = await createImageBitmap(blob); const s = b.width + 'x' + b.height; b.close && b.close(); return s; };

  // vários jars: blocos/itens do primeiro que tiver; mobs pela lista de caminhos (MC_PATHS)
  async function texturesFromJars(files, onProgress) {
    const jars = [];
    for (const f of files) { const buf = await f.arrayBuffer(); jars.push({ buf, list: listZip(buf) }); }
    const raw = {}, jobs = [];
    for (const j of jars) for (const [name, e] of j.list) {
      const m = /^assets\/minecraft\/textures\/((block|item)\/[a-z0-9_]+)\.png$/.exec(name);
      if (m && !(m[1] in raw)) { raw[m[1]] = null; jobs.push([m[1], j, e]); }
    }
    if (!jobs.length) throw new Error('Não achei texturas nesse arquivo. Escolha o .jar da versão (ex.: versions/1.21.4/1.21.4.jar).');
    let done = 0;
    await Promise.all(jobs.map(async ([k, j, e]) => { raw[k] = await readEntry(j.buf, e); if (++done % 200 === 0 && onProgress) onProgress(done / jobs.length); }));
    for (const [key, cands] of Object.entries(window.MC_PATHS || {})) {
      search: for (const cand of cands) {
        const [path, size] = cand.split('@');
        for (const j of jars) {
          const e = j.list.get('assets/minecraft/textures/' + path + '.png');
          if (!e) continue;
          const blob = await readEntry(j.buf, e);
          if (size && await sizeOf(blob) !== size) continue;
          raw[key] = blob; break search;
        }
      }
    }
    for (const k of Object.keys(raw)) if (!raw[k]) delete raw[k];
    return raw;
  }

  // Site publicado: baixa as texturas direto de um espelho público dos arquivos do jogo
  // (nada da Mojang fica no repositório; quem baixa é o navegador de quem usa).
  const MIRRORS = ['https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@{v}/assets/minecraft/textures/',
    'https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/{v}/assets/minecraft/textures/'];
  const NEW = '26.4', OLD = '1.20.1'; // OLD: mobs que mudaram de formato nas versões novas
  const ONLINE_TAG = 'online-' + NEW + '-3'; // mudar o número faz quem já visitou baixar de novo (ex.: mob novo)
  async function fetchTex(ver, path) {
    for (const m of MIRRORS) {
      try {
        const r = await fetch(m.replace('{v}', ver) + path + '.png');
        if (r.ok) return await r.blob();
        if (r.status === 404) return null; // não existe nessa versão: nem tenta o outro espelho
      } catch (e) { /* espelho fora do ar: tenta o próximo */ }
    }
    return null;
  }
  async function texturesOnline(onProgress) {
    const raw = {}, jobs = [];
    for (const k of PX.mcKeys()) jobs.push(async () => { raw[k] = await fetchTex(NEW, k) || await fetchTex(OLD, k); });
    for (const [key, cands] of Object.entries(window.MC_PATHS || {})) jobs.push(async () => {
      for (const cand of cands) {
        const [path, size] = cand.split('@');
        for (const ver of [OLD, NEW]) {
          const blob = await fetchTex(ver, path);
          if (blob && (!size || await sizeOf(blob) === size)) { raw[key] = blob; return; }
        }
      }
    });
    let next = 0, done = 0;
    const worker = async () => { while (next < jobs.length) { await jobs[next++](); if (onProgress) onProgress(++done / jobs.length); } };
    await Promise.all(Array.from({ length: 16 }, worker));
    for (const k of Object.keys(raw)) if (!raw[k]) delete raw[k];
    if (Object.keys(raw).length < 20) throw new Error('Não consegui baixar as texturas do Minecraft (sem internet?).');
    raw.__source = ONLINE_TAG;
    return raw;
  }

  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function save(raw) {
    try {
      const d = await db();
      await new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(raw, KEY); t.oncomplete = res; t.onerror = () => rej(t.error); });
    } catch (e) { console.warn('Não deu pra guardar as texturas:', e); }
  }
  async function load() {
    try {
      const d = await db();
      return await new Promise(res => { const r = d.transaction(STORE).objectStore(STORE).get(KEY); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
    } catch (e) { return null; }
  }
  async function forget() {
    try { const d = await db(); d.transaction(STORE, 'readwrite').objectStore(STORE).delete(KEY); } catch (e) { /* nada guardado */ }
  }
  return { texturesFromJars, texturesOnline, ONLINE_TAG, save, load, forget, supported: () => typeof DecompressionStream !== 'undefined' };
})();
