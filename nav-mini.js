/* Nuestro Rincón · mini menú para páginas con escena propia (regalo): mismos accesos e insignias que la barra principal. */
(function () {
  'use strict';
  if (window.__navMini) return; window.__navMini = true;
  var PAGES = [['index.html', '🏠', 'Inicio', ''], ['cartas.html', '💌', 'Cartas', 'cartas'], ['fotos.html', '🖼️', 'Fotos', 'fotos'], ['lugares.html', '📍', 'Lugares', 'lugares'], ['fechas.html', '📅', 'Fechas', ''], ['adviento.html', '🎄', 'Adviento', 'adviento'], ['resumen.html', '✨', 'Nuestro año', 'resumen']];
  if (!window.HBFecha || window.HBFecha.ymd().slice(5, 7) !== '12') { var mes = new Date(Date.now() - 216e5).getUTCMonth(); if (mes !== 11) PAGES = PAGES.filter(function (x) { return x[3] !== 'adviento'; }); }
  var nb = {}; try { var j = JSON.parse(localStorage.getItem('hub_nb') || 'null'); var hoy = window.HBFecha ? window.HBFecha.ymd() : ''; if (j && j.d === hoy) nb = j.v || {}; } catch (e) {}
  var css = '#nm-b{position:fixed;left:.8rem;bottom:.8rem;z-index:50;width:2.8rem;height:2.8rem;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.45);color:#fff;font-size:1.2rem;cursor:pointer;backdrop-filter:blur(6px)}' +
    '#nm-p{position:fixed;left:.8rem;bottom:4.2rem;z-index:50;display:none;flex-direction:column;gap:.2rem;min-width:11rem;padding:.5rem;border-radius:14px;background:rgba(20,10,20,.88);border:1px solid rgba(255,255,255,.25);backdrop-filter:blur(10px)}' +
    '#nm-p.on{display:flex}#nm-p a{display:flex;align-items:center;gap:.5rem;padding:.5rem .6rem;border-radius:9px;color:#fff;text-decoration:none;font:600 .92rem system-ui,sans-serif}#nm-p a:hover,#nm-p a:focus-visible{background:rgba(255,255,255,.14);outline:0}' +
    '#nm-p i{margin-left:auto;width:.6rem;height:.6rem;border-radius:50%;background:#ff4d6d;box-shadow:0 0 0 3px rgba(255,77,109,.3)}#nm-b i{position:absolute;top:.2rem;right:.2rem;width:.65rem;height:.65rem;border-radius:50%;background:#ff4d6d}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var any = PAGES.some(function (p) { return p[3] && nb[p[3]]; });
  var b = document.createElement('button'); b.id = 'nm-b'; b.type = 'button'; b.setAttribute('aria-label', 'Menú'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '☰' + (any ? '<i></i>' : '');
  var p = document.createElement('nav'); p.id = 'nm-p'; p.setAttribute('aria-label', 'Secciones');
  p.innerHTML = PAGES.map(function (x) { return '<a href="' + x[0] + '"><span aria-hidden="true">' + x[1] + '</span>' + x[2] + (x[3] && nb[x[3]] ? '<i></i>' : '') + '</a>'; }).join('');
  b.onclick = function () { var on = p.classList.toggle('on'); b.setAttribute('aria-expanded', String(on)); };
  document.addEventListener('click', function (e) { if (!p.contains(e.target) && e.target !== b) { p.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); } });
  document.body.appendChild(p); document.body.appendChild(b);
})();
