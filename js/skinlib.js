// Biblioteca de skins compartilhada entre o editor de skins, o GsThumb e o GsAnim.
// Fica no localStorage do navegador (mesma origem), então o que se salva num editor aparece nos outros.
const SkinLib = (() => {
  const KEY = 'gsmaker.skins';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const write = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } };
  const uid = () => 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return {
    list: read,
    get: id => read().find(s => s.id === id) || null,
    // salva uma skin nova (ou troca a que tem o mesmo id); devolve o registro ou null se o armazenamento encheu
    save(name, data, slim, id) {
      const list = read(), rec = { id: id || uid(), name: name || 'Skin', data, slim: !!slim, t: Date.now() };
      const i = list.findIndex(s => s.id === rec.id);
      if (i >= 0) list[i] = rec; else list.unshift(rec);
      return write(list) ? rec : null;
    },
    remove(id) { write(read().filter(s => s.id !== id)); },
    rename(id, name) { const l = read(), s = l.find(x => x.id === id); if (s) { s.name = name; write(l); } },
  };
})();
