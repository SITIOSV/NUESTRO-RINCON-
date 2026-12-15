/* Final de la introducción: cada día un "te amo" distinto (40 textos) con una escena distinta (20 animaciones/colores).
   Se elige por la fecha (hora de El Salvador): el mismo día siempre sale igual, y cada día cambia. Sirve todo 2027. */
(() => {
  'use strict';
  const TEXTOS = [
    'Te amo, bebé', 'Te amo, Mey', 'Te amo, Meyby', 'Te amo, Bellalí', 'Hoy también te elijo, bebé', 'Eres mi lugar favorito', 'Contigo todo es hogar',
    'Gracias por existir, mi amor', 'Me enamoro de ti otra vez', 'Eres mi mejor casualidad', 'Mi corazón es tuyo, bebé', 'Qué suerte la mía: tú',
    'Te pienso desde que despierto', 'Contigo el mundo es más bonito', 'Eres mi razón de sonreír', 'Mi bella, mi reina, mi todo', 'Te amo más que ayer, menos que mañana',
    'Eres mi calma y mi locura', 'A tu lado me siento en casa', 'Te amo con el alma, bebé', 'Eres lo mejor que me ha pasado', 'Siempre vamos a estar juntos',
    'Tú y yo, para siempre', 'Mi día empieza en ti', 'Eres mi sueño hecho realidad', 'Cada día contigo es un regalo', 'No hay nadie como tú, Mey',
    'Gracias por tanto amor, Meyby', 'Te amo hasta el infinito, Bellalí', 'Eres mi persona favorita', 'Mi amor por ti no tiene final', 'Me haces mejor, bebé',
    'Hoy me acuerdo de lo mucho que te amo', 'Tu sonrisa es mi paz', 'Eres mi mundo entero', 'Te amo en todos mis idiomas', 'Donde tú estés, ahí quiero estar',
    'Mi corazón late por ti', 'Eres mi casualidad más bonita', 'Te amo, hoy y siempre, bebé',
    // — nuevos —
    'Cada día te elijo otra vez', 'Eres mi hogar, mi amor', 'Contigo aprendí lo que es amar', 'Mi lugar favorito del mundo es a tu lado',
    'Gracias por quedarte, Mey', 'Tú eres mi suerte, Meyby', 'Soy feliz porque existes, Bellalí', 'Me encanta quién soy contigo',
    'Mi parte favorita del día eres tú', 'Te amo en silencio y a gritos', 'Eres mi plan A, B y todo el abecedario', 'Qué bonito es quererte, bebé',
    'Tu abrazo es mi lugar seguro', 'Contigo hasta lo simple es mágico', 'Eres mi mañana más bonito', 'Contigo quiero todos mis años',
    'Mi amor por ti crece cada día', 'Eres lo que siempre soñé', 'Aquí estoy, hoy y siempre, mi reina', 'Mi corazón te reconoce en cualquier lugar'
  ];
  // 32 escenas (las 20 de siempre + 12 nuevas): movimiento + colores [pétalo, pétalo2, brillo, fondo1, fondo2]
  const ESCENAS = [
    { k: 'petalos', c: ['#ff4d6d', '#ff8fa3', '#ffd6e0', '#3b0a1c', '#14060d'] }, { k: 'petalos', c: ['#ffffff', '#ffe5ec', '#ffc2d1', '#2a1030', '#10061a'] },
    { k: 'corazones', c: ['#ff3b6b', '#ff7a9c', '#ffd1dc', '#2b0716', '#0d0409'] }, { k: 'corazones', c: ['#c77dff', '#e0aaff', '#f3d9ff', '#1a0b2e', '#0a0516'] },
    { k: 'burbujas', c: ['#9be7ff', '#c7f0ff', '#ffffff', '#06223a', '#030d1a'] }, { k: 'burbujas', c: ['#ffb3d9', '#ffd6ec', '#ffffff', '#2d0a24', '#12040f'] },
    { k: 'chispas', c: ['#ffd166', '#ffe9a8', '#fff6d6', '#2a1a05', '#0f0802'] }, { k: 'chispas', c: ['#7bffd4', '#b9ffe9', '#eafff8', '#04241c', '#020d0a'] },
    { k: 'confeti', c: ['#ff4d6d', '#ffd166', '#6ee7b7', '#2a0a1e', '#0e0409'] }, { k: 'confeti', c: ['#7aa2ff', '#ff9ecb', '#ffe066', '#0a1030', '#04061a'] },
    { k: 'mariposas', c: ['#ff9ecb', '#ffc2e0', '#fff0f7', '#2a0a26', '#10040f'] }, { k: 'mariposas', c: ['#7cc6ff', '#b9e0ff', '#f0f8ff', '#071c33', '#030b16'] },
    { k: 'nieve', c: ['#ffffff', '#e6f0ff', '#cfe0ff', '#0b1630', '#04081a'] }, { k: 'nieve', c: ['#ffe0ec', '#ffffff', '#ffc2d9', '#2b0c1c', '#12050c'] },
    { k: 'globos', c: ['#ff5d8f', '#ffb347', '#7bdff2', '#2c0b1e', '#10040b'] }, { k: 'globos', c: ['#b388ff', '#ff8ac1', '#fff1a8', '#1c0b30', '#0a0418'] },
    { k: 'luciernagas', c: ['#e8ff6b', '#f4ffb0', '#ffffff', '#0a1f10', '#030a05'] }, { k: 'luciernagas', c: ['#ffb36b', '#ffd9a8', '#fff3e0', '#2a1405', '#0f0702'] },
    { k: 'estrellas', c: ['#ffe066', '#fff3b0', '#ffffff', '#0b0f2e', '#03051a'] }, { k: 'estrellas', c: ['#ff9ecb', '#ffd6ec', '#ffffff', '#240a2e', '#0d0416'] },
    // — nuevas —
    { k: 'fuegos', c: ['#ff4d6d', '#ffd166', '#ffffff', '#14081f', '#05020b'] }, { k: 'fuegos', c: ['#7bffd4', '#7aa2ff', '#ffffff', '#061428', '#02060f'] },
    { k: 'cometas', c: ['#ffffff', '#ffd6ec', '#ff9ecb', '#120a2e', '#04030f'] }, { k: 'cometas', c: ['#fff3b0', '#ffe066', '#ffffff', '#0a1a33', '#030a16'] },
    { k: 'sakura', c: ['#ffc2d9', '#ffe1ec', '#ffffff', '#2a1020', '#10050c'] }, { k: 'sakura', c: ['#e0c3ff', '#f1e3ff', '#ffffff', '#1a1033', '#08051a'] },
    { k: 'notas', c: ['#ffd166', '#ffe9a8', '#ffffff', '#2b1305', '#0e0502'] }, { k: 'notas', c: ['#ff9ecb', '#ffc2e0', '#ffffff', '#2a0a26', '#10040f'] },
    { k: 'diamantes', c: ['#9be7ff', '#ffffff', '#d6b3ff', '#08142e', '#03071a'] }, { k: 'diamantes', c: ['#ffb3d9', '#ffffff', '#ffe1a8', '#2a0a1e', '#0f0409'] },
    { k: 'aurora', c: ['#5cffc0', '#7aa2ff', '#c77dff', '#050a1e', '#02040e'] }, { k: 'aurora', c: ['#ff7ab8', '#ffd166', '#7bdff2', '#12062a', '#05020f'] }
  ];
  const DAY = 86400000, START = Date.UTC(2026, 10, 11);
  const idx = (utc) => Math.max(0, Math.round((utc - START) / DAY));
  function elegir(utc) { const n = idx(utc); return { texto: TEXTOS[(n * 13 + 5) % TEXTOS.length], escena: ESCENAS[(n * 7 + Math.floor(n / 40)) % ESCENAS.length], n }; }

  function flowerSVG(c) {
    const p = c[0], p2 = c[1], ctr = c[2], leaf = '#2f8f55';
    let petals = ''; for (let i = 0; i < 8; i++) petals += '<ellipse cx="50" cy="26" rx="11" ry="20" fill="' + (i % 2 ? p2 : p) + '" transform="rotate(' + i * 45 + ' 50 50)" opacity=".95"/>';
    return '<svg viewBox="0 0 100 160" xmlns="http://www.w3.org/2000/svg"><path d="M50 78 C48 110 52 130 50 160" stroke="' + leaf + '" stroke-width="4" fill="none"/><path d="M50 118 C32 112 24 100 22 92 C38 94 48 104 50 118Z" fill="' + leaf + '"/><path d="M50 132 C68 126 76 114 78 106 C62 108 52 118 50 132Z" fill="' + leaf + '"/>' + petals + '<circle cx="50" cy="50" r="10" fill="' + ctr + '"/></svg>';
  }

  /* ---- Animaciones nuevas: fuegos artificiales, cometas y aurora ---- */
  function baseCanvas(cv) {
    const ctx = cv.getContext('2d'); if (!ctx) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1), o = { ctx, W: 0, H: 0 };
    o.fit = () => { o.W = cv.clientWidth; o.H = cv.clientHeight; cv.width = o.W * dpr; cv.height = o.H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; o.fit();
    return o;
  }
  const R = (a, b) => a + Math.random() * (b - a);
  function runFuegos(cv, esc, RM) {
    const B = baseCanvas(cv); if (!B) return () => {};
    const ctx = B.ctx, c = esc.c, sp = []; let raf = 0, alive = true, next = 0, last = performance.now();
    const launch = () => { const x = R(.15, .85) * B.W, y = R(.1, .48) * B.H, col = c[Math.floor(Math.random() * 3)], n = RM ? 18 : 48; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R(0, .25), v = R(50, 170); sp.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: R(.45, .85), col }); } };
    function frame(now) {
      if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, B.W, B.H);
      if (now > next) { launch(); next = now + R(400, 950); }
      ctx.lineCap = 'round';
      for (let i = sp.length - 1; i >= 0; i--) {
        const p = sp[i]; p.px = p.x; p.py = p.y; p.vy += 60 * dt; p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.dec * dt;
        if (p.life <= 0) { sp.splice(i, 1); continue; }
        ctx.globalAlpha = p.life; ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.shadowColor = p.col; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1; raf = requestAnimationFrame(frame);
    }
    if (RM) { launch(); launch(); sp.forEach((p) => { p.x += p.vx * .5; p.y += p.vy * .5; p.px = p.x - p.vx * .05; p.py = p.y - p.vy * .05; }); frame(performance.now() + 1); cancelAnimationFrame(raf); alive = false; } else raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }
  function runCometas(cv, esc, RM) {
    const B = baseCanvas(cv); if (!B) return () => {};
    const ctx = B.ctx, c = esc.c, stars = [], com = []; let raf = 0, alive = true, next = 0, last = performance.now();
    for (let i = 0; i < 70; i++) stars.push({ x: R(0, B.W), y: R(0, B.H), s: R(.5, 1.6), t: R(0, 6.28) });
    const spawn = () => { const sp = R(380, 620), a = R(2.5, 2.9); com.push({ x: R(.3, 1.1) * B.W, y: R(-.1, .35) * B.H, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, tail: R(.14, .26), col: c[Math.floor(Math.random() * 3)], life: 1 }); };
    function frame(now) {
      if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, B.W, B.H);
      stars.forEach((s) => { s.t += dt * 2; ctx.globalAlpha = .3 + .6 * Math.abs(Math.sin(s.t)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 6.28); ctx.fill(); });
      if (!RM && now > next) { spawn(); next = now + R(450, 1100); }
      for (let i = com.length - 1; i >= 0; i--) {
        const m = com[i]; m.x += m.vx * dt; m.y += m.vy * dt; if (m.x < -200 || m.y > B.H + 200) { com.splice(i, 1); continue; }
        const tx = m.x - m.vx * m.tail, ty = m.y - m.vy * m.tail, g = ctx.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, m.col); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.shadowColor = m.col; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(m.x, m.y, 2.8, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1; raf = requestAnimationFrame(frame);
    }
    if (RM) { spawn(); com[0].x = B.W * .7; com[0].y = B.H * .25; frame(performance.now()); cancelAnimationFrame(raf); alive = false; } else raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }
  function runAurora(cv, esc, RM) {
    const B = baseCanvas(cv); if (!B) return () => {};
    const ctx = B.ctx, c = esc.c; let raf = 0, alive = true;
    const stars = Array.from({ length: 50 }, () => ({ x: R(0, B.W), y: R(0, B.H * .6), s: R(.4, 1.3), t: R(0, 6.28) }));
    function frame(now) {
      if (!alive) return; ctx.clearRect(0, 0, B.W, B.H);
      stars.forEach((s) => { ctx.globalAlpha = .3 + .6 * Math.abs(Math.sin(s.t + now / 900)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 6.28); ctx.fill(); });
      ctx.globalCompositeOperation = 'lighter';
      for (let l = 0; l < 3; l++) {
        const g = ctx.createLinearGradient(0, B.H * .05, 0, B.H * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.35, c[l]); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g;
        for (let x = 0; x < B.W; x += 6) {
          const w = Math.sin(x * .006 + now * .00035 * (l + 1) + l * 2) + .5 * Math.sin(x * .017 - now * .0006 + l);
          ctx.globalAlpha = .17 + .09 * Math.sin(x * .02 + now * .0008 + l); ctx.fillRect(x, B.H * (.12 + .08 * l) + w * B.H * .07, 6, B.H * .5);
        }
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; raf = requestAnimationFrame(frame);
    }
    if (RM) { frame(4000); cancelAnimationFrame(raf); alive = false; } else raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }

  /* partículas en canvas */
  function runCanvas(cv, esc, RM) {
    if (esc.k === 'fuegos') return runFuegos(cv, esc, RM);
    if (esc.k === 'cometas') return runCometas(cv, esc, RM);
    if (esc.k === 'aurora') return runAurora(cv, esc, RM);
    const ctx = cv.getContext('2d'); if (!ctx) return () => {};
    const dpr = Math.min(2, window.devicePixelRatio || 1); let W = 0, H = 0;
    const fit = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; fit();
    const c = esc.c, k = esc.k, N = RM ? 14 : (k === 'chispas' || k === 'estrellas' ? 70 : 46), P = [];
    const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
    const rise = k === 'notas' || k === 'corazones' || k === 'burbujas' || k === 'globos' || k === 'mariposas' || k === 'luciernagas';
    const mk = (init) => ({ x: rnd(0, W), y: init ? rnd(0, H) : (rise ? H + 30 : -30), s: rnd(6, k === 'globos' ? 26 : 16), v: rnd(.4, 1.6), a: rnd(0, 6.28), w: rnd(.5, 2), col: pick([c[0], c[1], c[2]]), t: rnd(0, 6.28) });
    for (let i = 0; i < N; i++) P.push(mk(true));
    let raf = 0, alive = true;
    const heart = (x, y, s) => { ctx.beginPath(); ctx.moveTo(x, y + s * .35); ctx.bezierCurveTo(x, y - s * .2, x - s, y - s * .2, x - s, y + s * .35); ctx.bezierCurveTo(x - s, y + s * .8, x, y + s * .9, x, y + s * 1.2); ctx.bezierCurveTo(x, y + s * .9, x + s, y + s * .8, x + s, y + s * .35); ctx.bezierCurveTo(x + s, y - s * .2, x, y - s * .2, x, y + s * .35); ctx.fill(); };
    const star = (x, y, s) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s, a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); };
    function frame() {
      if (!alive) return; ctx.clearRect(0, 0, W, H);
      for (const p of P) {
        p.t += .03 * p.w; p.a += .02 * p.w;
        if (rise) { p.y -= p.v; p.x += Math.sin(p.t) * .6; if (p.y < -40) Object.assign(p, mk(false)); } else { p.y += p.v * (k === 'nieve' ? .8 : 1.2); p.x += Math.sin(p.t) * (k === 'nieve' ? .4 : 1); if (p.y > H + 30) Object.assign(p, mk(false)); }
        ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = p.col; ctx.strokeStyle = p.col;
        if (k === 'petalos') { ctx.rotate(p.a); ctx.globalAlpha = .9; ctx.beginPath(); ctx.ellipse(0, 0, p.s * .45, p.s, 0, 0, 6.28); ctx.fill(); }
        else if (k === 'corazones') { ctx.globalAlpha = .85; heart(0, 0, p.s * .8); }
        else if (k === 'burbujas') { ctx.globalAlpha = .55; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.28); ctx.stroke(); ctx.globalAlpha = .2; ctx.fill(); }
        else if (k === 'chispas') { ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(p.t * 2)); ctx.beginPath(); ctx.arc(0, 0, p.s * .22, 0, 6.28); ctx.fill(); }
        else if (k === 'confeti') { ctx.rotate(p.a); ctx.fillRect(-p.s * .4, -p.s * .2, p.s * .8, p.s * .4); }
        else if (k === 'mariposas') { ctx.globalAlpha = .85; const f = Math.abs(Math.sin(p.t * 4)); ctx.beginPath(); ctx.ellipse(-p.s * .5, 0, p.s * .6 * (.3 + f), p.s * .5, -.5, 0, 6.28); ctx.ellipse(p.s * .5, 0, p.s * .6 * (.3 + f), p.s * .5, .5, 0, 6.28); ctx.fill(); }
        else if (k === 'nieve') { ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(0, 0, p.s * .3, 0, 6.28); ctx.fill(); }
        else if (k === 'globos') { ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(0, 0, p.s * .8, p.s, 0, 0, 6.28); ctx.fill(); ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(0, p.s); ctx.lineTo(Math.sin(p.t) * 4, p.s * 2.6); ctx.stroke(); }
        else if (k === 'luciernagas') { ctx.globalAlpha = .3 + .7 * Math.abs(Math.sin(p.t * 1.5)); ctx.shadowColor = p.col; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(0, 0, p.s * .3, 0, 6.28); ctx.fill(); }
        else if (k === 'estrellas') { ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(p.t * 2)); ctx.rotate(p.a * .3); star(0, 0, p.s * .6); }
        else if (k === 'sakura') { ctx.rotate(p.a); ctx.globalAlpha = .9; for (let j = 0; j < 5; j++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(0, -p.s * .35, p.s * .2, p.s * .36, 0, 0, 6.28); ctx.fill(); } }
        else if (k === 'notas') { ctx.globalAlpha = .85; ctx.font = Math.round(p.s * 1.7) + 'px serif'; ctx.fillText(p.w > 1.25 ? '♪' : '♫', 0, 0); }
        else if (k === 'diamantes') { ctx.rotate(p.a * .5); ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(p.t * 2)); ctx.beginPath(); ctx.moveTo(0, -p.s * .7); ctx.lineTo(p.s * .45, 0); ctx.lineTo(0, p.s * .7); ctx.lineTo(-p.s * .45, 0); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    }
    if (RM) { frame(); cancelAnimationFrame(raf); alive = false; } else frame();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }

  let actx = null;
  function campana(utc) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; actx = actx || new AC(); if (actx.state !== 'running') return;
      let pr = {}; try { pr = JSON.parse(localStorage.getItem('hub_pref') || '{}'); } catch (e) {} if (pr.sonido === false || window.HB_FX_OFF) return;
      const base = [523.25, 587.33, 659.25, 698.46, 783.99][idx(utc) % 5], notas = [1, 1.25, 1.5, 2];
      notas.forEach((m, i) => { const t = actx.currentTime + i * .16, o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = base * m; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 1.2); });
    } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate([20, 60, 20, 60, 40]); } catch (e) {}
  }

  /* Muestra el final. Devuelve una promesa que se cumple cuando termina (o al tocar). */
  function play(utc, host, opts) {
    opts = opts || {}; const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const e = elegir(utc), c = e.escena.c;
    const el = document.createElement('div'); el.className = 'fin-wrap';
    el.style.background = 'radial-gradient(ellipse at 50% 30%, ' + c[3] + ' 0%, ' + c[4] + ' 75%)';
    el.innerHTML = '<canvas class="fin-cv"></canvas><div class="fin-fl l">' + flowerSVG(c) + '</div><div class="fin-fl m">' + flowerSVG([c[1], c[0], c[2]]) + '</div><div class="fin-fl r">' + flowerSVG(c) + '</div><div class="fin-tx"><span class="fin-t"></span><small>Nuestro rincón · ' + (opts.fechaTxt || '') + '</small></div>';
    el.querySelector('.fin-t').textContent = e.texto; el.style.setProperty('--fin-glow', c[0]);
    (host || document.body).appendChild(el);
    const stop = runCanvas(el.querySelector('.fin-cv'), e.escena, RM);
    requestAnimationFrame(() => el.classList.add('on')); campana(utc);
    return new Promise((res) => {
      let done = false; const end = () => { if (done) return; done = true; el.classList.remove('on'); el.classList.add('out'); setTimeout(() => { stop(); el.remove(); res(); }, 900); };
      el.addEventListener('click', end); setTimeout(end, opts.ms || 6500);
    });
  }
  window.Finale = { play, elegir, TEXTOS, ESCENAS, idx };
})();
