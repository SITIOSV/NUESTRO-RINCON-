/* Sonido, vibración y efectos táctiles de "Nuestro rincón".
   Todo se sintetiza con WebAudio (sin archivos). Se apaga desde Ajustes (Sonido / Vibración / Animaciones)
   o por completo desde el panel admin (función "Sonido, vibración y toques"). */
(() => {
  'use strict';
  const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const prefs = () => { try { return Object.assign({ sonido: true, vib: true, anim: true }, JSON.parse(localStorage.getItem('hub_pref') || '{}')); } catch (e) { return { sonido: true, vib: true, anim: true }; } };
  let ctx = null;
  const off = () => window.HB_FX_OFF === true;
  const ac = () => {
    if (ctx) return ctx;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); } catch (e) {}
    return ctx;
  };
  const wake = () => { const c = ac(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} } };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, wake, { passive: true, capture: true }));

  function tone(freq, dur, o) {
    o = o || {};
    if (off() || !prefs().sonido) return;
    const c = ac(); if (!c || c.state !== 'running') return;
    try {
      const t0 = c.currentTime + (o.at || 0), os = c.createOscillator(), g = c.createGain();
      os.type = o.type || 'sine'; os.frequency.setValueAtTime(freq, t0);
      if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
      const v = (o.vol == null ? 0.05 : o.vol);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      os.connect(g); g.connect(c.destination); os.start(t0); os.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  function noise(dur, vol) {
    if (off() || !prefs().sonido) return;
    const c = ac(); if (!c || c.state !== 'running') return;
    try {
      const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'highpass'; f.frequency.value = 1800; g.gain.value = vol || 0.03;
      s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination); s.start();
    } catch (e) {}
  }
  function vibe(p) {
    if (off() || !prefs().vib || !navigator.vibrate) return;
    try { navigator.vibrate(p || 10); } catch (e) {}
  }
  const FX = {
    tap() { tone(880, 0.05, { type: 'triangle', to: 620, vol: 0.035 }); vibe(8); },
    on() { tone(520, 0.07, { type: 'sine', vol: 0.05 }); tone(780, 0.1, { type: 'sine', at: 0.06, vol: 0.05 }); vibe([10, 30, 14]); },
    off() { tone(700, 0.07, { type: 'sine', vol: 0.045 }); tone(460, 0.1, { type: 'sine', at: 0.06, vol: 0.04 }); vibe(12); },
    ok() { tone(660, 0.1, { vol: 0.05 }); tone(880, 0.1, { at: 0.09, vol: 0.05 }); tone(1175, 0.2, { at: 0.18, vol: 0.05 }); vibe([12, 40, 12, 40, 24]); },
    err() { tone(220, 0.16, { type: 'square', vol: 0.035 }); tone(180, 0.2, { type: 'square', at: 0.14, vol: 0.035 }); vibe([40, 40, 40]); },
    open() { noise(0.18, 0.035); tone(523, 0.18, { at: 0.12, vol: 0.04 }); tone(784, 0.3, { at: 0.24, vol: 0.04 }); vibe([14, 50, 20]); },
    heart() { tone(392, 0.09, { type: 'sine', vol: 0.06 }); tone(588, 0.16, { type: 'sine', at: 0.1, vol: 0.06 }); vibe([18, 60, 18]); },
    page() { noise(0.09, 0.02); vibe(6); },
    lock() { tone(300, 0.08, { type: 'triangle', vol: 0.05 }); vibe(30); },
    /* v17 · sonidos nuevos */
    ventana() { noise(0.12, 0.03); tone(659, 0.16, { at: 0.08, vol: 0.04 }); tone(988, 0.2, { at: 0.2, vol: 0.04 }); tone(1319, 0.5, { at: 0.34, vol: 0.035 }); tone(1976, 0.6, { at: 0.34, vol: 0.012 }); vibe([14, 40, 14, 40, 20]); },
    capsula() { tone(220, 0.35, { type: 'triangle', to: 330, vol: 0.05 }); tone(440, 0.3, { at: 0.25, vol: 0.04 }); tone(659, 0.5, { at: 0.5, vol: 0.04 }); vibe([20, 60, 26]); },
    sobre() { noise(0.22, 0.04); tone(587, 0.12, { at: 0.16, vol: 0.035 }); tone(880, 0.3, { at: 0.26, vol: 0.035 }); vibe([12, 40, 16]); },
    pagina(g) {
      if (g === 'rec') { tone(523, 0.14, { vol: 0.03 }); tone(659, 0.2, { at: 0.08, vol: 0.03 }); }
      else if (g === 'sor') { tone(1047, 0.1, { vol: 0.03 }); tone(1568, 0.3, { at: 0.07, vol: 0.025 }); tone(2093, 0.4, { at: 0.07, vol: 0.008 }); }
      else { tone(440, 0.12, { type: 'triangle', vol: 0.03 }); tone(587, 0.16, { at: 0.07, type: 'triangle', vol: 0.028 }); }
      vibe(8);
    },
    /* saludo de bienvenida: un arpegio suave que cambia con el mes */
    saludo(mes) {
      const base = [392, 415, 440, 466, 494, 523, 554, 587, 622, 659, 698, 740][Math.max(0, Math.min(11, (mes || 1) - 1))];
      [1, 1.25, 1.5, 2].forEach((r, i) => tone(base * r, 0.9, { at: i * 0.16, vol: 0.03 }));
      tone(base * 3, 1.2, { at: 0.5, vol: 0.008 });
    },
    burst(x, y) {
      if (RM || !prefs().anim || off()) return;
      for (let i = 0; i < 6; i++) {
        const e = document.createElement('i'); e.className = 'fx-heart'; e.textContent = i % 2 ? '♥' : '❤';
        const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.5, d = 40 + Math.random() * 36;
        e.style.left = x + 'px'; e.style.top = y + 'px';
        e.style.setProperty('--dx', Math.cos(a) * d + 'px'); e.style.setProperty('--dy', Math.sin(a) * d - 24 + 'px');
        document.body.appendChild(e); setTimeout(() => e.remove(), 900);
      }
    }
  };
  window.FX = FX;

  /* Toque en cualquier botón: efecto de onda + sonido + vibración suave */
  const SEL = '.hb-btn,.hb-item,.hb-chk,.hb-ib,.hb-tab,.hb-ev,.hb-ph,.ad-tile,.ad-tab,#hb-tabbar a,#hb-tabbar button,.hb-nav a,.hb-nav-link,.home-quick-item,.home-group-links a';
  document.addEventListener('pointerdown', (e) => {
    const t = e.target.closest && e.target.closest(SEL); if (!t || t.disabled) return;
    if (!RM && prefs().anim && !off()) {
      const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 1.6, sp = document.createElement('span');
      sp.className = 'fx-rip'; sp.style.width = sp.style.height = s + 'px';
      sp.style.left = (e.clientX - r.left - s / 2) + 'px'; sp.style.top = (e.clientY - r.top - s / 2) + 'px';
      if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
      t.style.overflow = t.style.overflow || 'hidden';
      t.appendChild(sp); setTimeout(() => sp.remove(), 600);
    }
    if (t.getAttribute('role') === 'switch') return;   // los interruptores suenan al cambiar
    const a = t.closest && t.closest('a[href]'), h = a ? (a.getAttribute('href') || '') : '';
    if (/^(cartas|fechas|index)\.html|^\.?\/?$/.test(h)) FX.pagina('dia');
    else if (/^(fotos|lugares|linea|favoritos)\.html/.test(h)) FX.pagina('rec');
    else if (/^(regalo|adviento|capsulas|metas|musica|retro|resumen)\.html/.test(h)) FX.pagina('sor');
    else FX.tap();
  }, { capture: true, passive: true });
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[role="switch"]'); if (!t) return;
    setTimeout(() => { (t.getAttribute('aria-checked') === 'true' || t.classList.contains('on')) ? FX.off() : FX.on(); }, 0);
  }, true);
})();
