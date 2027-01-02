/* Nuevas animaciones de inicio (se suman al calendario en perspectiva, que se conserva).
   Las usa intro.js: cada estilo recibe un contenedor y un contexto { utc, dia, mes, anio, RM, fin, chime, tono }
   y debe llamar a ctx.fin() cuando termina (entonces aparece el "te amo" del día de variedad.js).
   Estilos: sobre · cortina · constelacion · faro · lluvia */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const fechaHtml = (c) => '<span class="ia-d">' + c.dia + '</span><span class="ia-m">' + c.mes + '</span><span class="ia-y">' + c.anio + '</span>';

  /* Control de tiempos: todo lo programado se cancela con stop() (al saltar la intro). */
  function timers() {
    const L = [];
    return { at: (ms, fn) => { L.push(setTimeout(fn, ms)); }, clear: () => { L.forEach(clearTimeout); L.length = 0; } };
  }

  /* ---------- 1) SOBRE QUE SE ABRE ---------- */
  function sobre(host, c) {
    const T = timers();
    host.classList.add('ia-sobre');
    host.innerHTML =
      '<div class="ia-glow"></div><div class="ia-env"><div class="ia-env-back"></div>' +
      '<div class="ia-letter"><div class="ia-letter-in"><small>Para ti, mi amor</small><div class="ia-date">' + fechaHtml(c) + '</div><i>♥</i></div></div>' +
      '<div class="ia-env-front"></div><div class="ia-flap"></div>' +
      '<div class="ia-seal"><svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div></div>';
    const env = host.querySelector('.ia-env');
    if (c.RM) { env.classList.add('open', 'out'); T.at(1500, c.fin); return { stop: T.clear }; }
    T.at(200, () => env.classList.add('in'));
    T.at(1500, () => { env.classList.add('crack'); c.tono(300, .08, 'triangle'); });
    T.at(1900, () => { env.classList.add('open'); c.tono(520, .16); });
    T.at(2900, () => { env.classList.add('out'); c.chime(); });
    T.at(5300, c.fin);
    return { stop: T.clear };
  }

  /* ---------- 2) CORTINA DE TEATRO ---------- */
  function cortina(host, c) {
    const T = timers();
    host.classList.add('ia-cortina');
    let hearts = ''; for (let i = 0; i < 14; i++) hearts += '<i style="left:' + Math.round(rnd(4, 96)) + '%;animation-delay:' + rnd(0, 4).toFixed(2) + 's;font-size:' + Math.round(rnd(12, 30)) + 'px">♥</i>';
    host.innerHTML = '<div class="ia-stage"><div class="ia-spot"></div><div class="ia-hearts">' + hearts + '</div>' +
      '<div class="ia-bill"><small>Nuestro rincón presenta</small><div class="ia-date">' + fechaHtml(c) + '</div></div></div>' +
      '<div class="ia-cur l"></div><div class="ia-cur r"></div><div class="ia-valance"></div>';
    if (c.RM) { host.classList.add('open'); T.at(1500, c.fin); return { stop: T.clear }; }
    T.at(900, () => { host.classList.add('open'); c.tono(196, .5, 'sawtooth', .02); });
    T.at(2800, () => c.chime());
    T.at(5600, c.fin);
    return { stop: T.clear };
  }

  /* ---------- 3) CONSTELACIÓN EN FORMA DE CORAZÓN ---------- */
  function constelacion(host, c) {
    const T = timers();
    host.classList.add('ia-const');
    const cv = el('canvas', 'ia-cv'), tx = el('div', 'ia-bill', '<small>Una estrella para cada día contigo</small><div class="ia-date">' + fechaHtml(c) + '</div>');
    host.appendChild(cv); host.appendChild(tx);
    const ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, alive = true;
    const fit = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit();
    const N = 46, S = Math.min(W, H) * 0.027, cx = W / 2, cy = H * 0.42;
    const heart = (t) => ({ x: cx + S * 16 * Math.pow(Math.sin(t), 3), y: cy - S * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) });
    const stars = [];
    for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, g = heart(t); stars.push({ gx: g.x, gy: g.y, x: rnd(0, W), y: rnd(0, H), s: rnd(1, 2.4), ph: rnd(0, 6.28), d: i * 55 }); }
    const bg = []; for (let i = 0; i < 90; i++) bg.push({ x: rnd(0, W), y: rnd(0, H), s: rnd(.4, 1.4), ph: rnd(0, 6.28) });
    const t0 = performance.now(), TRAVEL = 2600, LINE = 4200;
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    function frame(now) {
      if (!alive) return;
      const el_ = now - t0; ctx.clearRect(0, 0, W, H);
      bg.forEach((b) => { ctx.globalAlpha = .25 + .5 * Math.abs(Math.sin(b.ph + el_ / 700)); ctx.fillStyle = '#cfe0ff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.s, 0, 6.28); ctx.fill(); });
      const pos = stars.map((s) => { const k = c.RM ? 1 : Math.max(0, Math.min(1, (el_ - 500 - s.d) / TRAVEL)), e = ease(k); return { x: s.x + (s.gx - s.x) * e, y: s.y + (s.gy - s.y) * e, k }; });
      const lk = c.RM ? 1 : Math.max(0, Math.min(1, (el_ - TRAVEL - 800) / (LINE - TRAVEL)));
      if (lk > 0) {
        ctx.globalAlpha = .75; ctx.strokeStyle = '#ffb3d1'; ctx.lineWidth = 1.4; ctx.shadowColor = '#ff7aa8'; ctx.shadowBlur = 10;
        const upto = Math.floor(lk * N); ctx.beginPath(); ctx.moveTo(pos[0].x, pos[0].y);
        for (let i = 1; i <= upto && i <= N; i++) ctx.lineTo(pos[i % N].x, pos[i % N].y);
        ctx.stroke(); ctx.shadowBlur = 0;
      }
      stars.forEach((s, i) => {
        const p = pos[i], tw = .6 + .4 * Math.sin(s.ph + el_ / 260), r = s.s * (1.4 + (lk > 0 ? .8 * tw : 0));
        ctx.globalAlpha = Math.min(1, p.k * 2) * (.7 + .3 * tw); ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff9ec0'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.28); ctx.fill();
      });
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    const onResize = () => fit(); window.addEventListener('resize', onResize);
    T.at(c.RM ? 100 : 4300, () => tx.classList.add('show'));
    if (!c.RM) { T.at(3300, () => c.tono(660, .2)); T.at(4300, () => c.chime()); }
    T.at(c.RM ? 1600 : 7000, c.fin);
    return { stop: () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); T.clear(); } };
  }

  /* ---------- 4) FARO DE LUZ ---------- */
  function faro(host, c) {
    const T = timers();
    host.classList.add('ia-faro');
    let st = ''; for (let i = 0; i < 40; i++) st += '<i style="left:' + rnd(0, 100).toFixed(1) + '%;top:' + rnd(0, 62).toFixed(1) + '%;animation-delay:' + rnd(0, 3).toFixed(2) + 's"></i>';
    host.innerHTML = '<div class="ia-sky">' + st + '</div><div class="ia-beam"></div>' +
      '<svg class="ia-tower" viewBox="0 0 60 150" aria-hidden="true"><path d="M20 150 L26 40 H34 L40 150Z" fill="#f4e8e2"/><path d="M23 100 L24.5 76 H35.5 L37 100Z M22 60 L23 44 H37 L38 60Z" fill="#c9304f"/><rect x="22" y="30" width="16" height="12" fill="#ffe9a8"/><path d="M19 30 H41 L30 14Z" fill="#8a1a35"/><circle cx="30" cy="36" r="4" fill="#fff"/></svg>' +
      '<div class="ia-sea"><svg viewBox="0 0 400 40" preserveAspectRatio="none"><path d="M0 20 Q50 0 100 20 T200 20 T300 20 T400 20 V40 H0Z" fill="#0a2b4a"/></svg><svg viewBox="0 0 400 40" preserveAspectRatio="none" class="b"><path d="M0 24 Q50 6 100 24 T200 24 T300 24 T400 24 V40 H0Z" fill="#06203a"/></svg></div>' +
      '<div class="ia-bill"><small>Hay una luz que siempre me trae a ti</small><div class="ia-date">' + fechaHtml(c) + '</div></div>';
    const bill = host.querySelector('.ia-bill');
    T.at(c.RM ? 100 : 2200, () => bill.classList.add('show'));
    if (!c.RM) { T.at(2200, () => c.tono(392, .3)); T.at(3400, () => c.chime()); }
    T.at(c.RM ? 1600 : 5800, c.fin);
    return { stop: T.clear };
  }

  /* ---------- 5) LLUVIA DE CARTAS ---------- */
  function lluvia(host, c) {
    const T = timers();
    host.classList.add('ia-lluvia');
    const cv = el('canvas', 'ia-cv'), tx = el('div', 'ia-bill', '<small>Cada día, una carta para ti</small><div class="ia-date">' + fechaHtml(c) + '</div>');
    host.appendChild(cv); host.appendChild(tx);
    const ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, alive = true;
    const fit = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit();
    const COL = ['#ffe3ec', '#ffc2d4', '#fff1d6', '#ffd6e8'], P = [], n = c.RM ? 14 : (W < 700 ? 34 : 56);
    const mk = (init) => ({ x: rnd(0, W), y: init ? rnd(-H, H) : rnd(-80, -20), s: rnd(14, 30), v: rnd(60, 150), a: rnd(0, 6.28), w: rnd(-1.2, 1.2), sw: rnd(.6, 1.6), ph: rnd(0, 6.28), col: COL[Math.floor(Math.random() * COL.length)], heart: Math.random() < .3 });
    for (let i = 0; i < n; i++) P.push(mk(true));
    const env = (s, col) => {
      ctx.fillStyle = col; ctx.fillRect(-s, -s * .65, s * 2, s * 1.3);
      ctx.strokeStyle = 'rgba(160,40,80,.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(-s, -s * .65, s * 2, s * 1.3);
      ctx.beginPath(); ctx.moveTo(-s, -s * .65); ctx.lineTo(0, s * .12); ctx.lineTo(s, -s * .65); ctx.stroke();
      ctx.fillStyle = '#d6104a'; ctx.beginPath(); ctx.arc(0, s * .12, s * .2, 0, 6.28); ctx.fill();
    };
    const hrt = (s) => { ctx.beginPath(); ctx.moveTo(0, s * .35); ctx.bezierCurveTo(0, -s * .2, -s, -s * .2, -s, s * .35); ctx.bezierCurveTo(-s, s * .8, 0, s * .9, 0, s * 1.2); ctx.bezierCurveTo(0, s * .9, s, s * .8, s, s * .35); ctx.bezierCurveTo(s, -s * .2, 0, -s * .2, 0, s * .35); ctx.fill(); };
    let last = performance.now();
    function frame(now) {
      if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, W, H);
      for (const p of P) {
        p.y += p.v * dt; p.a += p.w * dt; p.ph += p.sw * dt; p.x += Math.sin(p.ph) * 18 * dt;
        if (p.y > H + 50) Object.assign(p, mk(false));
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.a) * .6); ctx.globalAlpha = .9;
        if (p.heart) { ctx.fillStyle = '#ff4d7d'; hrt(p.s * .5); } else env(p.s * .5, p.col);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    }
    if (c.RM) { frame(performance.now()); cancelAnimationFrame(raf); alive = false; } else raf = requestAnimationFrame(frame);
    const onResize = () => fit(); window.addEventListener('resize', onResize);
    T.at(c.RM ? 100 : 1800, () => tx.classList.add('show'));
    if (!c.RM) { T.at(1800, () => c.tono(587, .2)); T.at(3000, () => c.chime()); }
    T.at(c.RM ? 1600 : 5600, c.fin);
    return { stop: () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); T.clear(); } };
  }

  /* ---------- 6) CAJA DE MÚSICA ---------- */
  function cajamusica(host, c) {
    const T = timers();
    host.classList.add('ia-caja');
    host.innerHTML = '<div class="ia-glow"></div><div class="ia-box"><div class="ia-lid"></div><div class="ia-boxb"><div class="ia-dancer">♥</div></div></div><div class="ia-notes"></div>' +
      '<div class="ia-bill"><small>Una melodía solo para ti</small><div class="ia-date">' + fechaHtml(c) + '</div></div>';
    const box = host.querySelector('.ia-box'), bill = host.querySelector('.ia-bill'), nt = host.querySelector('.ia-notes');
    const MEL = [523, 659, 784, 659, 698, 880, 784, 659, 587, 698, 659, 523];
    if (c.RM) { box.classList.add('open'); bill.classList.add('show'); T.at(1500, c.fin); return { stop: T.clear }; }
    T.at(700, () => { box.classList.add('open'); c.tono(200, .25, 'triangle', .04); });
    MEL.forEach((f, i) => T.at(1500 + i * 330, () => { c.tono(f, .9, 'sine', .05); c.tono(f * 2, .5, 'sine', .015); const n = el('i', '', i % 3 ? '♪' : '♫'); n.style.left = (38 + Math.random() * 24) + '%'; nt.appendChild(n); setTimeout(() => n.remove(), 2600); }));
    T.at(3200, () => bill.classList.add('show'));
    T.at(5800, () => c.chime());
    T.at(6600, c.fin);
    return { stop: T.clear };
  }

  /* ---------- 7) GLOBO DE NIEVE ---------- */
  function globo(host, c) {
    const T = timers();
    host.classList.add('ia-globo');
    let fl = ''; for (let i = 0; i < 48; i++) fl += '<i style="left:' + rnd(4, 96).toFixed(1) + '%;animation-duration:' + rnd(3.2, 6.5).toFixed(1) + 's;animation-delay:-' + rnd(0, 6).toFixed(1) + 's;font-size:' + Math.round(rnd(7, 15)) + 'px">' + (i % 5 ? '•' : '❄') + '</i>';
    host.innerHTML = '<div class="ia-glow"></div><div class="ia-gl"><div class="ia-gl-in"><div class="ia-snow">' + fl + '</div><div class="ia-gl-t"><div class="ia-date">' + fechaHtml(c) + '</div></div></div><div class="ia-gl-sh"></div></div><div class="ia-gl-base"></div>' +
      '<div class="ia-bill"><small>Un mundo chiquito, solo nuestro</small></div>';
    const g = host.querySelector('.ia-gl'), bill = host.querySelector('.ia-bill');
    if (c.RM) { g.classList.add('calm'); bill.classList.add('show'); T.at(1500, c.fin); return { stop: T.clear }; }
    T.at(600, () => g.classList.add('shake'));
    [700, 850, 1000, 1150, 1300, 1450].forEach((m) => T.at(m, () => c.tono(rnd(900, 1500), .05, 'triangle', .02)));
    T.at(2200, () => { g.classList.remove('shake'); g.classList.add('calm'); c.chime(); });
    [2400, 2750, 3100, 3600].forEach((m, i) => T.at(m, () => c.tono([784, 988, 1175, 1568][i], 1.1, 'sine', .035)));
    T.at(3400, () => bill.classList.add('show'));
    T.at(6600, c.fin);
    return { stop: T.clear };
  }

  /* Hasta 3 fotos al azar de Drive (y de la carpeta fotos/). Se empiezan a traer al abrir la página,
     así ya están listas cuando llega la polaroid. */
  const API = 'https://script.google.com/macros/s/AKfycbzim9NIUvePX36k1ejl9iBMWE8pl_A9PJi4XyF6OlsGNWv8XNpnMDrqFRkb0utQ9dxhPg/exec';
  const FOTOS = [], oyentes = [];
  const agregar = (url) => { if (url && FOTOS.length < 3 && FOTOS.indexOf(url) < 0) { FOTOS.push(url); oyentes.forEach((f) => f(url, FOTOS.length - 1)); } };
  const mezcla = (a) => a.sort(() => Math.random() - .5);
  const pedir = (q) => fetch(API + '?' + new URLSearchParams(Object.assign({ _: Date.now() }, q)), { redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer' }).then((r) => r.json());
  const abrirDb = () => new Promise((res) => {
    try { const r = indexedDB.open('hub_fotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); }
  });
  const leer = (db, id) => new Promise((res) => { try { const q = db.transaction('f', 'readonly').objectStore('f').get(id); q.onsuccess = () => res(q.result && q.result.d); q.onerror = () => res(null); } catch (e) { res(null); } });
  async function deDrive() {
    let lista = [];
    try { lista = (JSON.parse(localStorage.getItem('hub_v1') || '{}').fotos) || []; } catch (e) {}
    if (!lista.length) { const j = await pedir({ action: 'hub' }); lista = (j && j.fotos) || []; }
    const ids = mezcla(lista.filter((f) => /^drive_/.test(f.archivo)).map((f) => f.miniatura || f.archivo.slice(6))).slice(0, 3);
    const db = await abrirDb();
    await Promise.all(ids.map(async (id) => {
      let d = db && await leer(db, id);
      if (!d) {
        const j = await pedir({ action: 'foto_drive', id }); d = j && j.ok && j.data;
        if (d && db && d.length < 450000) { try { db.transaction('f', 'readwrite').objectStore('f').put({ d, t: Date.now() }, id); } catch (e) {} }
      }
      agregar(d);
    }));
  }
  deDrive().catch(() => {});
  fetch('fotos/lista.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).then((j) => mezcla((Array.isArray(j) ? j : j.fotos || []).slice()).slice(0, 3).forEach((n) => agregar('fotos/' + encodeURIComponent(n)))).catch(() => {});

  /* ---------- 8) POLAROID ---------- */
  function polaroid(host, c) {
    const T = timers();
    host.classList.add('ia-pola');
    host.innerHTML = '<div class="ia-glow"></div><div class="ia-flashw"></div><div class="ia-pc"><div class="ia-pf"><div class="ia-pimg"><span>♥</span></div><div class="ia-pcap"><b>' + c.dia + ' de ' + c.mes + ' de ' + c.anio + '</b><small>tú y yo</small></div></div></div>' +
      '<div class="ia-bill"><small>Un momento más para guardar</small></div>';
    const pc = host.querySelector('.ia-pc'), bill = host.querySelector('.ia-bill'), fw = host.querySelector('.ia-flashw');
    const marco = host.querySelector('.ia-pimg');
    let vivo = true, vista = 0, acabado = false;
    const terminar = () => { if (vivo && !acabado) { acabado = true; c.fin(); } };
    const poner = (url, n) => {
      const im = new Image(); im.alt = '';
      im.onload = () => {
        if (!vivo) return;
        marco.classList.add('con');
        const ver = () => { marco.querySelectorAll('img').forEach((x) => x.classList.remove('on')); im.classList.add('on'); };
        if (!vista) { vista = Date.now(); ver(); } else T.at(n * 1300, ver);
      };
      im.onerror = () => im.remove();
      marco.appendChild(im); im.src = url;
    };
    FOTOS.forEach(poner); oyentes.push(poner);
    /* Termina a los 6 s si ya hay foto; si Drive tarda, la espera (máximo 12 s). */
    const revisar = () => { if (vista && Date.now() - vista > 2500) terminar(); else T.at(300, revisar); };
    const parar = () => { vivo = false; const k = oyentes.indexOf(poner); if (k >= 0) oyentes.splice(k, 1); T.clear(); };
    if (c.RM) { pc.classList.add('in', 'dev'); bill.classList.add('show'); T.at(3000, terminar); return { stop: parar }; }
    T.at(500, () => { fw.classList.add('go'); c.tono(1400, .04, 'square', .02); c.tono(700, .06, 'square', .02); });
    T.at(700, () => { pc.classList.add('in'); c.tono(300, .35, 'sawtooth', .015); });
    T.at(1500, () => { pc.classList.add('dev'); });
    T.at(3400, () => { bill.classList.add('show'); c.chime(); });
    T.at(6000, revisar);
    T.at(12000, terminar);
    return { stop: parar };
  }

  /* ---------- 9) LATIDO ---------- */
  function latido(host, c) {
    const T = timers();
    host.classList.add('ia-lat');
    host.innerHTML = '<div class="ia-ring"></div><div class="ia-ring r2"></div><svg class="ia-ecg" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 H120 L135 40 L145 10 L158 70 L170 40 H215 L225 40 L232 28 L240 40 H400" fill="none" stroke="#ff4d7d" stroke-width="2.2" stroke-linejoin="round" pathLength="1"/></svg>' +
      '<div class="ia-hrt">♥</div><div class="ia-bill"><small>Mi corazón late por ti</small><div class="ia-date">' + fechaHtml(c) + '</div></div>';
    const h = host.querySelector('.ia-hrt'), ecg = host.querySelector('.ia-ecg'), bill = host.querySelector('.ia-bill');
    if (c.RM) { h.classList.add('show'); bill.classList.add('show'); T.at(1500, c.fin); return { stop: T.clear }; }
    const thump = () => { c.tono(70, .22, 'sine', .12); c.tono(52, .3, 'sine', .1); setTimeout(() => c.tono(64, .2, 'sine', .08), 150); };
    T.at(300, () => ecg.classList.add('go'));
    T.at(2400, () => { ecg.classList.add('off'); h.classList.add('show'); thump(); });
    T.at(3200, thump); T.at(4000, thump);
    T.at(3400, () => bill.classList.add('show'));
    T.at(4700, () => c.chime());
    T.at(6300, c.fin);
    return { stop: T.clear };
  }

  window.IntroStyles = { sobre, cortina, constelacion, faro, lluvia, cajamusica, globo, polaroid, latido };
  window.IntroStyles.lista = ['calendario', 'sobre', 'cortina', 'constelacion', 'faro', 'lluvia', 'cajamusica', 'globo', 'polaroid', 'latido'];
})();