/* =====================================================================
   NUESTRO RINCÓN · EXTRAS DEL REGALO
   ---------------------------------------------------------------------
   Todo lo nuevo se SUMA a lo que ya existía:
   · 10 temas de color (el vino clásico original sigue incluido).
   · Aurora de fondo + partículas ambientales que cambian cada día.
   · Nuevos inicios: un preludio breve antes de la intro del calendario.
   · Botón 🎨 para que ella elija el color que quiera.
   No toca la escena 3D, ni las cartas, ni el calendario: solo añade capas.
   ===================================================================== */
(() => {
  'use strict';

  const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const DAY = 86400000;
  const START = Date.UTC(2026, 10, 11);
  const $ = (id) => document.getElementById(id);

  function todayUTC() {
    try {
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date()).split('-').map(Number);
      return Date.UTC(p[0], p[1] - 1, p[2]);
    } catch (e) {
      const d = new Date(Date.now() - 6 * 3600 * 1000);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
  }
  const dayIndex = Math.max(0, Math.round((todayUTC() - START) / DAY));

  /* ---------------------------------------------------------------------
     TEMAS · el primero es el original; los demás son nuevos
  --------------------------------------------------------------------- */
  const TEMAS = [
    { id: 'vino', name: 'Vino clásico', accent: '#f7e29c', accent2: '#ff7aa8', glow: 'rgba(255,110,150,.55)', bg1: '#190611', bg2: '#09050a', a: 'rgba(128,0,32,.82)', b: 'rgba(255,182,193,.11)', c: 'rgba(212,175,55,.08)', parts: ['#ff9ecb', '#ffd6ec', '#f7e29c'] },
    { id: 'aurora', name: 'Aurora boreal', accent: '#b9ffe9', accent2: '#6ee7ff', glow: 'rgba(110,255,230,.55)', bg1: '#061a1a', bg2: '#030a0a', a: 'rgba(0,100,100,.72)', b: 'rgba(120,255,220,.12)', c: 'rgba(100,190,255,.1)', parts: ['#9ff0e2', '#9fc6ff', '#ffffff'] },
    { id: 'dorado', name: 'Reina dorada', accent: '#ffe8a8', accent2: '#ffb347', glow: 'rgba(255,200,90,.55)', bg1: '#1e1204', bg2: '#0a0602', a: 'rgba(130,80,0,.72)', b: 'rgba(255,220,140,.12)', c: 'rgba(255,180,80,.1)', parts: ['#ffd166', '#fff3b0', '#ffffff'] },
    { id: 'oceano', name: 'Océano', accent: '#bfe6ff', accent2: '#4a9fff', glow: 'rgba(100,180,255,.55)', bg1: '#041626', bg2: '#020814', a: 'rgba(0,60,120,.75)', b: 'rgba(150,220,255,.12)', c: 'rgba(70,140,255,.1)', parts: ['#9be7ff', '#c7f0ff', '#ffffff'] },
    { id: 'lavanda', name: 'Lavanda', accent: '#e6d3ff', accent2: '#b388ff', glow: 'rgba(190,140,255,.55)', bg1: '#150a24', bg2: '#08030f', a: 'rgba(90,30,120,.72)', b: 'rgba(220,190,255,.12)', c: 'rgba(170,120,255,.1)', parts: ['#c7a0ff', '#e6d3ff', '#ffffff'] },
    { id: 'medianoche', name: 'Medianoche', accent: '#dfe8ff', accent2: '#8aa8ff', glow: 'rgba(140,170,255,.55)', bg1: '#080c1e', bg2: '#03040c', a: 'rgba(20,30,90,.8)', b: 'rgba(180,200,255,.12)', c: 'rgba(120,150,255,.1)', parts: ['#9fb8ff', '#dfe8ff', '#ffffff'] },
    { id: 'cerezo', name: 'Cerezo', accent: '#ffd6ec', accent2: '#ff7ac8', glow: 'rgba(255,120,200,.55)', bg1: '#24081a', bg2: '#0d030a', a: 'rgba(150,0,80,.72)', b: 'rgba(255,200,230,.12)', c: 'rgba(255,120,200,.1)', parts: ['#ffa8dc', '#ffd6ec', '#ffffff'] },
    { id: 'primavera', name: 'Primavera', accent: '#d8ffe8', accent2: '#6ee7a8', glow: 'rgba(120,255,180,.55)', bg1: '#081a10', bg2: '#030a05', a: 'rgba(0,100,50,.68)', b: 'rgba(190,255,220,.12)', c: 'rgba(120,255,180,.1)', parts: ['#cfffe4', '#9ff0b0', '#ffffff'] },
    { id: 'fuego', name: 'Fuego de amor', accent: '#ffe0c2', accent2: '#ff8a4a', glow: 'rgba(255,140,70,.6)', bg1: '#210d05', bg2: '#0a0402', a: 'rgba(150,40,0,.75)', b: 'rgba(255,210,170,.12)', c: 'rgba(255,150,80,.1)', parts: ['#ffc58a', '#ff8a4a', '#fff3e0'] },
    { id: 'cielo', name: 'Mi cielo', accent: '#eaf4ff', accent2: '#8ab8ff', glow: 'rgba(150,200,255,.55)', bg1: '#0a1428', bg2: '#03060f', a: 'rgba(30,70,140,.72)', b: 'rgba(220,235,255,.12)', c: 'rgba(140,190,255,.1)', parts: ['#cfe0ff', '#ffffff', '#9fc6ff'] }
  ];
  const KINDS = ['petalos', 'estrellas', 'plumas', 'luciernagas', 'confeti', 'burbujas', 'orbes', 'corazones', 'escarcha', 'destellos'];
  // Colores del regalo 3D por tema (se aplican con RegaloTint, definido en regalo-escena.js).
  const GIFT_COLORS = {
    vino: { box: '#d6104a', ribbon: '#a88a1e' },
    aurora: { box: '#0f7f7a', ribbon: '#b9ffe9' },
    dorado: { box: '#b8860b', ribbon: '#ffe08a' },
    oceano: { box: '#1f5fa8', ribbon: '#9fd0ff' },
    lavanda: { box: '#6a3a9e', ribbon: '#d8b8ff' },
    medianoche: { box: '#1a2a5e', ribbon: '#8aa8ff' },
    cerezo: { box: '#c0448a', ribbon: '#ffd6ec' },
    primavera: { box: '#2f8f5a', ribbon: '#d8ffe8' },
    fuego: { box: '#b03a10', ribbon: '#ffc27a' },
    cielo: { box: '#3a6ed8', ribbon: '#eaf4ff' }
  };

  let themeIdx = 0;
  let temaI = null;
  function readManual() {
    try {
      const raw = localStorage.getItem('rk_tema');
      if (raw !== null) { const v = Number(raw); if (Number.isInteger(v) && v >= 0 && v < TEMAS.length) return v; }
    } catch (e) {}
    return -1;
  }
  const manual = readManual();
  themeIdx = manual >= 0 ? manual : (dayIndex % TEMAS.length);

  function applyTheme(i, save) {
    themeIdx = ((i % TEMAS.length) + TEMAS.length) % TEMAS.length;
    const t = TEMAS[themeIdx], st = document.documentElement.style;
    st.setProperty('--rk-accent', t.accent);
    st.setProperty('--rk-accent-2', t.accent2);
    st.setProperty('--rk-glow', t.glow);
    st.setProperty('--rk-bg-1', t.bg1);
    st.setProperty('--rk-bg-2', t.bg2);
    st.setProperty('--rk-a', t.a);
    st.setProperty('--rk-b', t.b);
    st.setProperty('--rk-c', t.c);
    document.documentElement.dataset.tema = t.id;
    if (window.RegaloTint) window.RegaloTint(GIFT_COLORS[t.id]);
    if (save) { try { localStorage.setItem('rk_tema', String(themeIdx)); } catch (e) {} }
    const b = $('btn-tema');
    if (b) { b.setAttribute('title', 'Color: ' + t.name); b.setAttribute('aria-label', 'Cambiar color (ahora ' + t.name + ')'); }
  }

  /* ---------------------------------------------------------------------
     AURORA DE FONDO
  --------------------------------------------------------------------- */
  function buildAurora() {
    if ($('rk-aurora')) return;
    const el = document.createElement('div');
    el.id = 'rk-aurora'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(el);
  }

  /* ---------------------------------------------------------------------
     PARTÍCULAS AMBIENTALES
  --------------------------------------------------------------------- */
  let pRAF = 0, pStop = null;
  function stopParticles() { cancelAnimationFrame(pRAF); if (pStop) { pStop(); pStop = null; } }
  function startParticles() {
    stopParticles();
    if (RM) return;
    let cv = $('rk-particles');
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'rk-particles'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0;
    const fit = () => { W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit();
    window.addEventListener('resize', fit);
    pStop = () => window.removeEventListener('resize', fit);

    const kind = KINDS[themeIdx % KINDS.length];
    const colors = TEMAS[themeIdx].parts;
    const rise = kind === 'orbes' || kind === 'luciernagas' || kind === 'burbujas' || kind === 'corazones';
    const N = innerWidth < 700 ? 18 : 32;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = () => colors[Math.floor(Math.random() * colors.length)];
    const mk = (init) => ({ x: rnd(0, W), y: init ? rnd(0, H) : (rise ? H + 30 : -30), s: rnd(3, kind === 'confeti' ? 13 : 9), v: rnd(8, 26), sw: rnd(8, 26), ph: rnd(0, 6.28), r: rnd(0, 6.28), vr: rnd(-.8, .8), col: pick(), a: rnd(.25, .72) });
    let P = Array.from({ length: N }, () => mk(true));
    let last = performance.now();
    const heart = (s) => { ctx.beginPath(); ctx.moveTo(0, s * .4); ctx.bezierCurveTo(-s, -s * .5, -s * .4, -s, 0, -s * .3); ctx.bezierCurveTo(s * .4, -s, s, -s * .5, 0, s * .4); ctx.fill(); };
    const star = (s) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .42 : s, a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); };
    const frame = (now) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of P) {
        p.ph += dt; p.r += p.vr * dt;
        if (rise) { p.y -= p.v * dt; p.x += Math.sin(p.ph) * p.sw * dt; if (p.y < -40) Object.assign(p, mk(false)); }
        else { p.y += p.v * dt * (kind === 'plumas' ? .55 : 1); p.x += Math.sin(p.ph) * p.sw * dt; if (p.y > H + 40) Object.assign(p, mk(false)); }
        const x = p.x + Math.sin(p.ph) * p.sw; 
        ctx.save(); ctx.translate(x, p.y); ctx.rotate(p.r); ctx.globalAlpha = p.a; ctx.fillStyle = p.col; ctx.strokeStyle = p.col;
        if (kind === 'petalos') { ctx.beginPath(); ctx.ellipse(0, 0, p.s * .42, p.s, 0, 0, 6.28); ctx.fill(); }
        else if (kind === 'estrellas' || kind === 'destellos') { ctx.shadowColor = p.col; ctx.shadowBlur = 10; star(p.s * .7); }
        else if (kind === 'plumas') { ctx.beginPath(); ctx.ellipse(0, 0, p.s * .32, p.s * .9, 0, 0, 6.28); ctx.fill(); ctx.globalAlpha = .6; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(0, -p.s * .7); ctx.lineTo(0, p.s * .7); ctx.stroke(); }
        else if (kind === 'luciernagas' || kind === 'orbes') { ctx.globalAlpha = p.a * (.35 + .65 * Math.abs(Math.sin(p.ph * 1.8))); ctx.shadowColor = p.col; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(0, 0, p.s * .3, 0, 6.28); ctx.fill(); }
        else if (kind === 'confeti') { ctx.fillRect(-p.s * .35, -p.s * .2, p.s * .7, p.s * .4); }
        else if (kind === 'burbujas') { ctx.globalAlpha = p.a * .6; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.28); ctx.stroke(); }
        else if (kind === 'corazones') { heart(p.s * .75); }
        else if (kind === 'escarcha') { ctx.lineWidth = 1.2; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(-Math.cos(a) * p.s * .7, -Math.sin(a) * p.s * .7); ctx.lineTo(Math.cos(a) * p.s * .7, Math.sin(a) * p.s * .7); ctx.stroke(); } }
        ctx.restore();
      }
      pRAF = requestAnimationFrame(frame);
    };
    pRAF = requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------------
     NUEVOS INICIOS · PRELUDIO
     Se muestra una vez por sesión, justo antes de la intro del calendario.
  --------------------------------------------------------------------- */
  const PRE_VARIANTS = ['petalos', 'estrellas', 'amanecer', 'plumas'];
  const PRE_TEXT = [
    ['Hola, mi amor', 'Hoy también te elijo'],
    ['Eres mi lugar favorito', 'Mi corazón te reconoce'],
    ['Buenos días, mi vida', 'Cada día contigo es un regalo'],
    ['Eres mi casualidad más bonita', 'Te amo, hoy y siempre'],
    ['Mi persona favorita', 'Contigo todo es hogar'],
    ['Te pienso desde que despierto', 'Eres mi sueño despierto'],
    ['Mi reina hermosa', 'Gracias por existir'],
    ['Eres mi calma', 'A tu lado me siento en casa']
  ];
  function prelude() {
    if (RM) return Promise.resolve();
    try { if (sessionStorage.getItem('rk_prelude') === '1') return Promise.resolve(); sessionStorage.setItem('rk_prelude', '1'); } catch (e) {}
    const v = PRE_VARIANTS[dayIndex % PRE_VARIANTS.length];
    const tx = PRE_TEXT[dayIndex % PRE_TEXT.length];
    return new Promise((res) => {
      const el = document.createElement('div');
      el.id = 'rk-prelude'; el.className = 'v-' + v; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="rk-pre-core"></div><div class="rk-pre-halo"></div><div class="rk-pre-parts"></div>' +
        '<div class="rk-pre-txt"><b></b><small>Nuestro rincón</small></div>';
      el.querySelector('b').textContent = tx[0];
      el.querySelector('small').textContent = tx[1] || 'Nuestro rincón';
      const host = el.querySelector('.rk-pre-parts');
      const n = innerWidth < 700 ? 20 : 34;
      for (let i = 0; i < n; i++) {
        const s = document.createElement('i');
        s.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
        s.style.setProperty('--s', (4 + Math.random() * 10).toFixed(1) + 'px');
        s.style.setProperty('--d', (2.4 + Math.random() * 2.4).toFixed(2) + 's');
        s.style.setProperty('--dl', (Math.random() * 1.8).toFixed(2) + 's');
        s.style.setProperty('--drift', (Math.random() * 18 - 9).toFixed(1) + 'vw');
        s.style.setProperty('--rot', (180 + Math.random() * 360).toFixed(0) + 'deg');
        host.appendChild(s);
      }
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('on'));
      let done = false;
      const end = () => {
        if (done) return; done = true;
        el.classList.add('out');
        setTimeout(() => { el.remove(); res(); }, 860);
      };
      el.addEventListener('click', end, { passive: true });
      window.addEventListener('keydown', end, { once: true });
      setTimeout(end, 3000);
    });
  }

  /* ---------------------------------------------------------------------
     ARRANQUE
  --------------------------------------------------------------------- */
  function init() {
    applyTheme(themeIdx, false);
    buildAurora();
    startParticles();
    const btn = $('btn-tema');
    if (btn) btn.addEventListener('click', () => {
      applyTheme(themeIdx + 1, true);
      startParticles();
      btn.animate && btn.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    });
  }

  window.RegaloExtras = {
    prelude,
    theme: () => TEMAS[themeIdx],
    nextTheme: () => { applyTheme(themeIdx + 1, true); startParticles(); },
    themes: TEMAS
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
