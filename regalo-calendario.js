/* =========================================================================
   ACTUALIZACIÓN 12/12
   Módulo independiente: calendario cinematográfico, bloqueo del 12/12 con
   consulta periódica a Google Apps Script, bloque "HABILITAR 12" en el panel,
   acceso al panel con 3 pulsaciones del botón de música y la carta final.
   Se comunica con el código original solo a través de window.__EXP (puente)
   y expone window.Romance12 (ganchos). No toca el estado interno del original.
   ========================================================================= */
(() => {
  'use strict';

  /* ---------------------------------------------------------------------
     CONFIGURACIÓN — lo único que debes editar aquí
     Pega la URL de la aplicación web de Apps Script (termina en /exec).
     No es un secreto: la seguridad la da la clave que valida el servidor.
     Si queda vacía, el 12/12 permanece BLOQUEADO (falla de forma segura).
  --------------------------------------------------------------------- */
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzim9NIUvePX36k1ejl9iBMWE8pl_A9PJi4XyF6OlsGNWv8XNpnMDrqFRkb0utQ9dxhPg/exec';

  const POLL_MS = 12000;        // consulta mientras el 12 sigue bloqueado
  const POLL_MAX_MS = 60000;    // tope del retroceso cuando no hay conexión
  const REQ_TIMEOUT_MS = 9000;
  const MUSIC_GAP_MS = 1500;    // máximo entre pulsaciones para contar las 3
  const LOCK_TEXT = 'Espera un poquito... todavía falta algo. ❤️';

  const $ = (id) => document.getElementById(id);
  const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const DAY_MS = 86400000;
  const MONTHS_UP = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* --- Fechas (puente con el original; con respaldo propio) --- */
  const EXP = () => window.__EXP || null;
  function fallbackToday() {
    if (window.HBFecha) return window.HBFecha.todayUTC();
    try {
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number);
      return Date.UTC(p[0], p[1] - 1, p[2]);
    } catch (e) { const d = new Date(Date.now() - 6 * 3600 * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
  }
  const startUTC = () => (EXP() ? EXP().START_UTC : Date.UTC(2026, 10, 11));
  const lastUTC = () => (EXP() ? EXP().LAST_UTC : Date.UTC(2026, 11, 12));
  const todayUTC = () => (EXP() ? EXP().todayES() : fallbackToday());
  /* ¿Hoy corresponde a la carta final (12/12 o posterior)? */
  const isSpecialDay = () => todayUTC() >= lastUTC();
  /* El bloqueo con candado solo vive el propio 12/12. Del 13/12 en adelante la carta del 12 es un RECUERDO
     (se abre desde el botón 💝 o el historial) y el regalo sigue con las cartas diarias. */
  const isLockDay = () => todayUTC() === lastUTC();

  /* ---------------------------------------------------------------------
     Estado del 12 (en memoria: se conserva si se pierde la conexión)
  --------------------------------------------------------------------- */
  const S = { habilitado: null, mensaje: LOCK_TEXT, actualizado: '', offline: false, unlockShown: false, sitioBloqueado: false };
  let cartaCache = null;

  async function api(method, params, body) {
    if (!APPS_SCRIPT_URL) { const e = new Error('sin-url'); e.code = 'sin-url'; throw e; }
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), REQ_TIMEOUT_MS);
    try {
      let url = APPS_SCRIPT_URL;
      const init = { method, signal: ctrl.signal, redirect: 'follow', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' };
      if (method === 'GET') {
        url += (url.includes('?') ? '&' : '?') + new URLSearchParams(Object.assign({ _: Date.now() }, params)).toString();
      } else {
        // text/plain evita la petición previa (preflight) que Apps Script no soporta
        init.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
        init.body = JSON.stringify(body);
      }
      const res = await fetch(url, init);
      if (!res.ok) { const e = new Error('http-' + res.status); e.code = 'http'; throw e; }
      let json;
      try { json = await res.json(); } catch (e) { const er = new Error('json'); er.code = 'json'; throw er; }
      return json;
    } finally { clearTimeout(to); }
  }

  /* ---------------------------------------------------------------------
     Aviso breve
  --------------------------------------------------------------------- */
  let toastT = null;
  function toast(msg, ms = 2800) {
    const el = $('r12-toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
  }

  /* La intro del calendario vive en intro.js y se comparte con index.html.
     Aquí solo queda el estado del 12/12 y el panel. */

  /* =====================================================================
     2) BLOQUEO DEL 12/12 + consulta periódica
  ===================================================================== */
  const lockEl = () => $('lock12');
  function showLock() {
    const el = lockEl(); if (!el) return;
    $('lk-msg').textContent = S.mensaje || LOCK_TEXT;
    el.classList.remove('opening'); el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
  }
  function setSub(txt) { const s = $('lk-sub'); if (s) s.textContent = txt || ''; }

  function unlockAnimated() {
    const el = lockEl();
    if (!el || !el.classList.contains('on')) return;
    const introBusy = !!(window.IntroCal && window.IntroCal.isActive());
    if (introBusy || RM) {            // nadie lo vio bloqueado (o movimiento reducido): sin ceremonia
      el.classList.remove('on', 'opening'); el.setAttribute('aria-hidden', 'true'); return;
    }
    const E = EXP(); if (E && E.chime) { try { E.chime(); } catch (e) {} }
    el.classList.add('opening');
    setSub('');
    setTimeout(() => { el.classList.remove('on', 'opening'); el.setAttribute('aria-hidden', 'true'); }, 2500);
  }

  function applyEstado(j) {
    if (!j || j.ok !== true || typeof j.habilitado_12 !== 'boolean') { const e = new Error('formato'); e.code = 'json'; throw e; }
    const was = S.habilitado;
    S.habilitado = j.habilitado_12;
    if (typeof j.mensaje_bloqueo === 'string' && j.mensaje_bloqueo.trim()) S.mensaje = j.mensaje_bloqueo.trim().slice(0, 160);
    if (typeof j.actualizado === 'string') S.actualizado = j.actualizado;
    if (typeof j.sitio_bloqueado === 'boolean') setSiteBlock(blk(j));
    S.offline = false;
    if (isLockDay()) {
      if (S.habilitado) { stopPolling(); unlockAnimated(); }
      else { if (was === true) cartaCache = null; showLock(); setSub(''); startPolling(); }
    }
    renderAdminBox();
  }

  let pollT = null, backoff = 0, polling = false;
  async function pollOnce() {
    if (document.hidden) return;
    try { applyEstado(await api('GET', { action: 'estado' })); backoff = 0; }
    catch (e) {
      S.offline = true;
      backoff = Math.min(backoff ? backoff * 2 : POLL_MS, POLL_MAX_MS);
      if (isLockDay() && !S.habilitado) setSub(e && e.code === 'sin-url' ? '' : 'Sin conexión · reintentando…');
      renderAdminBox();
    }
    if (polling) schedule();
  }
  function schedule() { clearTimeout(pollT); pollT = setTimeout(pollOnce, (backoff || POLL_MS) + Math.random() * 1500); }
  function startPolling() { if (polling) return; polling = true; schedule(); }
  function stopPolling() { polling = false; clearTimeout(pollT); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && polling) { clearTimeout(pollT); pollOnce(); } });
  window.addEventListener('online', () => { if (polling) { backoff = 0; clearTimeout(pollT); pollOnce(); } });


  /* =====================================================================
     BLOQUEO TOTAL DEL SITIO (STOP SITE) — estado en la nube
  ===================================================================== */
  /* bloqueo del sitio completo o solo de esta página (regalo) */
  function blk(j) { S.sbReason = j.sitio_bloqueado ? 'sitio' : ((j.paginas_bloqueadas || []).indexOf('regalo') >= 0 ? 'pagina' : ''); return !!S.sbReason; }
  function setSiteBlock(on) {
    S.sitioBloqueado = !!on;
    const el = $('site-block'); if (!el) return;
    el.classList.toggle('on', S.sitioBloqueado);
    el.setAttribute('aria-hidden', S.sitioBloqueado ? 'false' : 'true');
    document.documentElement.style.overflow = S.sitioBloqueado ? 'hidden' : '';
  }
  let sbMode = null, sbBusy = false, siteT = null;
  function sbOpen(mode) {
    sbMode = mode; $('sb-q').textContent = mode === 'start' ? 'Contraseña para reactivar el sitio' : 'Contraseña para detener el sitio';
    $('sb-err').textContent = ''; $('sb-key').value = ''; $('sb-pass').classList.add('on');
    setTimeout(() => $('sb-key').focus(), 50);
  }
  function sbClose() { $('sb-pass').classList.remove('on'); sbMode = null; $('sb-key').value = ''; }
  async function sbSubmit(e) {
    e.preventDefault(); if (sbBusy || !sbMode) return;
    const clave = $('sb-key').value; if (!clave) return;
    sbBusy = true; $('sb-err').textContent = 'Enviando…';
    try {
      const j = await (window.HBusy ? HBusy.run('Aplicando el cambio…', () => api('POST', null, (sbMode === 'start' && S.sbReason === 'pagina') ? { action: 'bloqueo_set', alcance: 'pagina', pagina: 'regalo', bloquear: false, clave } : { action: sbMode === 'start' ? 'start_site' : 'stop_site', clave })) : api('POST', null, (sbMode === 'start' && S.sbReason === 'pagina') ? { action: 'bloqueo_set', alcance: 'pagina', pagina: 'regalo', bloquear: false, clave } : { action: sbMode === 'start' ? 'start_site' : 'stop_site', clave }));
      if (j && j.ok === true) { setSiteBlock(blk(j)); sbClose(); if (!j.sitio_bloqueado) toast('Sitio reactivado'); else toast('Orden enviada a la Nube.'); }
      else $('sb-err').textContent = (j && ERR_TXT[j.error]) || 'No se pudo completar.';
    } catch (err) { $('sb-err').textContent = 'Sin conexión. No se cambió nada.'; }
    sbBusy = false; $('sb-key').value = '';
  }
  async function siteCheck() {
    clearTimeout(siteT);
    if (!document.hidden && APPS_SCRIPT_URL) {
      try { const j = await api('GET', { action: 'estado' }); if (j && j.ok === true && typeof j.sitio_bloqueado === 'boolean') setSiteBlock(blk(j)); } catch (e) {}
    }
    siteT = setTimeout(siteCheck, 15000 + Math.random() * 3000);
  }
  function initSiteBlock() {
    $('sb-form').addEventListener('submit', sbSubmit);
    $('sb-no').addEventListener('click', sbClose);
    $('sb-icon').addEventListener('dblclick', () => sbOpen('start'));
    let tap = 0;   // doble toque en móvil
    $('sb-icon').addEventListener('touchend', (e) => { const n = Date.now(); if (n - tap < 450) { e.preventDefault(); sbOpen('start'); } tap = n; });
    const b = $('admin-stop-site'); if (b) b.addEventListener('click', () => sbOpen('stop'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) siteCheck(); });
    window.addEventListener('online', siteCheck);
    siteCheck();
  }

  function initLock() {
    if (!isLockDay()) {               // los demás días no hay nada que bloquear
      if (isSpecialDay() && APPS_SCRIPT_URL) pollOnce();   // después del 12/12: una sola consulta, para saber si el recuerdo está habilitado
      return;
    }
    showLock();                       // por defecto BLOQUEADO hasta que el servidor confirme lo contrario
    if (!APPS_SCRIPT_URL) return;
    startPolling(); pollOnce();
  }

  /* =====================================================================
     3) PANEL: bloque HABILITAR 12
  ===================================================================== */
  let pendingAction = null;     // 'habilitar' | 'bloquear'
  let busy = false;

  function renderAdminBox() {
    const box = $('r12-box'); if (!box || box.hidden) return;
    const st = S.habilitado === true ? 'on' : S.habilitado === false ? 'off' : 'unknown';
    box.dataset.st = st;
    const label = $('r12-state'), btn = $('r12-btn'), note = $('r12-note');
    if (!APPS_SCRIPT_URL) {
      label.textContent = '12 · sin servidor'; btn.textContent = 'SIN CONFIGURAR'; btn.disabled = true;
      note.textContent = 'Falta pegar la URL de Apps Script en el código (APPS_SCRIPT_URL).'; return;
    }
    if (st === 'on') { label.textContent = '12 HABILITADO'; btn.textContent = '12 HABILITADO ✓'; btn.disabled = busy; }
    else if (st === 'off') { label.textContent = '12 BLOQUEADO'; btn.textContent = 'HABILITAR 12'; btn.disabled = busy; }
    else { label.textContent = S.offline ? '12 · sin conexión' : '12 · consultando…'; btn.textContent = 'REINTENTAR'; btn.disabled = busy; }
    if (!pendingAction && !busy) {
      note.textContent = S.actualizado ? 'Última actualización: ' + fmtStamp(S.actualizado) : '';
    }
  }
  function fmtStamp(iso) {
    const d = new Date(iso); if (isNaN(d)) return String(iso).slice(0, 40);
    try { return d.toLocaleString('es-SV', { timeZone: 'America/El_Salvador', dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  function closeConfirm() {
    pendingAction = null;
    const c = $('r12-confirm'); if (c) c.hidden = true;
    const k = $('r12-key'); if (k) k.value = '';
  }
  async function refreshAdmin() {
    if (!APPS_SCRIPT_URL) { renderAdminBox(); return; }
    try { applyEstado(await api('GET', { action: 'estado' })); }
    catch (e) { S.offline = true; renderAdminBox(); }
  }
  const ERR_TXT = {
    clave: 'Clave incorrecta.',
    bloqueado: 'Demasiados intentos. Espera unos minutos.',
    'sin-clave': 'El servidor no tiene clave configurada.',
    ocupado: 'El servidor está ocupado, intenta otra vez.',
    accion: 'Acción no válida.'
  };
  async function submitAdmin() {
    if (busy || !pendingAction) return;
    const input = $('r12-key'), note = $('r12-note');
    const clave = input.value;
    if (!clave) { note.textContent = 'Escribe la clave de administrador.'; input.focus(); return; }
    busy = true; $('r12-go').disabled = true; $('r12-cancel').disabled = true; renderAdminBox();
    note.textContent = 'Enviando…';
    const action = pendingAction;
    try {
      const j = await (window.HBusy ? HBusy.run('Aplicando el cambio…', () => api('POST', null, { action, clave })) : api('POST', null, { action, clave }));
      input.value = '';
      if (j && j.ok === true && typeof j.habilitado_12 === 'boolean') {
        closeConfirm();
        applyEstado(j);
        note.textContent = j.habilitado_12 ? 'Listo: el 12 quedó habilitado.' : 'Listo: el 12 quedó bloqueado otra vez.';
      } else {
        note.textContent = (j && ERR_TXT[j.error]) || 'No se pudo completar la operación.';
        if (j && j.error === 'clave') input.focus();
      }
    } catch (e) {
      note.textContent = 'No se pudo contactar al servidor. No se cambió nada.';
    }
    busy = false; $('r12-go').disabled = false; $('r12-cancel').disabled = false; renderAdminBox();
  }
  function initAdminBox() {
    const box = $('r12-box'); if (!box) return;
    $('r12-btn').addEventListener('click', () => {
      if (busy) return;
      if (S.habilitado === null) { $('r12-note').textContent = 'Consultando…'; refreshAdmin(); return; }
      pendingAction = S.habilitado ? 'bloquear' : 'habilitar';
      $('r12-confirm-text').textContent = pendingAction === 'habilitar'
        ? '¿Habilitar la sorpresa del 12? Se desbloqueará en su pantalla en unos segundos.'
        : 'La sorpresa ya está habilitada. ¿Volver a bloquearla?';
      $('r12-go').textContent = pendingAction === 'habilitar' ? 'Habilitar' : 'Bloquear';
      $('r12-confirm').hidden = false; $('r12-note').textContent = '';
      setTimeout(() => $('r12-key').focus(), 50);
    });
    $('r12-cancel').addEventListener('click', closeConfirm);
    $('r12-go').addEventListener('click', submitAdmin);
    $('r12-key').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitAdmin(); } });
  }

  /* =====================================================================
     4) Tres pulsaciones del botón de música → mismo panel
        (1.ª y 2.ª funcionan como siempre; la 3.ª abre el panel y no
         alterna el sonido, así la música queda como estaba)
  ===================================================================== */
  let presses = 0, lastPress = 0, pressT = null;
  window.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest || !t.closest('#btn-sound')) return;
    if (e.ctrlKey || e.metaKey || !e.isTrusted) return;
    const now = performance.now();
    if (now - lastPress > MUSIC_GAP_MS) presses = 0;
    lastPress = now; presses++;
    clearTimeout(pressT); pressT = setTimeout(() => { presses = 0; }, MUSIC_GAP_MS + 60);
    if (presses === 3) {
      presses = 0; clearTimeout(pressT);
      const E = EXP();
      if (E && E.openAdmin && $('admin-panel') && $('admin-panel').hidden) {
        e.stopImmediatePropagation(); e.preventDefault();
        E.openAdmin('admin');
      }
    }
  }, true);

  /* =====================================================================
     5) LA SORPRESA: carta del 12/12 (el texto llega del servidor)
  ===================================================================== */
  const SVG_ROSES = '<svg viewBox="0 0 200 260" aria-hidden="true"><defs>' +
    '<radialGradient id="rg1" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#ff7a93"/><stop offset=".6" stop-color="#d6104a"/><stop offset="1" stop-color="#7a0a2a"/></radialGradient>' +
    '<radialGradient id="rg2" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fff1f6"/><stop offset=".6" stop-color="#ffb6c9"/><stop offset="1" stop-color="#e0508a"/></radialGradient></defs>' +
    '<path d="M70 260C72 200 66 160 62 112" stroke="#3cae6c" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<path d="M104 260C108 190 118 120 124 74" stroke="#3cae6c" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<path d="M138 260C142 210 150 170 156 140" stroke="#3cae6c" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="86" cy="196" rx="20" ry="8" fill="#2f9a5a" transform="rotate(-28 86 196)"/><ellipse cx="124" cy="190" rx="20" ry="8" fill="#2f9a5a" transform="rotate(26 124 190)"/>' +
    '<g transform="translate(62 108)"><g fill="url(#rg1)" stroke="#7a0a2a" stroke-width="1.2"><ellipse rx="24" ry="30" transform="rotate(0)"/><ellipse rx="24" ry="30" transform="rotate(72)"/><ellipse rx="24" ry="30" transform="rotate(144)"/><ellipse rx="24" ry="30" transform="rotate(216)"/><ellipse rx="24" ry="30" transform="rotate(288)"/></g><circle r="15" fill="url(#rg1)" stroke="#5a0620" stroke-width="1.5"/><path d="M-8 2C-2-8 9-4 6 4S-4 9-6 4" fill="none" stroke="#5a0620" stroke-width="2" stroke-linecap="round"/></g>' +
    '<g transform="translate(124 70) scale(.82)"><g fill="url(#rg2)" stroke="#c0407a" stroke-width="1.2"><ellipse rx="24" ry="30" transform="rotate(20)"/><ellipse rx="24" ry="30" transform="rotate(92)"/><ellipse rx="24" ry="30" transform="rotate(164)"/><ellipse rx="24" ry="30" transform="rotate(236)"/><ellipse rx="24" ry="30" transform="rotate(308)"/></g><circle r="15" fill="url(#rg2)" stroke="#c0407a" stroke-width="1.5"/></g>' +
    '<g transform="translate(156 136) scale(.6)"><g fill="url(#rg1)" stroke="#7a0a2a" stroke-width="1.5"><ellipse rx="24" ry="30" transform="rotate(10)"/><ellipse rx="24" ry="30" transform="rotate(82)"/><ellipse rx="24" ry="30" transform="rotate(154)"/><ellipse rx="24" ry="30" transform="rotate(226)"/><ellipse rx="24" ry="30" transform="rotate(298)"/></g><circle r="14" fill="url(#rg1)"/></g></svg>';
  // Solo las flores (sin tallos largos) para la cabecera de la carta
  const ROSE_HEAD = SVG_ROSES.replace('viewBox="0 0 200 260"', 'viewBox="20 24 170 140"');
  const SVG_GIFT = '<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="22" y="52" width="76" height="56" rx="6" fill="#d6104a"/><rect x="54" y="52" width="12" height="56" fill="#D4AF37"/>' +
    '<g class="lid"><rect x="16" y="36" width="88" height="20" rx="5" fill="#e0204f"/><rect x="54" y="36" width="12" height="20" fill="#D4AF37"/><path d="M60 36C44 14 28 26 40 36M60 36C76 14 92 26 80 36" stroke="#D4AF37" stroke-width="5" fill="none" stroke-linecap="round"/></g></svg>';

  let stageBuilt = false, particleRAF = 0, particles = [], pctx = null, lastFocus = null, io = null, endTimer = null, openedOnce = false;

  function buildStage() {
    if (stageBuilt) return;
    stageBuilt = true;
    const st = document.createElement('section');
    st.id = 'r12-stage'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-modal', 'true'); st.setAttribute('aria-label', 'Carta del 12 de diciembre'); st.setAttribute('aria-hidden', 'true');
    st.innerHTML =
      '<canvas id="r12-fx" aria-hidden="true"></canvas>' +
      '<div class="r12-flowers" aria-hidden="true">' + SVG_ROSES.replace(/id="rg/g, 'id="lrg').replace(/url\(#rg/g, 'url(#lrg') + SVG_ROSES + '</div>' +
      '<div class="r12-gift" aria-hidden="true">' + SVG_GIFT + '</div><div class="r12-flash" aria-hidden="true"></div>' +
      '<button id="r12-close" type="button" aria-label="Cerrar la carta">×</button>' +
      '<div id="r12-scroll" tabindex="-1"><article class="r12-paper" id="r12-paper"></article></div>';
    document.body.appendChild(st);
    const fl = st.querySelectorAll('.r12-flowers svg'); fl[0].classList.add('l'); fl[1].classList.add('r');
    $('r12-close').addEventListener('click', closeStage);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.classList.contains('on')) { e.stopImmediatePropagation(); closeStage(); } }, true);
    window.addEventListener('resize', sizeCanvas);
  }

  function renderLetter(data) {
    const paper = $('r12-paper'); paper.innerHTML = '';
    const bl = document.createElement('div'); bl.className = 'r12-bloom'; bl.setAttribute('aria-hidden', 'true');
    bl.innerHTML = ROSE_HEAD.replace(/rg(\d)/g, 'hA$1') + ROSE_HEAD.replace(/rg(\d)/g, 'hB$1'); paper.appendChild(bl);
    const h = document.createElement('h2'); h.className = 'r12-title'; h.textContent = data.titulo || 'Quizá...'; paper.appendChild(h);
    const ps = data.parrafos || [];
    ps.forEach((txt, i) => {
      const p = document.createElement('p'); p.className = 'r12-p' + (i === ps.length - 1 ? ' hl' : ''); p.textContent = txt; paper.appendChild(p);
    });
    if (data.cierre) {
      const g = document.createElement('p'); g.className = 'r12-git'; g.id = 'r12-git'; g.textContent = data.cierre; paper.appendChild(g);
    }
  }

  function observeParagraphs(again) {
    const paper = $('r12-paper'); if (!paper) return;
    const items = Array.from(paper.querySelectorAll('.r12-p')), git = $('r12-git');
    if (io) io.disconnect();
    if (again) { items.forEach((p) => p.classList.add('in')); if (git) git.classList.add('in'); return; }
    let stagger = 0;
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const p = en.target; io.unobserve(p);
        setTimeout(() => p.classList.add('in'), RM ? 0 : (stagger += 120) - 120);
        setTimeout(() => { stagger = Math.max(0, stagger - 120); }, 400);
        if (p === items[items.length - 1] && git) {       // la frase final aparece cuando ya terminó de leer
          clearTimeout(endTimer);
          endTimer = setTimeout(() => git.classList.add('in'), RM ? 200 : 2600);
        }
      });
    }, { root: $('r12-scroll'), threshold: 0.35 });
    items.forEach((p) => io.observe(p));
  }

  /* --- partículas suaves (pétalos y corazoncitos) --- */
  function sizeCanvas() {
    const cv = $('r12-fx'); if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    pctx = cv.getContext('2d'); pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function startParticles() {
    if (RM) return;
    sizeCanvas();
    const n = innerWidth < 700 ? 24 : 42;
    const rnd = (a, b) => a + Math.random() * (b - a);
    particles = Array.from({ length: n }, () => ({ x: rnd(0, innerWidth), y: rnd(-innerHeight, innerHeight), v: rnd(14, 34), sw: rnd(10, 30), ph: rnd(0, 6.28), s: rnd(5, 11), r: rnd(0, 6.28), vr: rnd(-1, 1), heart: Math.random() < 0.3, a: rnd(0.25, 0.6) }));
    let last = performance.now();
    cancelAnimationFrame(particleRAF);
    const frame = (now) => {
      const stg = $('r12-stage'); if (!stg || !stg.classList.contains('on')) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      pctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of particles) {
        p.y += p.v * dt; p.ph += dt; p.r += p.vr * dt;
        if (p.y > innerHeight + 20) { p.y = -20; p.x = Math.random() * innerWidth; }
        const x = p.x + Math.sin(p.ph) * p.sw;
        pctx.save(); pctx.translate(x, p.y); pctx.rotate(p.r); pctx.globalAlpha = p.a;
        pctx.fillStyle = p.heart ? '#ff8fb0' : '#e0204f';
        pctx.beginPath();
        if (p.heart) { const s = p.s; pctx.moveTo(0, s * 0.4); pctx.bezierCurveTo(-s, -s * 0.5, -s * 0.4, -s, 0, -s * 0.3); pctx.bezierCurveTo(s * 0.4, -s, s, -s * 0.5, 0, s * 0.4); }
        else pctx.ellipse(0, 0, p.s * 0.55, p.s, 0, 0, Math.PI * 2);
        pctx.fill(); pctx.restore();
      }
      particleRAF = requestAnimationFrame(frame);
    };
    particleRAF = requestAnimationFrame(frame);
  }

  async function loadCarta() {
    if (cartaCache) return cartaCache;
    const j = await api('GET', { action: 'carta' });
    if (!j || j.ok !== true) { const e = new Error('formato'); e.code = 'json'; throw e; }
    if (j.habilitado_12 !== true) { const e = new Error('bloqueado'); e.code = 'bloqueado'; throw e; }
    if (!Array.isArray(j.parrafos) || !j.parrafos.length) { const e = new Error('vacio'); e.code = 'json'; throw e; }
    cartaCache = { titulo: String(j.titulo || ''), parrafos: j.parrafos.map(String), cierre: String(j.cierre || '') };
    return cartaCache;
  }

  async function openStage() {
    buildStage();
    const st = $('r12-stage');
    if (st.classList.contains('on')) return;
    lastFocus = document.activeElement;
    const again = openedOnce && !!cartaCache;
    st.classList.toggle('again', again);
    st.classList.add('on'); st.setAttribute('aria-hidden', 'false');
    $('r12-paper').innerHTML = '';
    startParticles();
    setTimeout(() => { const c = $('r12-close'); if (c) c.focus({ preventScroll: true }); }, 350);
    try {
      const data = await loadCarta();
      if (!st.classList.contains('on')) return;
      renderLetter(data); $('r12-scroll').scrollTop = 0;
      openedOnce = true;
      setTimeout(() => observeParagraphs(again), again || RM ? 50 : 3400);
    } catch (e) {
      if (!st.classList.contains('on')) return;
      if (e && e.code === 'bloqueado') {           // el servidor dice que sigue bloqueado: se vuelve a cerrar
        S.habilitado = false; closeStage();
        if (isLockDay()) { showLock(); startPolling(); } else toast('Este recuerdo sigue guardado bajo llave 🔒❤️');
        return;
      }
      const box = $('r12-paper'); box.style.cssText = 'opacity:1;transform:none;background:none;box-shadow:none';
      box.innerHTML = '<div class="r12-err"><p>No pude traer la carta ahora mismo. Revisa tu conexión e inténtalo de nuevo.</p><button type="button" id="r12-retry">Reintentar</button></div>';
      $('r12-retry').addEventListener('click', () => { closeStage(); setTimeout(openStage, 60); });
    }
  }
  function closeStage() {
    const st = $('r12-stage'); if (!st || !st.classList.contains('on')) return;
    st.classList.remove('on'); st.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(particleRAF); if (io) io.disconnect(); clearTimeout(endTimer);
    const paper = $('r12-paper'); if (paper) paper.removeAttribute('style');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* =====================================================================
     CARTAS DIARIAS (del 13/12 en adelante): el texto de cada día llega del servidor
     (el de un día futuro NUNCA sale de allí). Comparte caché con la sección «Cartas».
  ===================================================================== */
  /* Avisa al servidor de que ELLA abrió la carta (así el administrador la ve como «abierta»).
     No cuenta si hay una sesión de administrador (que no sea ella) abierta en este navegador. */
  function marcarLeida(fecha) {
    try {
      if (sessionStorage.getItem('hb_admin') === '1' && sessionStorage.getItem('hb_rol') !== 'ella') return;
    } catch (e) {}
    api('POST', null, { action: 'carta_leida', fecha }).catch(() => {});
  }
  /* v17: primero lo que ya está guardado en este dispositivo (abre al instante) y se actualiza en segundo plano;
     además se adelanta la carta de hoy apenas carga la página, para que al tocar ya esté lista. */
  const dailyNet = {};
  function fetchDaily(fecha) {
    const KEY = 'hub_cartas'; let hit = null;
    try { hit = (JSON.parse(localStorage.getItem(KEY) || '{}'))[fecha]; } catch (e) {}
    const net = () => (dailyNet[fecha] = dailyNet[fecha] || fetchDailyNet(fecha).finally(() => { setTimeout(() => { delete dailyNet[fecha]; }, 3000); }));
    if (hit && hit.texto) { net().catch(() => {}); return Promise.resolve({ estado: 'ok', titulo: String(hit.titulo || ''), texto: String(hit.texto), cache: true }); }
    return net();
  }
  setTimeout(() => { try { const d = new Date(todayUTC()); fetchDaily(d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0')).catch(() => {}); } catch (e) {} }, 900);
  async function fetchDailyNet(fecha) {
    const KEY = 'hub_cartas';
    try {
      const j = await api('GET', { action: 'carta_dia', fecha });
      if (j && j.ok === true) {
        if (j.bloqueada) return { estado: 'bloqueada', manual: !!j.manual };
        if (j.vacia) return { estado: 'vacia' };
        if (j.texto) {
          try { const cc = JSON.parse(localStorage.getItem(KEY) || '{}'); cc[fecha] = { titulo: j.titulo, texto: j.texto }; localStorage.setItem(KEY, JSON.stringify(cc)); } catch (e) {}
          return { estado: 'ok', titulo: String(j.titulo || ''), texto: String(j.texto) };
        }
      }
      throw new Error('formato');
    } catch (e) {
      try { const g = (JSON.parse(localStorage.getItem(KEY) || '{}'))[fecha]; if (g && g.texto) return { estado: 'ok', titulo: String(g.titulo || ''), texto: String(g.texto), offline: true }; } catch (e2) {}
      return { estado: 'error' };
    }
  }

  /* =====================================================================
     Ganchos que usa el código original
  ===================================================================== */
  window.Romance12 = Object.freeze({
    /* ¿hay que impedir abrir el regalo? (12/12 todavía bloqueado) */
    blocksGift() {
      if (!isLockDay()) return false;
      if (S.habilitado === true) return false;
      showLock(); return true;
    },
    /* Se llama al intentar abrir la carta del último día. true = ya lo gestiono yo. */
    openSpecial() {
      if (S.habilitado === true) { openStage(); return true; }
      if (!isLockDay()) {            // recuerdo del 12/12: si aún no sé el estado, lo consulto antes de decidir
        const okOrNot = () => { if (S.habilitado === true) openStage(); else toast('Este recuerdo sigue guardado bajo llave 🔒❤️'); };
        if (S.habilitado === null && APPS_SCRIPT_URL) { toast('Abriendo el recuerdo…', 1600); refreshAdmin().then(okOrNot); } else okOrNot();
        return true;
      }
      toast(S.mensaje || LOCK_TEXT); showLock(); return true;
    },
    fetchDaily,
    marcarLeida,
    onAdminOpen(isHist) {
      const box = $('r12-box'); if (!box) return;
      box.hidden = !!isHist;
      closeConfirm();
      if (!isHist) { renderAdminBox(); refreshAdmin(); }
    },
    onAdminClose() { closeConfirm(); },
    /* Simulación (panel admin): repite la animación del calendario como si "hoy" fuera la fecha elegida.
       Devuelve una promesa que se cumple cuando la animación termina. */
    simulateIntro(utc) {
      if (window.IntroCal && window.IntroCal.simulate) return window.IntroCal.simulate(utc);
      return Promise.resolve();
    }
  });

  /* =====================================================================
     Arranque
  ===================================================================== */
  initAdminBox();
  initSiteBlock();
  initLock();
  if (!(window.IntroCal && window.IntroCal.isActive())) {
    const E = EXP(); if (E && E.afterIntro) { try { E.afterIntro(); } catch (e) {} }
  }
})();
