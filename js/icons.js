// Ícones da interface (traço simples, cor do texto). Usados no lugar de emojis, que mudam de cara em cada aparelho.
//   ICON('trash')            -> elemento <svg>
//   ICON.html('trash')       -> texto do <svg>, para innerHTML
//   <i data-icon="trash"></i> no HTML vira o ícone ao carregar a página
(function () {
  const P = {
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
    gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    pad: 'M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6L14 15h-4l-1 .6A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4zM7 10v4M5 12h4M16 11h.01M18 13h.01',
    close: 'M6 6l12 12M18 6L6 18',
    camera: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    folder: 'M3 6h6l2 2h10v11H3z',
    file: 'M6 3h9l4 4v14H6zM14 3v5h5',
    open: 'M3 6h6l2 2h8v3M3 6v13h15l3-8H7l-4 8',
    save: 'M5 3h12l3 3v15H4V3zM8 3v5h8V3M8 21v-7h8v7',
    download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
    film: 'M3 5h18v14H3zM3 9h18M7 5l2 4M12 5l2 4M17 5l2 4',
    image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9h.01',
    plus: 'M12 5v14M5 12h14',
    check: 'M5 12l5 5 9-10',
    pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
    eraser: 'M8 20h12M5 15l9-9 5 5-8 8H8zM9 11l5 5',
    bucket: 'M5 11l7-7 7 7-7 7zM5 11h14M20 15s2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 2-4 2-4z',
    picker: 'M15 4l5 5M13 6l5 5M16 9L7 18l-3 1 1-3 9-9',
    darken: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18',
    lighten: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
    help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01',
    move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
    rotate: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
    pose: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 7v7M12 14l-3 7M12 14l3 7M12 9l-5 3M12 9l5-2',
    cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
    sticker: 'M4 4h16v10l-6 6H4zM14 20v-6h6',
    dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01',
    loop: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
    back: 'M10 6l-6 6 6 6M4 12h16',
  };
  const NS = 'http://www.w3.org/2000/svg';
  const html = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
  function ICON(n) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[n] || ''); s.append(p);
    return s;
  }
  ICON.html = html;
  window.ICON = ICON;
  const fill = () => document.querySelectorAll('i[data-icon]').forEach(i => { i.outerHTML = html(i.dataset.icon); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();
