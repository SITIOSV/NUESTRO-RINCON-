(() => {
  'use strict';
  /* =====================================================================
     HUB · menú, inicio, fotos, lugares, favoritos y línea de tiempo
     ---------------------------------------------------------------------
     AGREGAR FOTOS: pon los archivos en la carpeta /fotos del repositorio y
     escribe sus nombres aquí, separados por coma. Luego, en modo admin
     (Ctrl/Cmd+clic sobre el título del menú), edita cada foto.
  ===================================================================== */
  const FOTOS_DIR = 'fotos/';
  const FOTOS_ARCHIVOS = ``;   // ej.: foto1.jpg, foto2.png, foto3.jpg
  const HOME_ORDER = ['sorpresa', 'adviento', 'cartas', 'musica', 'fechas', 'juntos', 'aniversarios', 'capsula'];   // orden de importancia en Inicio
  const URL_API = 'https://script.google.com/macros/s/AKfycbzim9NIUvePX36k1ejl9iBMWE8pl_A9PJi4XyF6OlsGNWv8XNpnMDrqFRkb0utQ9dxhPg/exec';
  const TZ_OFF = -6 * 3600 * 1000;      // America/El_Salvador (sin horario de verano)
  const LS = 'hub_v1';
  const HOME_AVISO_DIAS = 3;   // en Inicio, fechas y aniversarios aparecen solo cuando faltan hasta N días (y el propio día)
  const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (y, m, d) => y + '-' + pad(m + 1) + '-' + pad(d);
  const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  function fmtDate(s) { const p = String(s || '').split('-').map(Number); return p.length === 3 && p[0] ? p[2] + ' de ' + MES[p[1] - 1] + ' de ' + p[0] : ''; }
  /* v17 · SIMULACIÓN (solo la crea el panel admin en este dispositivo; caduca a las 6 h). Cambia la fecha/hora que ve la web. */
  let SIM = null; try { const j = JSON.parse(localStorage.getItem('hub_sim') || 'null'); if (j && /^\d{4}-\d{2}-\d{2}$/.test(j.f || '') && Date.now() - (j.t || 0) < 6 * 3600 * 1000) SIM = j; else if (j) localStorage.removeItem('hub_sim'); } catch (e) {}
  function nowSV() { if (SIM) { const p = SIM.f.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2], SIM.h == null ? 12 : Number(SIM.h), 0)); } return new Date(Date.now() + TZ_OFF); }
  function withSim(f, h, fn) { const old = SIM; SIM = f ? { f, h } : null; try { return fn(); } finally { SIM = old; } }                    // getters UTC = hora local de El Salvador
  function todayStr() { const d = nowSV(); return ymd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

  /* ---------------- Datos ---------------- */
  const D0 = { fecha_inicio: '', fecha_conocernos: '', categorias: [], lugares: [], fotos: [], favoritos: [], favoritos_cartas: [], fechas: [], notas: [], aniversarios_correo: true, habilitado_12: false, correo_ella_edita: true, dias_antes: 1, fn: {}, metas: [], capsulas: [], canciones: [], tema: 'auto', correo_tema: 'oscuro', carta_correo_a: 'ella' };
  let D = Object.assign({}, D0);
  let loaded = false, offline = false;
  try { const c = JSON.parse(localStorage.getItem(LS) || 'null'); if (c && c.ok) { D = Object.assign({}, D0, c); } } catch (e) {}
  /* fotos/lista.json lo genera el archivo ACTUALIZAR_FOTOS.bat (lista de foto1.jpg, foto2.png…). Si no existe, no pasa nada. */
  let LISTA = [];
  const okName = (x) => /^[A-Za-z0-9_.-]+\.(jpe?g|png|webp)$/i.test(x);
  function loadLista() {
    return fetch(FOTOS_DIR + 'lista.json', { cache: 'no-cache', credentials: 'omit' }).then((r) => (r.ok ? r.json() : [])).then((j) => { const a = Array.isArray(j) ? j : (j && Array.isArray(j.fotos) ? j.fotos : []); LISTA = a.filter((x) => typeof x === 'string' && okName(x)); }).catch(() => {});
  }
  const codeFiles = () => FOTOS_ARCHIVOS.split(',').map((x) => x.trim()).filter(Boolean).concat(LISTA.filter((x) => FOTOS_ARCHIVOS.indexOf(x) < 0));
  function photos() {
    const meta = {}; D.fotos.forEach((f) => { meta[f.archivo] = f; });
    const names = codeFiles(); D.fotos.forEach((f) => { if (names.indexOf(f.archivo) < 0) names.push(f.archivo); });
    return names.map((a) => Object.assign({ archivo: a, lugar_id: '', fecha: '', categorias: [], nota: '' }, meta[a] || {}));
  }
  const favSet = () => new Set(D.favoritos);
  const lugarById = (id) => D.lugares.find((l) => l.id === id);
  const PIX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const driveCache = {}, driveBusy = {};
  const thumbSrc = (p) => (p.miniatura ? src('drive_' + p.miniatura) : src(p.archivo));
  const src = (a) => (/^drive_/.test(a) ? (driveCache[a.slice(6)] || PIX + '#' + a) : FOTOS_DIR + encodeURIComponent(a));
  /* v18 · fotos de Drive más rápidas: caché permanente en el dispositivo (IndexedDB), carga solo de lo que se ve
     y máximo 4 descargas a la vez (antes se pedían todas juntas y se perdían al recargar). */
  const idb = (() => {
    let p = null; const open = () => p || (p = new Promise((res) => { try { const r = indexedDB.open('hub_fotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch (e) { res(null); } }));
    const tx = async (mode, fn) => { const db = await open(); if (!db) return null; return new Promise((res) => { try { const t = db.transaction('f', mode), st = t.objectStore('f'); const q = fn(st); if (q) { q.onsuccess = () => res(q.result); q.onerror = () => res(null); } else { t.oncomplete = () => res(true); t.onerror = () => res(null); } } catch (e) { res(null); } }); };
    return {
      async get(id) { const r = await tx('readonly', (st) => st.get(id)); return r && r.d ? r.d : null; },
      async set(id, d) { await tx('readwrite', (st) => { st.put({ d, t: Date.now() }, id); }); if (Math.random() < 0.06) this.trim(); },
      async trim() { const db = await open(); if (!db) return; try { const t = db.transaction('f', 'readwrite'), st = t.objectStore('f'), all = []; st.openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { all.push([c.key, (c.value && c.value.t) || 0]); c.continue(); } else if (all.length > 400) { all.sort((x, y) => x[1] - y[1]).slice(0, all.length - 320).forEach((k) => st.delete(k[0])); } }; } catch (e) {} }
    };
  })();
  const dQ = []; let dRun = 0;
  const imgsDe = (id) => Array.from(document.querySelectorAll('#hub img, #hb-viewer img, #hb-modal img')).filter((x) => (x.getAttribute('src') || '').endsWith('#drive_' + id));
  let sinLote = false, dSched = false;
  function dPon(id, d) { if (d) { driveCache[id] = d; if (d.length < 450000) idb.set(id, d); imgsDe(id).forEach((x) => { x.src = d; }); } driveBusy[id] = false; }
  function dPump() { if (dSched) return; dSched = true; setTimeout(() => { dSched = false; while (dRun < (sinLote ? 8 : 3) && dQ.length) { dRun++; dLote(dQ.splice(0, sinLote ? 1 : 6)).catch(() => {}).then(() => { dRun--; dPump(); }); } }, 30); }
  /* Varias fotos en una sola petición. Si Apps Script aún es la versión anterior, vuelve a pedirlas una por una. */
  async function dLote(ids) {
    const faltan = [];
    await Promise.all(ids.map(async (id) => { const d = await idb.get(id); if (d) { driveCache[id] = d; imgsDe(id).forEach((x) => { x.src = d; }); driveBusy[id] = false; } else faltan.push(id); }));
    if (faltan.length > 1 && !sinLote) {
      const j = await api('GET', { action: 'foto_drive_lote', ids: faltan.join(',') }).catch(() => null);
      if (j && j.ok && j.fotos) { faltan.splice(0).forEach((id) => { if (j.fotos[id]) dPon(id, j.fotos[id]); else faltan.push(id); }); }
      else if (j && j.error === 'accion') sinLote = true;
    }
    for (const id of faltan) { const j = await api('GET', { action: 'foto_drive', id }).catch(() => null); dPon(id, j && j.ok ? j.data : ''); }
  }
  let dIO = null;
  function dVer(im) {
    const id = (im.getAttribute('src') || '').split('#drive_')[1]; if (!id) return;
    if (driveCache[id]) { im.src = driveCache[id]; return; }
    if (driveBusy[id]) return; driveBusy[id] = true;
    if (im.closest && im.closest('#hb-viewer')) dQ.unshift(id); else dQ.push(id);
    dPump();
  }
  function hydrate() {
    const imgs = Array.from(document.querySelectorAll('#hub img, #hb-viewer img, #hb-modal img')).filter((im) => /#drive_/.test(im.getAttribute('src') || ''));
    if (!imgs.length) return;
    if (!('IntersectionObserver' in window)) { imgs.forEach(dVer); return; }
    dIO = dIO || new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { dIO.unobserve(e.target); dVer(e.target); } }), { rootMargin: '1200px 0px' });
    imgs.forEach((im) => { const id = (im.getAttribute('src') || '').split('#drive_')[1]; if (driveCache[id]) { im.src = driveCache[id]; } else if (im.closest && im.closest('#hb-viewer')) dVer(im); else dIO.observe(im); });
  }
  let hyT = null; const queueHydrate = () => { clearTimeout(hyT); hyT = setTimeout(hydrate, 120); };

  /* Textos del modal de carga según la acción (todo lo que el usuario inicia bloquea la pantalla con un mensaje). */
  const BUSY_TXT = { admin_entrar: 'Verificando la clave…', correo_set: 'Guardando tu correo…', correos_leer: 'Leyendo los correos…', correos_guardar: 'Guardando correos…', correo_prueba: 'Enviando el correo de prueba…', ella_admin_leer: 'Leyendo…', mapa_resolver: 'Leyendo el enlace de Google Maps…', sorpresa_set: 'Cambiando la sorpresa del 12…', ella_admin_set: 'Guardando…', recordatorios_activar: 'Activando los avisos diarios…', config_guardar: 'Guardando…', fb_sync: 'Copiando las cartas a Firebase…', foto_subir: 'Subiendo la foto… no cierres la página', foto_guardar: 'Guardando la foto…', foto_borrar: 'Borrando la foto…', foto_drive_admin: 'Cargando la foto…', lugar_guardar: 'Guardando el lugar…', lugar_borrar: 'Borrando el lugar…', categoria_agregar: 'Agregando la categoría…', fecha_guardar: 'Guardando la fecha…', fecha_borrar: 'Borrando la fecha…', carta_leer: 'Abriendo la carta…', carta_guardar: 'Guardando la carta…', cartas_importar: 'Importando cartas…', carta_dia: 'Abriendo tu carta…', pend_listar: 'Buscando pendientes…', pend_aprobar: 'Aprobando…', pend_rechazar: 'Rechazando…', pend_nota: 'Enviando tu recuerdo…', pend_foto: 'Enviando tu foto…', bloqueo_set: 'Aplicando el bloqueo…', start_site: 'Reactivando el sitio…', stop_site: 'Bloqueando el sitio…', estado: 'Leyendo el estado…', sistema_estado: 'Revisando el sistema…', sistema_reparar: 'Reparando datos…', carta_correo_prueba: 'Enviando la prueba…', meta_guardar: 'Guardando la meta…', meta_borrar: 'Borrando…', capsula_borrar: 'Borrando…', cancion_guardar: 'Guardando la canción…', cancion_borrar: 'Borrando…', aniv_guardar: 'Guardando…' };
  const QUIET = { fb_estado: 1, fav: 1, foto_drive: 1, foto_drive_lote: 1, meta_toggle: 1 };            // se pintan al instante o van en segundo plano
  const BUSY_GET = { carta_dia: 1 };                  // lecturas que sí inicia el usuario con un clic
  /* ---- Firebase (plan gratis): cartas rápidas y "visto". Cualquier fallo cae a Apps Script, como siempre. ---- */
  const FBC = window.NR_FIREBASE_CONFIG || null;
  const FS = FBC && FBC.projectId && FBC.apiKey && !/TU_/.test(FBC.apiKey) ? 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(FBC.projectId) + '/databases/(default)/documents' : '';
  const fsUnwrap = (v) => {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue; if ('integerValue' in v) return Number(v.integerValue); if ('booleanValue' in v) return v.booleanValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsUnwrap);
    if ('mapValue' in v) { const o = {}, f = v.mapValue.fields || {}; Object.keys(f).forEach((k) => { o[k] = fsUnwrap(f[k]); }); return o; }
    return null;
  };
  async function fsGet(path) {
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetch(FS + '/' + path + '?key=' + encodeURIComponent(FBC.apiKey), { signal: ctrl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) return null;
      const j = await r.json(), o = {}, f = j.fields || {}; Object.keys(f).forEach((k) => { o[k] = fsUnwrap(f[k]); }); return o;
    } catch (e) { return null; } finally { clearTimeout(to); }
  }
  async function fbCartasDias() {
    const x = await fsGet('indice/cartas'), hoy = todayStr();
    if (!x || x.dia !== hoy || !Array.isArray(x.disponibles)) return null;   // índice de otro día: mejor preguntar a Apps Script
    return { ok: true, hoy, inicio: x.inicio, fin: x.fin, disponibles: x.disponibles, bloqueadas: x.bloqueadas || [] };
  }
  async function fbCarta(fecha) {
    if (!isDate(fecha) || fecha > todayStr()) return null;
    const x = await fsGet('cartas/' + fecha);
    return x && typeof x.texto === 'string' && x.texto.trim() ? { ok: true, fecha, hoy: todayStr(), titulo: x.titulo || '', texto: x.texto } : null;   // bloqueada/no escrita: responde Apps Script
  }
  /* Datos de todo el sitio y adviento: un solo documento cada uno, copiado por Apps Script. Solo se usan si son de HOY. */
  async function fbJson(path) {
    const x = await fsGet(path);
    if (!x || x.dia !== todayStr() || typeof x.json !== 'string') return null;
    try { return JSON.parse(x.json); } catch (e) { return null; }
  }
  async function fbHub() { const j = await fbJson('indice/hub'); return j && j.ok === true && Array.isArray(j.fotos) && Array.isArray(j.lugares) ? j : null; }
  async function fbAdviento() { const j = await fbJson('indice/adviento'); return j && j.ok === true && Array.isArray(j.dias) ? j : null; }
  async function fbAdvDia(dia) {
    const n = Number(dia); if (!(n >= 1 && n <= 24)) return null;
    const x = await fsGet('adviento/' + n);   // solo existe si la ventana tiene contenido y no está bloqueada; las reglas vigilan la fecha
    return x && typeof x.tipo === 'string' ? { ok: true, dia: n, tipo: x.tipo, titulo: x.titulo || '', texto: x.texto || '', url: x.url || '', foto: x.foto || '', bloqueado: false } : null;
  }
  async function fbVisto(fecha) {
    if (!isDate(fecha)) return false;
    try {
      const r = await fetch(FS + '/lecturas/' + fecha + '/vistas?key=' + encodeURIComponent(FBC.apiKey), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { t: { timestampValue: new Date().toISOString() } } }), credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true });
      return r.ok;
    } catch (e) { return false; }
  }
  async function api(method, params, body, opt) {
    const act = (body && body.action) || (params && params.action) || '';
    if (SIM && method === 'POST' && (act === 'carta_leida' || act === 'responder')) return { ok: true, simulado: true };   // en simulación no se marca nada como leído/respondido
    if (FS) {
      try {
        if (method === 'GET' && act === 'cartas_dias') { const j = await fbCartasDias(); if (j) return j; }
        else if (method === 'GET' && act === 'carta_dia') { const j = await fbCarta(params.fecha); if (j) return j; }
        else if (method === 'GET' && act === 'hub') { const j = await fbHub(); if (j) return j; }
        else if (method === 'GET' && act === 'adviento') { const j = await fbAdviento(); if (j) return j; }
        else if (method === 'GET' && act === 'adviento_dia') { const j = await fbAdvDia(params.dia); if (j) return j; }
        else if (method === 'POST' && act === 'carta_leida') { if (await fbVisto(body.fecha)) return { ok: true }; }
      } catch (e) { /* sigue con Apps Script */ }
    }
    const wantBusy = opt && opt.busy === false ? false : (opt && typeof opt.busy === 'string') || (method === 'POST' ? !QUIET[act] : !!BUSY_GET[act]);
    const txt = (opt && typeof opt.busy === 'string') ? opt.busy : (BUSY_TXT[act] || 'Guardando…');
    if (wantBusy && window.HBusy) window.HBusy.on(txt);
    try {
      const res = await api0(method, params, body, act);
      if (FS && method === 'POST' && res && res.ok === true) fbCopiarLuego(act);   // la copia a Firebase va por detrás: guardar no espera
      return res;
    } finally { if (wantBusy && window.HBusy) window.HBusy.off(); }
  }
  /* ---- Cola de copia a Firebase: tras guardar, la copia va por detrás. Una pastillita arriba muestra cómo va; al tocarla se ve la lista. ---- */
  const SIN_COPIA = { fin_guardar: 1, fin_leer: 1, fb_copiar: 1, fb_sync: 1, fb_estado: 1, carta_leida: 1, responder: 1, push_registrar: 1, push_quitar: 1, disp_canjear: 1, disp_vincular: 1, disp_revocar: 1, disp_listar: 1, admin_entrar: 1, notif_prueba: 1, correo_prueba: 1, carta_correo_prueba: 1, correo_set: 1, backup_exportar: 1, pend_nota: 1, pend_foto: 1 };
  const SQ_TXT = { fav: 'Favorito', meta_toggle: 'Meta', meta_guardar: 'Meta', meta_borrar: 'Meta', capsula_crear: 'Cápsula', capsula_borrar: 'Cápsula', cancion_guardar: 'Canción', cancion_borrar: 'Canción', lugar_guardar: 'Lugar', lugar_borrar: 'Lugar', foto_guardar: 'Foto', foto_subir: 'Foto', foto_borrar: 'Foto', categoria_agregar: 'Categoría', fecha_guardar: 'Fecha', fecha_borrar: 'Fecha', config_guardar: 'Ajustes', carta_guardar: 'Carta', cartas_importar: 'Cartas importadas', carta_bloqueo: 'Bloqueo de carta', adviento_guardar: 'Adviento', pend_aprobar: 'Aprobación', pend_rechazar: 'Rechazo', sorpresa_set: 'Sorpresa 12/12', aniv_guardar: 'Aniversario', acceso_set: 'Acceso', push_guardar: 'Avisos', notif_guardar: 'Avisos', backup_restaurar: 'Respaldo restaurado' };
  const SQ = []; let sqCur = null, sqT = 0, sqHide = 0, sqId = 0, sqOpen = false;
  const sqNombre = (a) => Array.from(new Set(a.map((x) => SQ_TXT[x] || x))).join(', ');
  const sqVisible = () => { try { return !!(admin || quienEs() === 'yo'); } catch (e) { return false; } };
  const sqHora = () => new Date().toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });
  function sqPaint() {
    let b = $('hb-sq');
    if (!b) { b = document.createElement('button'); b.id = 'hb-sq'; b.type = 'button'; b.setAttribute('aria-live', 'polite'); b.onclick = () => sqPanel(); document.body.appendChild(b); }
    clearTimeout(sqHide);
    const esp = SQ.filter((x) => x.estado === 'espera' || x.estado === 'enviando'), err = SQ.filter((x) => x.estado === 'error');
    if (!sqVisible() || !SQ.length) b.className = '';
    else {
      b.className = 'on ' + (err.length ? 'err' : esp.length ? 'run' : 'ok');
      b.textContent = err.length ? '⚠️ Falló una copia a Firebase · toca para ver' : esp.length ? '☁️ Subiendo a Firebase… ' + (SQ.length - esp.length) + '/' + SQ.length + ' · toca para ver' : '✅ Todo copiado a Firebase';
      if (!err.length && !esp.length && !sqOpen) sqHide = setTimeout(() => { b.className = ''; }, 4000);
    }
    if (sqOpen) sqPanel(true);
  }
  function sqPanel(rep) {
    if (rep === true && !$('sq-l')) { sqOpen = false; return; }
    const tot = SQ.length, hechos = SQ.filter((x) => x.estado === 'ok').length, pct = tot ? Math.round((hechos * 100) / tot) : 100;
    const IC = { espera: '⏳', enviando: '🔄', ok: '✅', error: '❌' }, TX = { espera: 'En espera', enviando: 'Subiendo…', ok: 'Listo', error: 'No se pudo' };
    const filas = SQ.slice().reverse().map((x) => '<div class="hb-item" style="cursor:default">' + IC[x.estado] + ' ' + esc(sqNombre(x.acts)) + '<small>' + TX[x.estado] + (x.partes ? ' · ' + esc(x.partes) : '') + (x.msg ? ' · ' + esc(x.msg) : '') + ' · ' + esc(x.hora) + '</small></div>').join('');
    modal('<h3>☁️ Copia a Firebase</h3><p class="hb-small">Cada cambio que guardas se copia por detrás para que la web cargue rápido. Aquí ves cómo va.</p><div class="sq-bar"><i style="width:' + pct + '%"></i></div><p class="hb-small">' + hechos + ' de ' + tot + ' listos</p><div class="hb-list" id="sq-l">' + (filas || '<p class="hb-small">No hay nada pendiente.</p>') + '</div><div class="ad-quick"><button class="hb-btn" id="sq-go" type="button">⬆️ Subir ahora</button><button class="hb-btn ghost" id="sq-x" type="button">Cerrar</button></div>');
    sqOpen = true; $('sq-x').onclick = () => { sqOpen = false; closeModal(); sqPaint(); }; $('sq-go').onclick = sqAhora;
  }
  async function sqEnviar(it) {
    if (!it) return;
    if (it === sqCur) { sqCur = null; clearTimeout(sqT); }
    it.estado = 'enviando'; it.msg = ''; sqPaint();
    let j = null;
    try { j = await api0('POST', null, { action: 'fb_copiar', a: it.acts.slice(0, 12) }, 'fb_copiar'); } catch (e) { j = null; }
    if (j && j.omitido && it.intentos < 4) { it.intentos++; it.estado = 'espera'; sqPaint(); setTimeout(() => sqEnviar(it), 1500); return; }   // el servidor pidió esperar un segundo
    if (j && j.ok === true && !j.omitido) { it.estado = 'ok'; it.partes = (j.partes || []).join(', '); }
    else {
      if (!it.reint && !(j && j.error === 'sin_cuenta')) { it.reint = 1; it.estado = 'espera'; it.msg = 'reintentando en unos segundos…'; sqPaint(); setTimeout(() => sqEnviar(it), 20000); return; }   // un fallo suele ser pasajero
      it.estado = 'error'; it.msg = j ? (j.error === 'sin_cuenta' ? 'falta la cuenta de servicio de Firebase' : 'Firebase no respondió') : 'sin conexión';
      try { if (sqVisible() && Date.now() - (window.__fbAv || 0) > 300000) { window.__fbAv = Date.now(); toast('⚠️ Lo último no se copió a Firebase (' + it.msg + '). Toca la burbuja de arriba para reintentar.'); } } catch (e) {}
    }
    sqPaint();
  }
  function sqAhora() { if (sqCur) sqEnviar(sqCur); SQ.filter((x) => x.estado === 'error').forEach((x) => sqEnviar(x)); }
  function fbCopiarLuego(act) {
    if (!act || SIN_COPIA[act] || /_(listar|leer)$/.test(act)) return;
    if (!sqCur) { sqCur = { id: ++sqId, acts: [], estado: 'espera', intentos: 0, hora: sqHora(), partes: '', msg: '' }; SQ.push(sqCur); if (SQ.length > 15) SQ.shift(); }
    if (!sqCur.acts.includes(act)) sqCur.acts.push(act);
    clearTimeout(sqT); const it = sqCur; sqT = setTimeout(() => sqEnviar(it), 1200); sqPaint();   // varios cambios seguidos se juntan en uno
  }
  async function api0(method, params, body, act) {
    const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), method === 'POST' ? (act === 'foto_subir' || act === 'pend_foto' || act === 'cartas_importar' ? 70000 : 35000) : 20000);
    try {
      let url = URL_API; const init = { method, signal: ctrl.signal, redirect: 'follow', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' };
      if (method === 'GET') url += '?' + new URLSearchParams(Object.assign({ _: Date.now() }, params)).toString();
      else { init.headers = { 'Content-Type': 'text/plain;charset=utf-8' }; init.body = JSON.stringify(body); }
      const res = await fetch(url, init); if (!res.ok) throw new Error('http');
      return await res.json();
    } finally { clearTimeout(to); }
  }
  /* Repara coordenadas a las que la hoja les quitó el punto decimal (13507507 -> 13.507507) y evita que "vacío" cuente como 0. */
  const fixC = (v, max) => { if (v === null || v === '' || v === undefined) return NaN; let n = Number(v); if (!isFinite(n)) return NaN; let g = 0; while (Math.abs(n) > max && g++ < 12) n /= 10; return Math.round(n * 1e7) / 1e7; };
  const normLugares = () => { D.lugares = (D.lugares || []).map((l) => Object.assign({}, l, { lat: fixC(l.lat, 90), lng: fixC(l.lng, 180) })); };
  async function load() {
    try {
      const j = await api('GET', { action: 'hub' });
      if (j && j.ok === true && Array.isArray(j.fotos)) { D = Object.assign({}, D0, j); normLugares(); loaded = true; offline = false; try { localStorage.setItem(LS, JSON.stringify(j)); } catch (e) {} }
      else offline = true;
    } catch (e) { offline = true; }
  }

  /* ---------------- Estado de la interfaz ---------------- */
  const PAGE = (document.body && document.body.dataset.page) || 'home';
  const P = new URLSearchParams(location.search);
  const ss = (k) => { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const ssSet = (k, v) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch (e) {} };
  let cur = PAGE, admin = ss('hb_admin') === '1', adminKey = ss('hb_key');
  const F = { desde: '', hasta: '', lugar: '', cat: '', fav: false };
  let fotosTab = 'album', lugaresTab = 'cal', selLugar = '', pick = null, map = null, markers = {}, selMk = null, tick = null;
  let lugListOpen = false;
  if (PAGE === 'fotos') { if (P.get('tab') === 'cal' || P.get('tab') === 'album') fotosTab = P.get('tab'); if (P.get('lugar')) F.lugar = P.get('lugar'); if (P.get('desde')) F.desde = P.get('desde'); if (P.get('hasta')) F.hasta = P.get('hasta'); }
  if (PAGE === 'lugares') { if (P.get('tab') === 'cal' || P.get('tab') === 'mapa') lugaresTab = P.get('tab'); if (P.get('lugar')) selLugar = P.get('lugar'); }
  const view = () => $('hb-view');

  /* ---------------- Calendario ---------------- */
  function calendar(host, marks, onPick, opts) {
    opts = opts || {};
    const t = nowSV(); let y = opts.y || t.getUTCFullYear(), m = opts.m != null ? opts.m : t.getUTCMonth(), sel = '';
    function draw() {
      const first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, n = dim(y, m);
      let h = '<div class="hb-cal-head"><button class="hb-ib" data-d="-1" aria-label="Mes anterior">‹</button><b>' + MES[m] + ' ' + y + '</b><button class="hb-ib" data-d="1" aria-label="Mes siguiente">›</button></div><div class="hb-cal">';
      DOW.forEach((d) => { h += '<div class="dw">' + d + '</div>'; });
      for (let i = 0; i < first; i++) h += '<button class="blank" tabindex="-1" aria-hidden="true"></button>';
      for (let d = 1; d <= n; d++) {
        const k = ymd(y, m, d), mk = typeof marks === 'function' ? marks(k) : marks[k];
        h += '<button type="button" data-k="' + k + '" class="' + (mk === '🔒' ? 'lock ' : mk ? 'has ' : '') + (k === todayStr() ? 'today ' : '') + (k === sel ? 'sel' : '') + '"' + (mk ? ' data-i="' + esc(mk) + '" aria-label="' + d + ' de ' + MES[m] + ': hay recuerdos"' : '') + '>' + d + '</button>';
      }
      host.innerHTML = h + '</div>';
      host.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { m += Number(b.dataset.d); if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }));
      host.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.k; draw(); onPick(sel); }));
    }
    draw();
  }

  /* ---------------- Tiempo juntos y aniversarios ---------------- */
  function startParts() { return isDate(D.fecha_inicio) ? D.fecha_inicio.split('-').map(Number) : null; }
  function diffNow() {
    const sp = startParts(); if (!sp) return null;
    const a = new Date(Date.UTC(sp[0], sp[1] - 1, sp[2])), b = nowSV();
    if (b < a) return { fut: true };
    let y = b.getUTCFullYear() - a.getUTCFullYear(), mo = b.getUTCMonth() - a.getUTCMonth(), d = b.getUTCDate() - a.getUTCDate();
    let h = b.getUTCHours(), mi = b.getUTCMinutes(), s = b.getUTCSeconds();
    if (d < 0) { d += dim(b.getUTCFullYear(), b.getUTCMonth() - 1 < 0 ? 11 : b.getUTCMonth() - 1) ; mo--; }
    if (mo < 0) { mo += 12; y--; }
    return { y, mo, d, h, mi, s, total: Math.floor((b - a) / 86400000) };
  }
  function annivDate(n) {   // aniversario número n (en meses)
    const sp = startParts(); const tm = sp[1] - 1 + n, y = sp[0] + Math.floor(tm / 12), m = ((tm % 12) + 12) % 12;
    return ymd(y, m, Math.min(sp[2], dim(y, m)));
  }
  const annivLabel = (n) => (n % 12 === 0 ? pl(n / 12, 'año', 'años') : pl(n, 'mes', 'meses'));
  function daysTo(k) { const p = k.split('-').map(Number), t = todayStr().split('-').map(Number); return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(t[0], t[1] - 1, t[2])) / 86400000); }
  function nextAnniv(count) {
    if (!startParts()) return [];
    const out = []; let n = 1;
    while (out.length < count && n < 2400) { const k = annivDate(n); if (daysTo(k) >= 0) out.push({ n, k, dias: daysTo(k), label: annivLabel(n) }); n++; }
    return out;
  }
  function pastAnniv() {
    if (!startParts()) return []; const out = []; for (let n = 1; n < 2400; n++) { const k = annivDate(n); if (daysTo(k) > 0) break; out.push({ n, k, label: annivLabel(n) }); } return out;
  }

  /* ---- Fecha en que nos conocimos (aniversario anual) y tiempo transcurrido de cualquier fecha ---- */
  const conoParts = () => (isDate(D.fecha_conocernos) ? D.fecha_conocernos.split('-').map(Number) : null);
  function conoNext() {   // próximo aniversario de conocernos (>= hoy)
    const p = conoParts(); if (!p) return null;
    const y0 = Number(todayStr().slice(0, 4));
    for (let k = 0; k < 3; k++) {
      const yy = y0 + k, kk = ymd(yy, p[1] - 1, Math.min(p[2], dim(yy, p[1] - 1))), n = yy - p[0];
      if (n >= 1 && kk >= todayStr()) return { n, k: kk, dias: daysTo(kk), label: pl(n, 'año', 'años') };
    }
    return null;
  }
  const conoOn = (k) => { const p = conoParts(); return !!p && k >= D.fecha_conocernos && k.slice(5) === D.fecha_conocernos.slice(5); };
  function diffFrom(k) {
    const p = k.split('-').map(Number), a = Date.UTC(p[0], p[1] - 1, p[2]), b = nowSV(), bt = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
    if (bt < a) return { fut: true };
    let y = b.getUTCFullYear() - p[0], mo = b.getUTCMonth() - (p[1] - 1), d = b.getUTCDate() - p[2];
    if (d < 0) { d += dim(b.getUTCFullYear(), b.getUTCMonth() - 1 < 0 ? 11 : b.getUTCMonth() - 1); mo--; }
    if (mo < 0) { mo += 12; y--; }
    return { y, mo, d, total: Math.round((bt - a) / 86400000) };
  }
  function haceTxt(k) {
    const d = diffFrom(k); if (d.fut) return 'Todavía no llega ✨';
    const parts = [d.y ? pl(d.y, 'año', 'años') : '', d.mo ? pl(d.mo, 'mes', 'meses') : '', d.d ? pl(d.d, 'día', 'días') : ''].filter(Boolean);
    return (parts.length ? 'Hace ' + parts.join(', ') : 'Es hoy 💖') + ' · ' + d.total.toLocaleString('es') + ' días';
  }

  /* ---------------- Modal y clave de admin ---------------- */
  function modal(html, cls) { const m = $('hb-modal'); m.innerHTML = '<div class="mbox' + (cls ? ' ' + cls : '') + '">' + html + '</div>'; m.classList.add('on'); m.setAttribute('aria-hidden', 'false'); return m; }
  function closeModal() { const m = $('hb-modal'); m.classList.remove('on'); m.setAttribute('aria-hidden', 'true'); m.innerHTML = ''; }
  const LIBRE = 'libre', ESTRICTAS = { acceso_set: 1, ella_admin_leer: 1, ella_admin_set: 1, push_guardar: 1, push_borrar: 1, disp_vincular: 1, disp_listar: 1, disp_revocar: 1 };
  function askKey(strict, force) {
    if (!force && adminKey && ((adminKey !== LIBRE && !isDev(adminKey)) || !strict)) return Promise.resolve(adminKey);
    if (!force && !strict && D && D.admin_libre) return Promise.resolve(LIBRE);
    return new Promise((res) => {
      const m = modal('<h3>Clave de administrador</h3><input class="hb-in" id="hb-k" type="password" autocomplete="off" aria-label="Clave"><div class="err" id="hb-ke"></div><div class="row"><button class="hb-btn ghost" id="hb-kc" type="button">Cancelar</button><button class="hb-btn" id="hb-ko" type="button">Aceptar</button></div>');
      const k = $('hb-k'); k.focus();
      const ok = () => { if (!k.value) return; adminKey = k.value; ssSet('hb_key', adminKey); closeModal(); res(adminKey); };
      $('hb-ko').onclick = ok; k.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
      $('hb-kc').onclick = () => { closeModal(); res(''); };
    });
  }
  const ERR = { clave: 'Clave incorrecta.', bloqueado: 'Demasiados intentos. Espera unos minutos.', 'sin-clave': 'El servidor no tiene clave configurada.', ocupado: 'El servidor está ocupado.', sin_permiso: 'No tienes permiso para hacer esto 💖', dispositivo: 'Este dispositivo ya no está vinculado.', fecha: 'Fecha no válida.', datos: 'Datos no válidos.', correo: 'Correo no válido.', limite: 'Demasiados envíos, intenta más tarde.', lleno: 'Hay demasiados pendientes por aprobar.', tamano: 'La foto es demasiado grande.', tipo: 'Formato de foto no válido.', no: 'Solo el administrador principal puede hacer esto.', envio: 'Google no dejó enviar el correo.' };
  async function adminPost(action, data, force) {
    const j = await adminPostRaw(action, data, force);
    if (j && j.ok !== true && FALLA[j.error]) { j._avisado = true; falla(j, () => adminPost(action, data, force)); }
    return j;
  }
  async function adminPostRaw(action, data, force) {
    const clave = await askKey(!!ESTRICTAS[action], !!force); if (!clave) return { ok: false, error: 'cancel' };
    try {
      let j = await api('POST', null, Object.assign({ action, clave }, data));
      for (let i = 0; i < 3 && j && j.error === 'ocupado'; i++) { await new Promise((r) => setTimeout(r, 1500 + i * 1000)); j = await api('POST', null, Object.assign({ action, clave }, data)); }
      if (j && j.error === 'clave_requerida') {   // en modo libre esta función no está habilitada: pide la contraseña real
        adminKey = ''; ssSet('hb_key', '');
        toast('Esta acción pide la contraseña principal.');
        const k2 = await askKey(true, true); if (!k2) return { ok: false, error: 'cancel' };
        j = await api('POST', null, Object.assign({ action, clave: k2 }, data));
      }
      if (j && j.error === 'clave') { adminKey = ''; ssSet('hb_key', ''); }
      if (j && j.error === 'dispositivo') { devGuardar(null); adminOff(); }
      return j || { ok: false, error: 'red' };
    } catch (e) { return { ok: false, error: 'red' }; }
  }
  const errTxt = (j) => (j && j._avisado ? '' : ERR[j && j.error] || 'No se pudo guardar. Revisa tu conexión.');
  /* Errores de infraestructura: siempre el mismo aviso, con una acción clara. Los de contenido (datos, envío…) los muestra cada pantalla. */
  const FALLA = { ocupado: ['El servidor está ocupado.', 'Reintentar'], red: ['Sin conexión.', 'Reintentar'], clave: ['Contraseña incorrecta.', 'Poner contraseña'], bloqueado: ['Demasiados intentos. Espera unos minutos.'], limite: ['Demasiados intentos. Espera un rato.'], sin_permiso: ['No tienes permiso para hacer esto 💖'], dispositivo: ['Este dispositivo ya no está vinculado.', 'Poner contraseña'], no: ['Solo el administrador principal puede hacer esto.'] };
  function falla(j, redo) { const f = FALLA[j.error]; if (!f) return; toast(f[0], f[1] && redo ? { txt: f[1], fn: j.error === 'clave' || j.error === 'dispositivo' ? () => { adminKey = ''; ssSet('hb_key', ''); redo(); } : redo } : null); }
  const toast = (t, acc) => {
    if (!t) return;
    let el = $('r12-toast');
    if (!el) { el = document.createElement('div'); el.id = 'r12-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.style.zIndex = '2147483100';          // por encima de cualquier ventana (modal de admin, visor, etc.)
    el.textContent = t;
    if (acc && acc.fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tt-act'; b.textContent = acc.txt; b.onclick = () => { el.classList.remove('show'); acc.fn(); }; el.appendChild(document.createTextNode(' ')); el.appendChild(b); }
    el.classList.toggle('con-accion', !!(acc && acc.fn)); el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), acc ? 10000 : 5000);
  };

  /* ---------------- Navegación entre páginas ---------------- */
  const PAGES = [['home', 'index.html', '🏠', 'Inicio'], ['adviento', 'adviento.html', '🎄', 'Calendario de adviento', 0, 'adviento'], ['regalo', 'regalo.html', '🎁', 'Regalo y calendario'], ['lugares', 'lugares.html', '📍', 'Lugares visitados'], ['fotos', 'fotos.html', '🖼️', 'Fotos'], ['fechas', 'fechas.html', '📅', 'Fechas importantes'], ['cartas', 'cartas.html', '✉️', 'Cartas diarias'], ['linea', 'linea.html', '⏳', 'Línea de tiempo'], ['favoritos', 'favoritos.html', '♥', 'Favoritos'], ['metas', 'metas.html', '🌟', 'Sueños y metas', 0, 'metas'], ['capsulas', 'capsulas.html', '📮', 'Cápsulas del tiempo', 0, 'capsulas'], ['musica', 'musica.html', '🎵', 'Música', 0, 'musica'], ['retro', 'retro.html', '✨', 'Retrospectiva', 0, 'retro'], ['resumen', 'resumen.html', '✨', 'Nuestro año', 0, 'resumen'], ['pend', 'pendientes.html', '📥', 'Pendientes', 'adm'], ['admin', 'admin.html', '🛠', 'Panel admin', 'adm']];
  const NAV_GROUPS = [
    ['Cada día', ['home', 'cartas', 'fechas']],
    ['Recuerdos', ['fotos', 'lugares', 'linea', 'favoritos']],
    ['Sorpresas', ['regalo', 'adviento', 'capsulas', 'metas', 'musica', 'retro', 'resumen']],
    ['Administración', ['pend', 'admin']]
  ];
  const pageById = (n) => PAGES.find((x) => x[0] === n);
  const pageUrl = (n) => (pageById(n) || PAGES[0])[1];
  function navItem(p) {
    const cur = p[0] === PAGE;
    return '<a href="' + p[1] + '" class="' + (p[4] ? 'adm-only ' : '') + (cur ? 'cur' : '') + '"' + (cur ? ' aria-current="page"' : '') + '><span aria-hidden="true">' + p[2] + '</span>' + p[3] + nbHtml(p[0]) + '</a>';
  }
  function buildNav() {
    const groups = NAV_GROUPS.map(([label, ids]) => {
      const items = ids.map(pageById).filter((p) => p && featOn(p) && (!p[4] || admin));
      return items.length ? '<div class="hb-nav-group"><span class="hb-nav-label">' + label + '</span>' + items.map(navItem).join('') + '</div>' : '';
    }).join('');
    const extras = (FN().temas ? '<button type="button" class="hb-nav-link" id="hb-nav-look"><span aria-hidden="true">🎨</span>Apariencia</button>' : '') + '<button type="button" class="hb-nav-link" id="hb-nav-help"><span aria-hidden="true">🛠</span>' + (admin ? 'Panel admin' : 'Admin') + '</button>';
    $('hb-nav').innerHTML = '<div class="hb-nav-head"><div class="hb-nav-brand"><b>Nuestro rincón</b><small>Un lugar para los dos</small></div><button type="button" class="hb-nav-close" id="hb-nav-close" aria-label="Cerrar menú">✕</button></div>' + groups + '<div class="hb-nav-group"><span class="hb-nav-label">Preferencias</span>' + extras + '</div>';
    $('hb-nav-close').addEventListener('click', () => toggleNav(false));
    $('hb-nav-help').addEventListener('click', () => onAdminMenu());
    const lk = $('hb-nav-look');
    if (lk) lk.addEventListener('click', () => { toggleNav(false); aparienciaPanel(); });
    syncNavA11y();
  }
  const navDesktop = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null;
  function syncNavA11y() {
    const nav = $('hb-nav');
    if (!nav) return;
    const open = nav.classList.contains('on');
    const desktop = !!(navDesktop && navDesktop.matches);
    nav.setAttribute('aria-hidden', desktop || open ? 'false' : 'true');
    try { nav.inert = !desktop && !open; } catch (e) {}
    const more = $('hb-tb-more');
    if (more) more.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function toggleNav(on) {
    const nav = $('hb-nav');
    const wasInside = nav.contains(document.activeElement);
    nav.classList.toggle('on', on);
    $('hb-scrim').classList.toggle('on', on);
    $('hb-burger').setAttribute('aria-expanded', on ? 'true' : 'false');
    $('hb-burger').setAttribute('aria-label', on ? 'Cerrar menú' : 'Menú');
    $('hb-burger').textContent = on ? '✕' : '☰';
    syncNavA11y();
    if (on) { const first = nav.querySelector('a, button'); if (first) setTimeout(() => first.focus(), 60); }
    else if (wasInside) $('hb-burger').focus();
  }
  if (navDesktop) {
    const onNavMQ = () => syncNavA11y();
    if (navDesktop.addEventListener) navDesktop.addEventListener('change', onNavMQ);
    else if (navDesktop.addListener) navDesktop.addListener(onNavMQ);
  }
  function closeHub() { location.href = 'regalo.html'; }
  /* Cambia de sección: si es la página actual solo se redibuja; si no, se abre su propio HTML. */
  function goto(name) {
    if (name === cur) { render(); return; }
    let qs = '';
    if (name === 'fotos') qs = '?' + new URLSearchParams({ lugar: F.lugar || '', tab: fotosTab, desde: F.desde || '', hasta: F.hasta || '' });
    else if (name === 'lugares') qs = '?' + new URLSearchParams({ lugar: selLugar || '', tab: lugaresTab });
    location.href = pageUrl(name) + qs;
  }
  function render() {
    clearInterval(tick); clearTimeout(viajeT); viajeOn = false; if (map) { try { map.remove(); } catch (e) {} map = null; markers = {}; selMk = null; cluster = null; baseLayer = null; routeLine = null; }
    const s = PAGES.find((x) => x[0] === cur); $('hb-title').textContent = s ? s[3] : 'Inicio';
    document.title = (s ? s[3] + ' · ' : '') + 'Nuestro rincón';
    const v = view(); v.innerHTML = '<div class="hb-wrap" id="hb-w"></div>';
    if (s && s[5] && !FN()[s[5]]) w0Off(); else ({ home: vHome, lugares: vLugares, fotos: vFotos, fechas: vFechas, cartas: vCartas, linea: vLinea, favoritos: vFavoritos, metas: vMetas, capsulas: vCapsulas, musica: vMusica, retro: vRetro, pend: vPend, admin: vAdmin, adviento: vAdviento, resumen: vResumen })[cur]();
    v.scrollTop = 0;
    marcarVisita(cur);
  }
  const W = () => $('hb-w');
  function w0Off() { W().innerHTML = emptyHtml('🌙', 'Esta sección está descansando', 'Por ahora no está disponible. Vuelve pronto.'); }
  const rerender = () => { const st = view().scrollTop; render(); view().scrollTop = st; };

  /* ---------------- INICIO ---------------- */
  function vHome() {
    const w = W();
    const cards = {
      sorpresa: () => {   // la sorpresa del 12/12: se ve su estado y lleva directo al regalo
        if (!FN().tarjeta_sorpresa) return '';
        const t = todayStr(), y = Number(t.slice(0, 4)); let k = y + '-12-12'; if (k < t) k = (y + 1) + '-12-12';
        const dias = daysTo(k);
        if (D.habilitado_12) return '<div class="hb-card"><h3>🎁 Sorpresa del 12/12</h3><div class="hb-big">¡Ya está lista!</div><p>Ábrela cuando quieras.</p><button class="hb-btn" data-go="regalo" type="button">Abrir la sorpresa</button></div>';
        if (dias <= 30) return '<div class="hb-card"><h3>🎁 Sorpresa del 12/12</h3><div class="hb-big">' + (dias === 0 ? '¡Es hoy!' : dias === 1 ? 'Mañana' : 'Faltan ' + dias + ' días') + '</div><p>🔒 Se desbloqueará cuando llegue el momento.</p></div>';
        return '';
      },
      adviento: () => {
        const t = todayStr(); if (!FN().adviento || !advVisible(t)) return '';
        const n = t >= advY(t) + '-12-01' && t <= advY(t) + '-12-24' ? Number(t.slice(8)) : 0;
        return '<div class="hb-card av-home"><h3>🎄 Calendario de adviento</h3><p>' + (n ? 'Hoy se abre la ventana del <b>' + n + '</b> 🎁' : t < advY(t) + '-12-01' ? '(Vista previa: aparece para ella el 1 de diciembre)' : 'Puedes volver a ver todas las ventanas 💖') + '</p><button class="hb-btn" data-go="adviento" type="button">🎄 Abrir el calendario</button></div>';
      },
      cartas: () => {
        const hoy = hoyCartas(), t = dispCartas().find((x) => x.fecha === hoy);
        if (!t) return '';
        return '<div class="hb-card"><h3>💌 Carta de hoy</h3><p><b>' + esc(t.titulo || 'Para ti') + '</b></p><button class="hb-btn" data-act="carta" type="button">Leer la carta de hoy</button> <button class="hb-btn ghost" data-go="cartas" type="button">Ver todas</button></div>';
      },
      fechas: () => {
        if (!FN().tarjeta_fechas) return '';
        const n = upcoming(40).filter((a) => (a.tipo === 'f' || a.tipo === 'c') && a.dias <= HOME_AVISO_DIAS).slice(0, 3);
        if (!n.length) return '';
        return '<div class="hb-card"><h3>📅 Fechas importantes</h3>' + n.map((a) => '<p><b>' + esc(a.titulo) + '</b> · ' + fmtDate(a.k) + ' · ' + cuando(a.dias) + '</p>').join('') + '<button class="hb-btn ghost" data-go="fechas" type="button">Ver fechas</button></div>';
      },
      musica: () => { if (!FN().musica) return ''; const c = cancionDelDia(); return c ? '<div class="hb-card"><h3>🎶 Canción del día</h3>' + songHtml(c) + '</div>' : ''; },
      capsula: () => { if (!FN().capsulas) return ''; const L = (D.capsulas || []).filter((c) => daysTo(c.abre) <= 0); return L.length ? '<div class="hb-card"><h3>📮 Una cápsula te espera</h3><p>' + esc(L[0].titulo) + '</p><button class="hb-btn" data-go="capsulas" type="button">Abrir cápsulas</button></div>' : ''; },
      juntos: () => FN().contador ? '<div class="hb-card" id="hb-juntos"></div>' : '',
      aniversarios: () => {
        if (!startParts()) return '';
        const n = nextAnniv(1)[0], p = pastAnniv(), last = p[p.length - 1];
        if (last && last.k === todayStr()) return '<div class="hb-card"><h3>🎂 Aniversario</h3><div class="hb-big">🎉 ¡Hoy cumplimos ' + esc(last.label) + '!</div><p>Gracias por cada día. Te amo.</p>' + (FN().aniv_mes ? '<button class="hb-btn" data-aniv="' + last.n + '" type="button">💌 Abrir mi mini sorpresa</button>' : '') + '</div>';
        if (n && n.dias <= HOME_AVISO_DIAS) return '<div class="hb-card"><h3>🎂 Aniversario</h3><div class="hb-big">' + esc(n.label) + ' juntos</div><p>' + fmtDate(n.k) + ' · ' + cuando(n.dias) + '</p></div>';
        return '';
      }
    };
    const dateLabel = (() => {
      let s;
      try { s = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/El_Salvador' }).format(new Date(nowSV().getTime() - TZ_OFF)); }
      catch (e) { s = fmtDate(todayStr()); }
      return s.charAt(0).toUpperCase() + s.slice(1);
    })();
    const hayCarta = dispCartas().some((x) => x.fecha === hoyCartas());
    const feed = (semanaCard() + HOME_ORDER.filter((k) => k !== 'juntos').map((k) => (cards[k] ? cards[k]() : '')).filter(Boolean).join(''));
    const hints = { cartas: 'Una para cada día', fotos: 'Nuestros momentos', lugares: 'Donde hemos estado', regalo: 'La sorpresa y el calendario' };
    const quick = ['cartas', 'fotos', 'lugares', 'regalo'].map(pageById).filter((p) => p && featOn(p) && (!p[4] || admin)).map((p) => '<a class="home-quick-item" href="' + p[1] + '"><span aria-hidden="true">' + p[2] + '</span><b>' + p[3] + '</b><small>' + (hints[p[0]] || '') + '</small>' + nbHtml(p[0]) + '</a>').join('');
    const groups = NAV_GROUPS.filter(([label]) => label !== 'Administración').map(([label, ids]) => {
      const items = ids.map(pageById).filter((p) => p && p[0] !== 'home' && featOn(p) && (!p[4] || admin));
      return items.length ? '<div class="home-group"><b>' + label + '</b><div class="home-group-links">' + items.map((p) => '<a href="' + p[1] + '"><span aria-hidden="true">' + p[2] + '</span> ' + p[3] + nbHtml(p[0]) + '</a>').join('') + '</div></div>' : '';
    }).join('');
    w.innerHTML = (offline && !loaded ? '<p class="hb-small hb-mb-1">Sin conexión · mostrando lo último guardado.</p>' : '') +
      '<section class="home-hero" aria-labelledby="home-greeting"><p class="home-kicker">' + MESES_D[Number(todayStr().slice(5, 7)) - 1][1] + ' ' + MESES_D[Number(todayStr().slice(5, 7)) - 1][0] + ' · Nuestro rincón</p><h2 class="home-greeting" id="home-greeting">Hola, mi amor</h2><p class="home-date">' + dateLabel + '</p><p class="home-week">' + semanaTxt() + '</p>' + (FN().contador ? '<div id="hb-juntos" class="home-counter"></div>' : '<p class="home-date">Un lugar para guardar lo nuestro.</p>') + '<div class="home-actions">' + (hayCarta ? '<button class="hb-btn" data-act="carta" type="button">💌 Leer la carta de hoy</button>' : '<a class="hb-btn" href="cartas.html">💌 Ver cartas</a>') + '<a class="hb-btn ghost" href="regalo.html">🎁 Abrir el regalo</a></div></section>' +
      hoyStrip() +
      (quick ? '<nav class="home-quick" aria-label="Accesos rápidos">' + quick + '</nav>' : '') +
      (feed ? '<div class="home-section"><h3>Lo de hoy</h3></div><div class="home-feed">' + feed + '</div>' : '') +
      recuerdoCard() +
      '<div class="home-section"><h3>Explorar</h3></div><div class="home-groups">' + groups + '</div>' +
      '<div class="hb-card home-add"><h3>＋ Un recuerdo tuyo</h3><p>¿Una nota o una foto que quieras agregar a nuestro rincón?</p><button class="hb-btn" data-act="add" type="button">Agregar un recuerdo</button></div>';
    w.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => goto(b.dataset.go)));
    w.querySelectorAll('[data-act="regalo"]').forEach((b) => b.addEventListener('click', closeHub));
    w.querySelectorAll('[data-act="carta"]').forEach((b) => b.addEventListener('click', () => openCarta(hoyCartas())));
    w.querySelectorAll('[data-aniv]').forEach((b) => b.addEventListener('click', () => openAniv(Number(b.dataset.aniv))));
    w.querySelectorAll('[data-act="add"]').forEach((b) => b.addEventListener('click', addRecuerdo));
    bindRecuerdo(w);
    const j = $('hb-juntos'); if (j) { paintJuntos(j); tick = setInterval(() => paintJuntos(j), 1000); }
  }
  function paintJuntos(el) {
    const d = diffNow(); let h = '<p class="home-counter-label">⏳ Días juntos</p>';
    if (!d) h += '<p class="home-counter-detail">Falta la fecha en la que empezamos.</p>';
    else if (d.fut) h += '<p class="home-counter-detail">Nuestra historia empieza pronto…</p>';
    else h += '<div class="home-counter-value">Llevamos ' + [d.y ? pl(d.y, 'año', 'años') : '', d.mo ? pl(d.mo, 'mes', 'meses') : '', pl(d.d, 'día', 'días')].filter(Boolean).join(', ') + '</div><p class="home-counter-detail">' + pl(d.h, 'hora', 'horas') + ', ' + pl(d.mi, 'minuto', 'minutos') + ' y ' + pl(d.s, 'segundo', 'segundos') + '</p><p class="hb-small">' + d.total.toLocaleString('es') + ' días en total</p>';
    h += '<button class="hb-btn ghost hb-adm" id="hb-fi" type="button">✎ Nuestras fechas</button>';
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; const b = $('hb-fi'); if (b) b.onclick = editInicio; }
  }
  function editInicio() {   // «Nuestras fechas»: nos conocimos + aniversario de novios
    modal('<h3>💞 Nuestras fechas</h3><p class="hb-small">Asigna las dos fechas que nos marcan. Se usan en los contadores, el calendario, la línea de tiempo y los avisos.</p>' +
      '<label>✨ Día en que nos conocimos<input class="hb-in" id="hb-fk" type="date" value="' + esc(D.fecha_conocernos || '') + '" aria-label="Fecha en que nos conocimos"></label>' +
      '<label>💍 Aniversario de novios (cuando empezamos)<input class="hb-in" id="hb-fd" type="date" value="' + esc(D.fecha_inicio) + '" aria-label="Aniversario de novios"></label>' +
      '<div class="err" id="hb-fe"></div><div class="row"><button class="hb-btn ghost" id="hb-fc" type="button">Cancelar</button><button class="hb-btn" id="hb-fg" type="button">Guardar</button></div>');
    $('hb-fc').onclick = closeModal;
    $('hb-fg').onclick = async () => {
      const kc = $('hb-fk').value, kn = $('hb-fd').value, err = $('hb-fe');
      if ((kc && !isDate(kc)) || (kn && !isDate(kn))) { err.textContent = 'Revisa las fechas.'; return; }
      if (kc && kn && kc > kn) { err.textContent = 'Nos conocimos antes de ser novios 😉 Revisa el orden de las fechas.'; return; }
      const data = {}; if (kc !== (D.fecha_conocernos || '')) data.fecha_conocernos = kc; if (kn !== (D.fecha_inicio || '')) data.fecha_inicio = kn;
      if (!Object.keys(data).length) { closeModal(); toast('Sin cambios'); return; }
      closeModal(); const j = await adminPost('config_guardar', data);
      if (j.ok) { await load(); rerender(); toast('Fechas guardadas 💞'); } else if (j.error !== 'cancel') toast(errTxt(j));
    };
  }

  /* ---------------- FECHAS IMPORTANTES ---------------- */
  function occurrence(f) {   // próxima fecha (>= hoy) de una fecha importante
    if (!f.repite) return f.fecha;
    const p = f.fecha.split('-').map(Number), y = Number(todayStr().slice(0, 4));
    for (let k = 0; k < 2; k++) { const yy = y + k, kk = ymd(yy, p[1] - 1, Math.min(p[2], dim(yy, p[1] - 1))); if (kk >= todayStr()) return kk; }
    return f.fecha;
  }
  function upcoming(count) {
    const out = [];
    D.fechas.forEach((f) => { if (!isDate(f.fecha)) return; const k = occurrence(f), d = daysTo(k); if (d >= 0) out.push({ titulo: f.titulo, k, dias: d, tipo: 'f', id: f.id, nota: f.nota }); });
    nextAnniv(count).forEach((a) => out.push({ titulo: a.label + ' juntos', k: a.k, dias: a.dias, tipo: 'a' }));
    { const c = conoNext(); if (c) out.push({ titulo: c.label + ' de conocernos', k: c.k, dias: c.dias, tipo: 'c' }); }
    return out.sort((a, b) => a.dias - b.dias).slice(0, count);
  }
  const cuando = (d) => (d === 0 ? '¡hoy!' : d === 1 ? 'mañana' : 'en ' + d + ' días');
  function nuestrasFechasHtml() {
    const slot = (ico, titulo, k, sub, cls) => '<div class="fd-slot ' + cls + '"><span class="fd-ico" aria-hidden="true">' + ico + '</span><b>' + titulo + '</b>' +
      (isDate(k) ? '<div class="fd-date">' + fmtDate(k) + '</div><small>' + sub + '</small>' : '<div class="fd-date fd-empty">Sin asignar</div><small>Se asigna con «✎ Asignar fechas».</small>') + '</div>';
    const c = conoNext(), n = nextAnniv(1)[0];
    const subC = isDate(D.fecha_conocernos) ? haceTxt(D.fecha_conocernos) + (c ? ' · cumplimos ' + c.label + ' ' + cuando(c.dias) : '') : '';
    const subN = isDate(D.fecha_inicio) ? haceTxt(D.fecha_inicio) + (n ? ' · próximo: ' + n.label + ' ' + cuando(n.dias) : '') : '';
    return '<div class="hb-card fd-card"><h3>💞 Nuestras fechas</h3><div class="fd-grid">' + slot('✨', 'Nos conocimos', D.fecha_conocernos, subC, 'fd-a') + slot('💍', 'Aniversario de novios', D.fecha_inicio, subN, 'fd-b') + '</div><button class="hb-btn hb-adm" id="f-fechas" type="button">✎ Asignar fechas</button></div>';
  }
  function vFechas() {
    const w = W(), anSet = new Set(); if (startParts()) for (let n = 1; n < 600; n++) anSet.add(annivDate(n));
    const fechasEn = (k) => D.fechas.filter((f) => isDate(f.fecha) && (f.fecha === k || (f.repite && f.fecha.slice(5) === k.slice(5))));
    const prox = upcoming(8);
    w.innerHTML = nuestrasFechasHtml() + '<div style="margin-bottom:.7rem"><button class="hb-btn hb-adm" id="f-new" type="button">＋ Nueva fecha</button></div><div id="hb-c"></div><div id="hb-day" style="margin-top:.8rem"></div>' +
      '<div class="hb-card" style="margin-top:.8rem"><h3>Próximas</h3>' + (prox.length ? '<div class="hb-list">' + prox.map((a) => '<button type="button" class="hb-item" data-id="' + esc(a.id || '') + '">' + (a.tipo === 'a' ? '🎂 ' : a.tipo === 'c' ? '💞 ' : '💌 ') + esc(a.titulo) + '<small>' + fmtDate(a.k) + ' · ' + cuando(a.dias) + '</small></button>').join('') + '</div>' : '<p>Aún no hay fechas. Cuando se configure el inicio, los aniversarios aparecen solos.</p>') + '</div>' +
      '<div class="hb-card"><h3>📬 Recordatorios por correo</h3><p>Pon tu correo y te avisamos antes de cada fecha importante.</p><div class="row2"><input class="hb-in" id="c-m" type="email" placeholder="tu correo" autocomplete="email" aria-label="Tu correo"><button class="hb-btn" id="c-g" type="button" style="margin:0">Guardar</button></div><div class="hb-small" id="c-e" style="min-height:1.2em;margin-top:.3rem"></div><button class="hb-btn ghost hb-adm" id="c-adm" type="button">⚙ Correos y avisos (admin)</button></div>';
    calendar($('hb-c'), (k) => (fechasEn(k).length ? '💌' : conoOn(k) ? '💞' : (anSet.has(k) || k === D.fecha_inicio) ? '🎂' : ''), (k) => {
      const fs = fechasEn(k), an = anSet.has(k), co = conoOn(k), ini = k === D.fecha_inicio;
      $('hb-day').innerHTML = '<div class="hb-card"><h3>' + fmtDate(k) + '</h3>' + (fs.length || an || co || ini ? fs.map((f) => '<div class="hb-item" style="margin-bottom:.4rem"><b>💌 ' + esc(f.titulo) + '</b>' + (f.nota ? '<small>' + esc(f.nota) + '</small>' : '') + '<small>Avisar: ' + esc(f.avisar) + '</small><button class="hb-btn ghost hb-adm" data-ed="' + esc(f.id) + '" type="button">✎ Editar</button></div>').join('') + (co ? '<div class="hb-item">💞 ' + (k === D.fecha_conocernos ? 'Nos conocimos' : 'Aniversario de conocernos · ' + pl(Number(k.slice(0, 4)) - conoParts()[0], 'año', 'años')) + '</div>' : '') + (ini ? '<div class="hb-item">💍 Empezamos a ser novios</div>' : '') + (an ? '<div class="hb-item">🎂 Aniversario</div>' : '') : '<p>Sin fechas este día.</p>') + '</div>';
      $('hb-day').querySelectorAll('[data-ed]').forEach((b) => { b.onclick = () => editFecha(D.fechas.find((f) => f.id === b.dataset.ed)); });
    }, {});
    w.querySelectorAll('.hb-item[data-id]').forEach((b) => { if (b.dataset.id) b.onclick = () => { if (admin) editFecha(D.fechas.find((f) => f.id === b.dataset.id)); }; });
    $('f-new').onclick = () => editFecha(null);
    if ($('f-fechas')) $('f-fechas').onclick = editInicio;
    if (D.correo_ella_edita === false) { const row = $('c-m').parentElement; row.style.display = 'none'; $('c-e').textContent = 'Tu correo ya está registrado para los avisos 💌'; }
    $('c-adm').onclick = adminCorreos;
    $('c-g').onclick = async () => {
      const m = $('c-m').value.trim(), e = $('c-e');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m)) { e.textContent = 'Escribe un correo válido.'; return; }
      e.textContent = 'Guardando…';
      try { const j = await api('POST', null, { action: 'correo_set', correo: m }); e.textContent = j && j.ok ? '¡Listo! Te enviamos un correo de confirmación 💌' : errTxt(j); }
      catch (x) { e.textContent = 'Sin conexión. Intenta otra vez.'; }
    };
  }
  function editFecha(f) {
    const d = f || { id: '', titulo: '', fecha: '', nota: '', repite: true, avisar: 'ambos', dias_antes: D.dias_antes || 1 };
    modal('<h3>' + (d.id ? 'Editar fecha' : 'Nueva fecha importante') + '</h3><label>Título<input class="hb-in" id="x-t" maxlength="100" value="' + esc(d.titulo) + '"></label><label>Fecha<input class="hb-in" id="x-d" type="date" value="' + esc(d.fecha) + '"></label>' +
      '<label>Nota<textarea class="hb-in" id="x-n" rows="2" maxlength="300">' + esc(d.nota) + '</textarea></label><div class="cks"><label><input type="checkbox" id="x-r"' + (d.repite ? ' checked' : '') + '>Se repite cada año</label></div>' +
      '<div class="row"><label>Avisar a<select class="hb-in" id="x-a">' + ['ambos', 'ella', 'yo', 'nadie'].map((o) => '<option' + (d.avisar === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label><label>Días antes<input class="hb-in" id="x-b" type="number" min="0" max="30" value="' + esc(d.dias_antes) + '"></label></div><div class="err" id="x-e"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="x-x" type="button">Cancelar</button><button class="hb-btn" id="x-g" type="button">Guardar</button></div>' + (d.id ? '<button class="hb-btn danger" id="x-del" type="button">Borrar fecha</button>' : ''));
    $('x-x').onclick = closeModal;
    if ($('x-del')) $('x-del').onclick = async () => { if (!confirm('¿Borrar esta fecha?')) return; closeModal(); const j = await adminPost('fecha_borrar', { id: d.id }); if (j.ok) { await load(); rerender(); toast('Fecha borrada'); } else if (j.error !== 'cancel') toast(errTxt(j)); };
    $('x-g').onclick = async () => {
      const t = $('x-t').value.trim(), k = $('x-d').value; if (!t) { $('x-e').textContent = 'Escribe un título.'; return; } if (!isDate(k)) { $('x-e').textContent = 'Elige la fecha.'; return; }
      closeModal(); const j = await adminPost('fecha_guardar', { id: d.id, titulo: t, fecha: k, nota: $('x-n').value.trim(), repite: $('x-r').checked, avisar: $('x-a').value, dias_antes: Number($('x-b').value) });
      if (j.ok) { await load(); rerender(); toast('Fecha guardada'); } else if (j.error !== 'cancel') toast(errTxt(j));
    };
  }
  /* ---------------- ADMINISTRADOR DE CORREOS (los dos) ---------------- */
  const cuandoAviso = (p) => (p.aviso_en < 0 ? 'el aviso ya pasó' : p.aviso_en === 0 ? 'se avisa HOY' : 'se avisa en ' + pl(p.aviso_en, 'día', 'días'));
  const quien = (a) => (a === 'yo' ? 'solo a mí' : a === 'ella' ? 'solo a ella' : 'a los dos');
  async function adminCorreos() {
    const r = await adminPost('correos_leer', {}); if (!r.ok) { if (r.error !== 'cancel') toast(errTxt(r)); return; }
    let c = r.correos || {}, est = r.estado || {};
    const chip = (v) => (v ? '<span class="mc-chip ok">✓ configurado</span>' : '<span class="mc-chip no">⚠ falta</span>');
    const person = (rol, titulo, val) => '<div class="mc-p"><div class="mc-h"><b>' + titulo + '</b>' + chip(val) + '</div><input class="hb-in" id="m-' + rol + '" type="email" placeholder="correo@ejemplo.com" autocomplete="off" value="' + esc(val) + '" aria-label="Correo ' + titulo + '"><div class="row"><button class="hb-btn" data-sv="' + rol + '" type="button" style="margin:0">Guardar</button><button class="hb-btn ghost" data-ts="' + rol + '" type="button" style="margin:0"' + (val ? '' : ' disabled') + '>✉ Probar</button><button class="hb-btn ghost" data-rm="' + rol + '" type="button" style="margin:0"' + (val ? '' : ' disabled') + '>Quitar</button></div></div>';
    const draw = (nota) => {
      const prox = (est.proximos || []).map((p) => '<li><b>' + esc(p.titulo) + '</b><small>' + fmtDate(p.fecha) + ' · ' + cuandoAviso(p) + ' · ' + quien(p.avisar) + '</small></li>').join('');
      modal('<h3>📬 Administrador de correos</h3><p class="hb-small">Los avisos salen desde tu cuenta de Google. Aquí ves y cambias el correo de los dos.</p>' +
        person('yo', 'Yo', c.yo) + person('ella', 'Ella', c.ella) +
        '<div class="mc-p"><div class="mc-h"><b>Avisos</b></div><div class="cks"><label><input type="checkbox" id="m-a"' + (D.aniversarios_correo ? ' checked' : '') + '>Avisar aniversarios mensuales y anuales</label><label><input type="checkbox" id="m-ed"' + (D.correo_ella_edita !== false ? ' checked' : '') + '>Ella puede cambiar su correo desde el sitio</label><label><input type="checkbox" id="m-lk"' + (D.correo_enlace ? ' checked' : '') + '>Incluir botón con enlace al sitio en los correos</label></div><label>Días de anticipación por defecto<input class="hb-in" id="m-b" type="number" min="0" max="30" value="' + esc(D.dias_antes == null ? 1 : D.dias_antes) + '"></label><button class="hb-btn ghost" id="m-cfg" type="button" style="margin:0">Guardar avisos</button></div>' +
        '<div class="mc-p"><div class="mc-h"><b>Estado</b>' + (est.trigger ? '<span class="mc-chip ok">⏰ avisos diarios activos</span>' : '<span class="mc-chip no">⚠ avisos diarios apagados</span>') + '</div>' +
        '<small class="hb-small">Hora de envío: 8:00 a. m. · Correos que quedan hoy: ' + (est.cuota == null ? '—' : esc(est.cuota)) + '</small>' +
        '<button class="hb-btn ghost" id="m-t" type="button" style="margin:0">' + (est.trigger ? '↻ Reinstalar avisos diarios' : '⏰ Activar avisos diarios') + '</button>' +
        '<div class="mc-h" style="margin-top:.3rem"><b>Próximos avisos</b></div>' + (prox ? '<ul class="mc-l">' + prox + '</ul>' : '<small class="hb-small">No hay fechas próximas con aviso.</small>') + '</div>' +
        '<div class="err" id="m-r" role="status">' + (nota || '') + '</div><div class="row"><button class="hb-btn ghost" id="m-pa" type="button" style="margin:0">✉ Prueba a los dos</button><button class="hb-btn" id="m-x" type="button" style="margin:0">Cerrar</button></div>');
      if (nota) $('m-r').style.color = '#9fe3a5';
      wire();
    };
    const say = (t, ok) => { const e = $('m-r'); if (!e) return; e.style.color = ok ? '#9fe3a5' : ''; e.textContent = t; };
    const refresh = async (nota) => { const q = await adminPost('correos_leer', {}); if (q.ok) { c = q.correos || {}; est = q.estado || {}; await load(); draw(nota); } else say(errTxt(q)); };
    const wire = () => {
      const m = $('hb-modal');
      $('m-x').onclick = closeModal;
      m.querySelectorAll('[data-sv]').forEach((b) => { b.onclick = async () => {
        const rol = b.dataset.sv, v = $('m-' + rol).value.trim();
        if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { say('Ese correo no es válido.'); return; }
        const j = await adminPost('correos_guardar', { [rol]: v }); if (j.ok) refresh('Guardado ✓'); else say(errTxt(j));
      }; });
      m.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = async () => {
        const rol = b.dataset.rm; if (!confirm('¿Quitar el correo de ' + (rol === 'yo' ? 'ti' : 'ella') + '? Ya no recibirá avisos.')) return;
        const j = await adminPost('correos_guardar', { [rol]: '' }); if (j.ok) refresh('Correo quitado'); else say(errTxt(j));
      }; });
      const test = async (rol) => { const j = await adminPost('correo_prueba', { rol }); if (j.ok) say('Prueba enviada a ' + pl(j.enviados, 'correo', 'correos') + ' ✓ (revisa también spam). Quedan ' + j.cuota + ' hoy.', true); else say(j.error === 'sin-correos' ? 'Primero guarda ese correo.' : errTxt(j) + (j.detalle ? ' ' + j.detalle : '')); };
      m.querySelectorAll('[data-ts]').forEach((b) => { b.onclick = () => test(b.dataset.ts); });
      $('m-pa').onclick = () => test('ambos');
      $('m-cfg').onclick = async () => {
        const dias = Number($('m-b').value); if (!(dias >= 0 && dias <= 30)) { say('Los días van de 0 a 30.'); return; }
        const j = await adminPost('config_guardar', { aniversarios_correo: $('m-a').checked, correo_ella_edita: $('m-ed').checked, correo_enlace: $('m-lk').checked, dias_antes: dias });
        if (j.ok) refresh('Avisos guardados ✓'); else say(errTxt(j));
      };
      $('m-t').onclick = async () => { const j = await adminPost('recordatorios_activar', {}); if (j.ok) refresh('Avisos diarios activados (8:00 a. m.) ✓'); else say(errTxt(j)); };
    };
    draw('');
  }

  /* ---------------- CARTAS DIARIAS 2027 ---------------- */
  let CD = { ok: false, hoy: '', inicio: '2026-11-29', fin: '2027-12-31', disponibles: [] };
  try { const c = JSON.parse(localStorage.getItem('hub_cartas_idx') || 'null'); if (c && Array.isArray(c.disponibles)) CD = Object.assign(CD, c, { ok: false }); } catch (e) {}
  async function loadCartas() {
    try { const j = await api('GET', { action: 'cartas_dias' }); if (j && j.ok === true && Array.isArray(j.disponibles)) { CD = Object.assign({}, j, { ok: true }); try { localStorage.setItem('hub_cartas_idx', JSON.stringify(j)); } catch (e) {} } } catch (e) {}
  }
  const hoyCartas = () => (SIM ? todayStr() : (CD.ok && CD.hoy ? CD.hoy : todayStr()));
  const dispCartas = () => CD.disponibles.filter((x) => x.fecha <= hoyCartas()).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const daysBetween = (a, b) => { const p = a.split('-').map(Number), q = b.split('-').map(Number); return Math.round((Date.UTC(q[0], q[1] - 1, q[2]) - Date.UTC(p[0], p[1] - 1, p[2])) / 86400000); };
  const cartaCache = () => { try { return JSON.parse(localStorage.getItem('hub_cartas') || '{}'); } catch (e) { return {}; } };
  function vCartas() {
    const w = W(), hoy = hoyCartas(), disp = new Set(dispCartas().map((x) => x.fecha));
    let top;
    if (hoy < CD.inicio) top = '<p>Las cartas diarias empiezan el ' + fmtDate(CD.inicio) + ' (faltan ' + pl(daysBetween(hoy, CD.inicio), 'día', 'días') + ').</p>';
    else if (disp.has(hoy)) top = '<p>Tu carta de hoy ya está lista.</p><button class="hb-btn" id="c-hoy" type="button">💌 Leer la carta de hoy</button>';
    else top = '<p>La carta de hoy llegará pronto.</p>';
    w.innerHTML = '<div class="hb-card"><h3>💌 Cartas diarias</h3>' + top + ' <button class="hb-btn ghost" id="c-reg" type="button">Abrir mi regalo ✉</button><p class="hb-small" style="margin-top:.5rem">' + (FN().lecturas ? '✅ ya la abriste · ' : '') + '💌 por abrir · 🔒 llega en su día' + (admin ? ' · 👀 futura (solo admin)' : '') + '</p></div><div style="margin-bottom:.7rem"><button class="hb-btn ghost hb-adm" id="c-imp" type="button">📥 Importar cartas</button></div><div id="hb-c"></div>';
    $('c-reg').onclick = closeHub; if ($('c-hoy')) $('c-hoy').onclick = () => openCarta(hoy); $('c-imp').onclick = importCartas;
    const inRange = hoy >= CD.inicio && hoy <= CD.fin, base = (inRange ? hoy : CD.inicio).split('-').map(Number);
    const visto = (k) => { try { return localStorage.getItem('carta_vista_' + k) === '1'; } catch (e) { return false; } };
    const ya = (k) => FN().lecturas && visto(k);
    calendar($('hb-c'), (k) => (k < CD.inicio || k > CD.fin ? '' : disp.has(k) ? (ya(k) ? '✅' : '💌') : (CD.bloqueadas || []).includes(k) ? '🔒' : k > hoy ? (admin ? '👀' : '🔒') : ''), (k) => {
      if (disp.has(k)) openCarta(k);
      else if ((CD.bloqueadas || []).includes(k) && !admin) { window.FX && FX.lock(); toast('Esta carta se abrirá cuando yo la habilite 🔒'); }
      else if (admin && k >= CD.inicio && k <= CD.fin) { if (k > hoy) previewCarta(k); else editCarta(k); }
      else if (k > hoy && k >= CD.inicio && k <= CD.fin) toast('Esta carta se abre el ' + fmtDate(k));
      else if (k >= CD.inicio && k <= CD.fin) toast('Esta carta aún no está escrita');
    }, { y: base[0], m: base[1] - 1 });
    const f0 = P.get('f'); if (f0 && isDate(f0) && !vCartas.done && disp.has(f0)) { vCartas.done = 1; openCarta(f0); }
  }
  async function openCarta(k) {
    let c = null;
    const previa = cartaCache()[k];
    if (previa && previa.texto && isDate(k) && k <= todayStr()) {   // ya la abrió antes: se muestra al instante y se revisa por detrás
      if ((!admin || quienEs() === 'ella') && FN().lecturas) api('POST', null, { action: 'carta_leida', fecha: k }).catch(() => {});
      api('GET', { action: 'carta_dia', fecha: k }).then((j) => {
        try {
          const cc = cartaCache();
          if (j && j.ok === true && j.texto) { cc[k] = { titulo: j.titulo, texto: j.texto }; localStorage.setItem('hub_cartas', JSON.stringify(cc)); }
          else if (j && j.ok === true && (j.bloqueada || j.vacia)) { delete cc[k]; localStorage.setItem('hub_cartas', JSON.stringify(cc)); }
        } catch (e) {}
      }).catch(() => {});
      showCarta({ fecha: k, titulo: previa.titulo, texto: previa.texto });
      return;
    }
    try {
      const j = await api('GET', { action: 'carta_dia', fecha: k });
      if (j && j.ok === true) {
        if (j.bloqueada) { window.FX && FX.lock(); toast(j.manual ? 'Esta carta se abrirá cuando yo la habilite 🔒' : 'Esta carta se abre el ' + fmtDate(k)); return; }
        if (j.vacia) { toast('Esta carta aún no está escrita'); return; }
        c = { fecha: k, titulo: j.titulo, texto: j.texto };
        if ((!admin || quienEs() === 'ella') && FN().lecturas) api('POST', null, { action: 'carta_leida', fecha: k }).catch(() => {});
        try { const cc = cartaCache(); cc[k] = { titulo: c.titulo, texto: c.texto }; localStorage.setItem('hub_cartas', JSON.stringify(cc)); } catch (e) {}
      } else throw new Error('x');
    } catch (e) { const g = cartaCache()[k]; if (!g) { toast('Sin conexión y esta carta no se ha abierto antes'); return; } c = { fecha: k, titulo: g.titulo, texto: g.texto }; }
    showCarta(c);
  }
  function showCarta(c) {
    const L = $('hb-letter'), seenKey = 'carta_vista_' + c.fecha;
    let seen = true; try { seen = localStorage.getItem(seenKey) === '1'; } catch (e) {}
    const first = c.fecha === hoyCartas() && !seen && !RM;
    try { localStorage.setItem(seenKey, '1'); } catch (e) {}
    const list = dispCartas(), i = list.findIndex((x) => x.fecha === c.fecha), fav = D.favoritos_cartas.includes(c.fecha);
    L.innerHTML = (first ? '<div class="lenv"><span>💌</span><p>Tu carta de hoy</p></div>' : '') + '<div class="lpaper' + (first ? ' first' : '') + '"><button class="hb-ib lx" id="l-x" type="button" aria-label="Cerrar">✕</button><div class="ld">' + fmtDate(c.fecha) + '</div><h3 class="lt">' + esc(c.titulo || 'Para ti') + '</h3><div class="lb">' + String(c.texto).split(/\n{2,}/).map((p) => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') + '</div>' +
      '<div class="vrow"><button class="hb-btn" id="l-fav" type="button">' + (fav ? '♥ Favorita' : '♡ Favorita') + '</button><button class="hb-btn ghost" id="l-prev" type="button"' + (i > 0 ? '' : ' disabled') + '>‹ Anterior</button><button class="hb-btn ghost" id="l-next" type="button"' + (i >= 0 && i < list.length - 1 ? '' : ' disabled') + '>Siguiente ›</button><button class="hb-btn ghost hb-adm" id="l-ed" type="button">✎ Editar</button></div></div>';
    L.classList.add('on'); L.setAttribute('aria-hidden', 'false'); L.scrollTop = 0; window.FX && (first && FX.sobre ? FX.sobre() : FX.open());
    if (c.fecha >= '2026-11-11' && c.fecha <= '2026-12-12') { const rw = document.createElement('div'); rw.className = 'vrow'; rw.innerHTML = '<a class="hb-btn ghost" style="text-decoration:none" href="regalo.html">🎁 También está en el calendario del regalo</a>'; const pp = L.querySelector('.lpaper'); if (pp) pp.appendChild(rw); }
    if (photos().some((x) => x.fecha === c.fecha)) { const rw3 = document.createElement('div'); rw3.className = 'vrow'; rw3.innerHTML = '<button class="hb-btn ghost" id="l-fd" type="button">🖼️ Fotos de ese día</button>'; const pp3 = L.querySelector('.lpaper'); if (pp3) pp3.appendChild(rw3); $('l-fd').onclick = () => { closeCarta(); Object.assign(F, { desde: c.fecha, hasta: c.fecha, cat: '', fav: false, lugar: '' }); fotosTab = 'album'; goto('fotos'); }; }
    if (FN().respuestas) { const rw2 = document.createElement('div'); rw2.className = 'vrow'; rw2.innerHTML = '<button class="hb-btn" id="l-rs" type="button">💬 Responderte</button>'; const pp2 = L.querySelector('.lpaper'); if (pp2) pp2.appendChild(rw2); $('l-rs').onclick = () => responderModal('carta', c.fecha); }
    $('l-x').onclick = closeCarta; $('l-fav').onclick = () => toggleFavCarta(c);
    if (i > 0) $('l-prev').onclick = () => openCarta(list[i - 1].fecha);
    if (i >= 0 && i < list.length - 1) $('l-next').onclick = () => openCarta(list[i + 1].fecha);
    $('l-ed').onclick = () => { closeCarta(); editCarta(c.fecha); };
  }
  function closeCarta() { const L = $('hb-letter'); L.classList.remove('on'); L.setAttribute('aria-hidden', 'true'); L.innerHTML = ''; }
  async function toggleFavCarta(c) {
    const on = !D.favoritos_cartas.includes(c.fecha); if (on && window.FX) { FX.heart(); const b = $('l-fav'); if (b) { const r = b.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top); } }
    D.favoritos_cartas = on ? D.favoritos_cartas.concat(c.fecha) : D.favoritos_cartas.filter((x) => x !== c.fecha);
    try { localStorage.setItem(LS, JSON.stringify(D)); } catch (e) {}
    showCarta(c);
    try { const j = await api('POST', null, { action: 'fav', tipo: 'carta', fecha: c.fecha, on }); if (!j || j.ok !== true) throw new Error('x'); }
    catch (e) { D.favoritos_cartas = on ? D.favoritos_cartas.filter((x) => x !== c.fecha) : D.favoritos_cartas.concat(c.fecha); showCarta(c); toast('No se pudo guardar el favorito'); }
  }
  async function editCarta(k) {
    const r = await adminPost('carta_leer', { fecha: k }); if (!r.ok) { if (r.error !== 'cancel') toast(errTxt(r)); return; }
    modal('<h3>Carta del ' + fmtDate(k) + '</h3><label>Título<input class="hb-in" id="k-t" maxlength="120" value="' + esc(r.titulo) + '"></label><label>Texto (línea en blanco = nuevo párrafo)<textarea class="hb-in" id="k-x" rows="10" maxlength="4000">' + esc(r.texto) + '</textarea></label><div class="err" id="k-e"></div><div class="row"><button class="hb-btn ghost" id="k-c" type="button">Cancelar</button><button class="hb-btn" id="k-g" type="button">Guardar</button></div>');
    $('k-c').onclick = closeModal;
    $('k-g').onclick = async () => { const j = await adminPost('carta_guardar', { fecha: k, titulo: $('k-t').value.trim(), texto: $('k-x').value }); if (j.ok) { closeModal(); await loadCartas(); rerender(); toast('Carta guardada'); } else { $('k-e').textContent = errTxt(j); } };
  }
  function importCartas() {
    modal('<h3>Importar cartas</h3><p class="hb-small">Una carta por línea:<br><b>2027-01-01 | Título | Texto de la carta</b><br>Usa <b>\\n\\n</b> dentro del texto para separar párrafos. También puedes escribirlas directo en la hoja CARTAS de Google Sheets.</p><textarea class="hb-in" id="i-t" rows="9" placeholder="2027-01-01 | Feliz año | Mi amor, hoy empieza..."></textarea><div class="err" id="i-e"></div><div class="row"><button class="hb-btn ghost" id="i-c" type="button">Cancelar</button><button class="hb-btn" id="i-g" type="button">Importar</button></div>');
    $('i-c').onclick = closeModal;
    $('i-g').onclick = async () => {
      const rows = [];
      $('i-t').value.split('\n').forEach((ln) => { if (!ln.trim()) return; const parts = ln.split('|'); if (parts.length < 3) return; const f = parts[0].trim(); if (!isDate(f)) return; rows.push({ fecha: f, titulo: parts[1].trim(), texto: parts.slice(2).join('|').trim().replace(/\\n/g, '\n') }); });
      if (!rows.length) { $('i-e').textContent = 'No encontré líneas válidas (fecha | título | texto).'; return; }
      $('i-g').disabled = true; let ok = 0, i = 0;
      while (i < rows.length) {
        const chunk = []; let size = 0;
        while (i < rows.length && chunk.length < 20 && size + rows[i].texto.length < 6000) { chunk.push(rows[i]); size += rows[i].texto.length + 200; i++; }
        if (!chunk.length) { chunk.push(rows[i]); i++; }
        $('i-e').style.color = '#9fe3a5'; $('i-e').textContent = 'Importando ' + Math.min(i, rows.length) + ' / ' + rows.length + '…';
        const j = await adminPost('cartas_importar', { cartas: chunk });
        if (!j.ok) { $('i-e').style.color = ''; $('i-e').textContent = errTxt(j); $('i-g').disabled = false; return; }
        ok += j.importadas || 0;
      }
      closeModal(); await loadCartas(); rerender(); toast('Cartas importadas: ' + ok);
    };
  }

  /* ---------------- Recuerdo del día + agregar recuerdo ---------------- */
  let recDismissed = false, recPick = null;
  function recuerdoDelDia(otro) {
    if (recPick && !otro) return recPick;
    const t = todayStr(), md = t.slice(5), y = Number(t.slice(0, 4)), c = [];
    photos().forEach((p) => { if (isDate(p.fecha)) c.push({ k: p.fecha, foto: p }); });
    D.lugares.forEach((l) => placeDates(l).forEach((k) => c.push({ k, lugar: l })));
    D.fechas.forEach((f) => { if (isDate(f.fecha) && !f.repite) c.push({ k: f.fecha, titulo: f.titulo }); });
    const past = c.filter((x) => x.k < t), same = past.filter((x) => x.k.slice(5) === md && Number(x.k.slice(0, 4)) < y);
    if (!past.length) return null;
    // cada vez que se abre el sitio sale uno distinto: a veces "un día como hoy", a veces cualquier recuerdo al azar
    const useSame = same.length && (otro ? Math.random() < 0.3 : Math.random() < 0.5);
    let pool = useSame ? same : past; const exact = !!useSame;
    if (otro && recPick && pool.length > 1) { const nz = pool.filter((x) => x.k !== recPick.k); if (nz.length) pool = nz; }
    const pick = pool[Math.floor(Math.random() * pool.length)], day = c.filter((x) => x.k === pick.k);
    return recPick = { k: pick.k, exact, anios: y - Number(pick.k.slice(0, 4)), fotos: day.filter((x) => x.foto).map((x) => x.foto).slice(0, 3), lugares: day.filter((x) => x.lugar).map((x) => x.lugar.nombre), titulos: day.filter((x) => x.titulo).map((x) => x.titulo) };
  }
  function recuerdoCard() {
    if (recDismissed || !FN().hace_anio) return '';
    const r = recuerdoDelDia(); if (!r) return '';
    const head = r.exact ? (r.anios === 1 ? 'Hace un año, en este día…' : 'Hace ' + r.anios + ' años, en este día…') : 'Un recuerdo nuestro…';
    const det = r.lugares.concat(r.titulos).map((x) => '<span class="hb-chip">' + esc(x) + '</span>').join('');
    return '<div class="hb-card" id="hb-rec"><h3>🌅 Recuerdo del día</h3><p><b>' + head + '</b></p><p class="hb-small">' + fmtDate(r.k) + '</p>' + (det ? '<p>' + det + '</p>' : '') + (r.fotos.length ? '<div class="hb-grid" style="margin-top:.4rem">' + r.fotos.map((p, i) => '<button class="hb-ph" type="button" data-rf="' + i + '"><img loading="lazy" alt="" src="' + thumbSrc(p) + '"><span class="miss">Falta</span></button>').join('') + '</div>' : '') + '<div class="vrow"><button class="hb-btn" id="hb-rec-n" type="button">🔀 Otro recuerdo</button><button class="hb-btn ghost" id="hb-rec-x" type="button">Cerrar</button></div></div>';
  }
  function bindRecuerdo(w) {
    const x = w.querySelector('#hb-rec-x'); if (x) x.onclick = () => { recDismissed = true; const c = $('hb-rec'); if (c) c.remove(); };
    const nb = w.querySelector('#hb-rec-n'); if (nb) nb.onclick = () => { recuerdoDelDia(true); const c = $('hb-rec'); if (c) { const t = document.createElement('div'); t.innerHTML = recuerdoCard(); c.replaceWith(t.firstChild); bindRecuerdo(W()); } };
    const r = recuerdoDelDia();
    if (r) w.querySelectorAll('[data-rf]').forEach((b) => { b.querySelector('img').addEventListener('error', () => b.classList.add('bad')); b.onclick = () => openViewer(r.fotos, Number(b.dataset.rf)); });
  }
  async function compress(file, maxSide, maxBytes, quals) {
    maxSide = maxSide || 1280; maxBytes = maxBytes || 520000; quals = quals || [0.82, 0.72, 0.62, 0.5, 0.4];
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(file); }
    const sc = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * sc)); cv.height = Math.max(1, Math.round(bmp.height * sc));
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    for (const q of quals) { const b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q)); if (b && b.size <= maxBytes) return b; }
    return null;
  }
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  function addRecuerdo() {
    modal('<h3>＋ Agregar un recuerdo</h3><p class="hb-small">Escribe una nota, sube una foto, o ambas. Aparecerá en el sitio cuando se apruebe 💌</p>' +
      '<label>Tu nota<textarea class="hb-in" id="a-t" rows="3" maxlength="600" placeholder="Lo que quieras recordar…"></textarea></label><label>Foto (opcional)<input class="hb-in" id="a-f" type="file" accept="image/*"></label>' +
      '<div class="row"><label>Lugar<select class="hb-in" id="a-l"><option value="">—</option>' + D.lugares.map((l) => '<option value="' + esc(l.id) + '">' + esc(l.nombre) + '</option>').join('') + '</select></label><label>Fecha<input class="hb-in" id="a-d" type="date"></label></div>' +
      '<label>Categoría<select class="hb-in" id="a-c"><option value="">—</option>' + D.categorias.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select></label><div class="err" id="a-e"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="a-x" type="button">Cancelar</button><button class="hb-btn" id="a-g" type="button">Enviar</button></div>');
    $('a-x').onclick = closeModal;
    $('a-g').onclick = async () => {
      const t = $('a-t').value.trim(), f = $('a-f').files[0], e = $('a-e'); e.style.color = '';
      if (!t && !f) { e.textContent = 'Escribe una nota o elige una foto.'; return; }
      $('a-g').disabled = true; e.style.color = '#9fe3a5'; e.textContent = 'Enviando…';
      try {
        const body = { action: f ? 'pend_foto' : 'pend_nota', texto: t, lugar_id: $('a-l').value, fecha: $('a-d').value, categoria: $('a-c').value };
        if (f) { const blob = await compress(f); if (!blob) throw Object.assign(new Error('x'), { code: 'tamano' }); body.imagen = await toB64(blob); }
        const j = await api('POST', null, body);
        if (j && j.ok) { closeModal(); toast('¡Enviado! Se verá cuando se apruebe 💌'); } else { e.style.color = ''; e.textContent = errTxt(j); $('a-g').disabled = false; }
      } catch (x) { e.style.color = ''; e.textContent = x && x.code === 'tamano' ? 'La foto es demasiado grande.' : 'No se pudo enviar. Revisa tu conexión.'; $('a-g').disabled = false; }
    };
  }

  /* ---------------- Subir fotos desde el administrador (van a tu Drive privado) ---------------- */
  function subirFotos() {
    const cats = D.categorias.slice();
    modal('<h3>＋ Subir fotos</h3><p class="hb-small">Las fotos se guardan en tu Drive privado (no en GitHub). Puedes elegir varias; los datos de abajo se aplican a todas y luego puedes editar cada una.</p>' +
      '<label>Fotos<input class="hb-in" id="u-f" type="file" accept="image/*" multiple></label>' +
      '<div class="row"><label>Lugar<select class="hb-in" id="u-l"><option value="">— sin lugar —</option>' + D.lugares.map((l) => '<option value="' + esc(l.id) + '">' + esc(l.nombre) + '</option>').join('') + '</select></label><label>Fecha<input class="hb-in" id="u-d" type="date"></label></div>' +
      '<p class="hb-small">Si dejas la fecha vacía se usa la fecha de cada archivo.</p>' +
      '<label>Categorías</label><div class="cks" id="u-c">' + cats.map((c) => '<label><input type="checkbox" value="' + esc(c) + '">' + esc(c) + '</label>').join('') + '</div>' +
      '<label>Nota (opcional)<textarea class="hb-in" id="u-n" rows="2" maxlength="300"></textarea></label><div class="err" id="u-e"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="u-x" type="button">Cancelar</button><button class="hb-btn" id="u-g" type="button">Subir</button></div>');
    let cancelled = false; $('u-x').onclick = () => { cancelled = true; closeModal(); };
    $('u-g').onclick = async () => {
      const files = Array.from($('u-f').files), e = $('u-e'); if (!files.length) { e.textContent = 'Elige al menos una foto.'; return; }
      const lugar = $('u-l').value, fecha = $('u-d').value, nota = $('u-n').value.trim(), cs = Array.from($('u-c').querySelectorAll('input:checked')).map((i) => i.value);
      $('u-g').disabled = true; e.style.color = '#9fe3a5'; let ok = 0, fail = 0;
      for (let i = 0; i < files.length && !cancelled; i++) {
        e.style.color = '#9fe3a5'; e.textContent = 'Subiendo ' + (i + 1) + ' de ' + files.length + '…';
        try {
          const big = await compress(files[i]), th = await compress(files[i], 360, 40000, [0.7, 0.6, 0.5, 0.4, 0.3]);
          if (!big) throw new Error('tamano');
          const lm = new Date(files[i].lastModified), fd = fecha || (isFinite(lm) ? ymd(lm.getFullYear(), lm.getMonth(), lm.getDate()) : '');
          const j = await adminPost('foto_subir', { imagen: await toB64(big), miniatura: th ? await toB64(th) : '', lugar_id: lugar, fecha: fd, categorias: cs, nota });
          if (j.ok) ok++; else { fail++; if (j.error === 'clave' || j.error === 'bloqueado' || j.error === 'cancel') { e.style.color = ''; e.textContent = errTxt(j); break; } }
        } catch (x) { fail++; }
      }
      await load(); rerender();
      if (cancelled) return;
      if (!fail) { closeModal(); toast('Fotos subidas: ' + ok); }
      else { $('u-g').disabled = false; e.style.color = ''; e.textContent = 'Subidas: ' + ok + ' · Con error: ' + fail + '. Revisa e intenta con las que faltan.'; }
    };
  }

  /* ---------------- PENDIENTES (admin) ---------------- */
  async function vPend() {
    const w = W();
    if (!admin) { w.innerHTML = '<div class="hb-card"><h3>📥 Pendientes</h3><p>Esta sección es solo para el administrador. Entra desde el menú ☰ → Admin.</p></div>'; return; }
    w.innerHTML = '<p class="hb-small">Cargando…</p>';
    const j = await adminPost('pend_listar', {}); if (cur !== 'pend') return;
    if (!j.ok) { w.innerHTML = '<div class="hb-card"><p>' + (j.error === 'cancel' ? 'Necesitas la clave de administrador.' : esc(errTxt(j))) + '</p><button class="hb-btn" id="pd-r" type="button">Reintentar</button></div>'; $('pd-r').onclick = vPend; return; }
    if (!j.pendientes.length) { w.innerHTML = '<div class="hb-card"><h3>📥 Pendientes</h3><p>No hay nada por aprobar.</p></div>'; return; }
    w.innerHTML = j.pendientes.map((p) => '<div class="hb-card" data-id="' + esc(p.id) + '"><h3>' + (p.tipo === 'foto' ? '🖼️ Foto' : '💬 Nota') + '</h3>' + (p.tipo === 'foto' ? '<img class="pd-img" alt="" style="max-width:100%;max-height:240px;border-radius:10px;display:block;margin-bottom:.4rem">' : '') + (p.texto ? '<p>' + esc(p.texto) + '</p>' : '') + '<p class="hb-small">' + (p.fecha ? fmtDate(p.fecha) + ' · ' : '') + (lugarById(p.lugar_id) ? esc(lugarById(p.lugar_id).nombre) + ' · ' : '') + esc(p.categoria || '') + '</p><button class="hb-btn" data-ok="' + esc(p.id) + '" type="button">Aprobar</button> <button class="hb-btn danger" data-no="' + esc(p.id) + '" type="button">Rechazar</button></div>').join('');
    j.pendientes.forEach((p) => {
      const card = w.querySelector('[data-id="' + p.id + '"]');
      if (p.tipo === 'foto') adminPost('foto_drive_admin', { id: p.drive_id }).then((r) => { const im = card && card.querySelector('.pd-img'); if (im && r.ok) im.src = r.data; });
      card.querySelector('[data-no]').onclick = async () => { if (!confirm('¿Rechazar esto? Si es foto, se manda a la papelera.')) return; const r = await adminPost('pend_rechazar', { id: p.id }); if (r.ok) { toast('Rechazado'); vPend(); } else if (r.error !== 'cancel') toast(errTxt(r)); };
      card.querySelector('[data-ok]').onclick = () => aprobar(p);
    });
  }
  function aprobar(p) {
    const cats = D.categorias.slice(); if (p.categoria && cats.indexOf(p.categoria) < 0) cats.push(p.categoria);
    modal('<h3>Aprobar</h3><label>Lugar<select class="hb-in" id="o-l"><option value="">— sin lugar —</option>' + D.lugares.map((l) => '<option value="' + esc(l.id) + '"' + (p.lugar_id === l.id ? ' selected' : '') + '>' + esc(l.nombre) + '</option>').join('') + '</select></label><label>Fecha<input class="hb-in" id="o-d" type="date" value="' + esc(p.fecha) + '"></label>' +
      (p.tipo === 'foto' ? '<label>Categorías</label><div class="cks" id="o-c">' + cats.map((c) => '<label><input type="checkbox" value="' + esc(c) + '"' + (c === p.categoria ? ' checked' : '') + '>' + esc(c) + '</label>').join('') + '</div><label>Nota<textarea class="hb-in" id="o-n" rows="2" maxlength="300">' + esc(p.texto) + '</textarea></label>' : '') + '<div class="err" id="o-e"></div><div class="row"><button class="hb-btn ghost" id="o-x" type="button">Cancelar</button><button class="hb-btn" id="o-g" type="button">Aprobar</button></div>');
    $('o-x').onclick = closeModal;
    $('o-g').onclick = async () => {
      const data = { id: p.id, lugar_id: $('o-l').value, fecha: $('o-d').value };
      if (p.tipo === 'foto') { data.categorias = Array.from($('o-c').querySelectorAll('input:checked')).map((i) => i.value); data.nota = $('o-n').value.trim(); }
      closeModal(); const j = await adminPost('pend_aprobar', data);
      if (j.ok) { await load(); toast('Aprobado ✓'); vPend(); } else if (j.error !== 'cancel') toast(errTxt(j));
    };
  }

  /* ---------------- FOTOS ---------------- */
  function filtered(list) {
    const fav = favSet();
    return list.filter((p) => {
      if (F.fav && !fav.has(p.archivo)) return false;
      if (F.lugar === '__none' ? !!(p.lugar_id && lugarById(p.lugar_id)) : (F.lugar && p.lugar_id !== F.lugar)) return false;
      if (F.cat && p.categorias.indexOf(F.cat) < 0) return false;
      if ((F.desde || F.hasta) && !p.fecha) return false;
      if (F.desde && p.fecha < F.desde) return false;
      if (F.hasta && p.fecha > F.hasta) return false;
      return true;
    }).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  }
  function gridHtml(list) {
    if (!list.length) return photos().length ? '<div class="hb-card" style="text-align:center"><h3>Ninguna foto con estos filtros</h3><p>Prueba quitando algún filtro 💌</p></div>' : '<div class="hb-card" style="text-align:center"><h3>📷 Aquí vivirán nuestras fotos</h3><p>Muy pronto vamos a llenar este álbum de recuerdos.</p>' + (admin ? '<p class="hb-small">Súbelas desde ＋ Subir fotos.</p>' : '') + '</div>';
    const fav = favSet();
    return '<div class="hb-grid">' + list.map((p, i) => '<button class="hb-ph" type="button" data-i="' + i + '" aria-label="Foto ' + esc(p.archivo) + '"><img loading="lazy" decoding="async" alt="" src="' + thumbSrc(p) + '"><span class="miss">Falta ' + esc(p.archivo) + '</span>' + (fav.has(p.archivo) ? '<span class="fv">♥</span>' : '') + (!p.lugar_id || !lugarById(p.lugar_id) ? '<span class="un">sin clasificar</span>' : '') + '</button>').join('') + '</div>';
  }
  function bindGrid(host, list) {
    host.querySelectorAll('.hb-ph').forEach((b) => { b.querySelector('img').addEventListener('error', () => b.classList.add('bad')); b.addEventListener('click', () => openViewer(list, Number(b.dataset.i))); });
  }
  function filtersHtml() {
    const cats = D.categorias.slice(); photos().forEach((p) => p.categorias.forEach((c) => { if (cats.indexOf(c) < 0) cats.push(c); }));
    return '<div class="hb-filters">' +
      '<label>Desde<input type="date" id="f-d" value="' + esc(F.desde) + '"></label><label>Hasta<input type="date" id="f-h" value="' + esc(F.hasta) + '"></label>' +
      '<label>Lugar<select id="f-l"><option value="">Todos</option><option value="__none"' + (F.lugar === '__none' ? ' selected' : '') + '>Sin clasificar</option>' + D.lugares.map((l) => '<option value="' + esc(l.id) + '"' + (F.lugar === l.id ? ' selected' : '') + '>' + esc(l.nombre) + '</option>').join('') + '</select></label>' +
      '<label>Categoría<select id="f-c"><option value="">Todas</option>' + cats.map((c) => '<option' + (F.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' +
      '<label>Favoritas<select id="f-f"><option value="">Todas</option><option value="1"' + (F.fav ? ' selected' : '') + '>Solo ♥</option></select></label></div>';
  }
  function bindFilters(redraw) {
    const m = { 'f-d': ['desde'], 'f-h': ['hasta'], 'f-l': ['lugar'], 'f-c': ['cat'] };
    Object.keys(m).forEach((id) => { const el = $(id); if (el) el.addEventListener('change', () => { F[m[id][0]] = el.value; redraw(); }); });
    const f = $('f-f'); if (f) f.addEventListener('change', () => { F.fav = f.value === '1'; redraw(); });
  }
  function vFotos() {
    const w = W();
    w.innerHTML = '<div style="margin-bottom:.7rem"><button class="hb-btn hb-adm" id="f-up" type="button">＋ Subir fotos</button></div><div class="hb-tabs" role="tablist"><button class="hb-tab' + (fotosTab === 'cal' ? ' on' : '') + '" data-t="cal" role="tab" type="button">📅 Calendario</button><button class="hb-tab' + (fotosTab === 'album' ? ' on' : '') + '" data-t="album" role="tab" type="button">🖼️ Álbum</button>' + (FN().album ? '<button class="hb-tab' + (fotosTab === 'hist' ? ' on' : '') + '" data-t="hist" role="tab" type="button">📖 Historia</button>' : '') + '</div>' + filtersHtml() + '<div id="hb-fb"></div>';
    w.querySelectorAll('.hb-tab').forEach((b) => b.addEventListener('click', () => { fotosTab = b.dataset.t; vFotos(); }));
    $('f-up').onclick = subirFotos;
    const body = $('hb-fb');
    function draw() {
      const list = filtered(photos());
      if (fotosTab === 'hist' && FN().album) { const hl = list.filter((p) => isDate(p.fecha)); body.innerHTML = histHtml(hl); histBind(body, hl); return; }
      if (fotosTab === 'album') { body.innerHTML = '<p class="hb-small" style="margin-bottom:.5rem">' + pl(list.length, 'foto', 'fotos') + '</p>' + gridHtml(list); bindGrid(body, list); return; }
      const marks = {}; list.forEach((p) => { if (p.fecha) marks[p.fecha] = String((Number(marks[p.fecha]) || 0) + 1); });
      body.innerHTML = '<div id="hb-c"></div><div id="hb-day" style="margin-top:.8rem"></div>';
      const sinFecha = list.filter((p) => !p.fecha);
      calendar($('hb-c'), marks, (k) => { const day = list.filter((p) => p.fecha === k); $('hb-day').innerHTML = '<div class="hb-card"><h3>' + fmtDate(k) + '</h3>' + gridHtml(day) + '</div>'; bindGrid($('hb-day'), day); }, {});
      if (sinFecha.length) { const x = document.createElement('div'); x.className = 'hb-card'; x.style.marginTop = '.8rem'; x.innerHTML = '<h3>Sin fecha</h3>' + gridHtml(sinFecha); body.appendChild(x); bindGrid(x, sinFecha); }
    }
    bindFilters(draw); draw();
  }
  function vFavoritos() {
    const fav = favSet(), list = photos().filter((p) => fav.has(p.archivo)), cs = D.favoritos_cartas.slice().sort();
    const tit = (k) => { const x = CD.disponibles.find((d) => d.fecha === k); return x && x.titulo ? x.titulo : 'Carta'; };
    W().innerHTML = '<div class="hb-card"><h3>♥ Fotos favoritas</h3>' + (list.length ? gridHtml(list) : '<p>Toca el ♥ en una foto para guardarla aquí.</p>') + '</div><div class="hb-card"><h3>♥ Cartas favoritas</h3>' + (cs.length ? '<div class="hb-list">' + cs.map((k) => '<button class="hb-item" data-c="' + esc(k) + '" type="button">💌 ' + esc(tit(k)) + '<small>' + fmtDate(k) + '</small></button>').join('') + '</div>' : '<p>Toca ♡ en una carta para guardarla aquí.</p>') + '</div>';
    bindGrid(W(), list); W().querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => openCarta(b.dataset.c)));
  }

  /* ---------------- Visor de fotos ---------------- */
  let vList = [], vIdx = 0;
  function openViewer(list, i) { vList = list; vIdx = i; $('hb-viewer').classList.add('on'); $('hb-viewer').setAttribute('aria-hidden', 'false'); drawViewer(); }
  function closeViewer() { $('hb-viewer').classList.remove('on'); $('hb-viewer').setAttribute('aria-hidden', 'true'); $('hb-viewer').innerHTML = ''; }
  function drawViewer() {
    const p = vList[vIdx]; if (!p) return closeViewer();
    const l = lugarById(p.lugar_id), fav = favSet().has(p.archivo);
    $('hb-viewer').innerHTML = '<div class="vtop"><span class="hb-small">' + (vIdx + 1) + ' / ' + vList.length + '</span><button class="hb-ib" id="v-x" type="button" aria-label="Cerrar">✕</button></div>' +
      '<div class="vimg" id="v-img"><img alt="' + esc(p.nota || 'Foto') + '" src="' + src(p.archivo) + '"></div>' +
      '<div class="vinfo"><div>' + (p.fecha ? '<span class="hb-chip">📅 ' + fmtDate(p.fecha) + '</span>' : '') + (l ? '<span class="hb-chip">📍 ' + esc(l.nombre) + '</span>' : '<span class="hb-chip">sin lugar</span>') + p.categorias.map((c) => '<span class="hb-chip">' + esc(c) + '</span>').join('') + '</div>' + (p.nota ? '<p style="margin-top:.4rem">' + esc(p.nota) + '</p>' : '') +
      '<div class="vrow"><button class="hb-btn" id="v-fav" type="button">' + (fav ? '♥ Quitar' : '♡ Favorita') + '</button>' + (p.fecha && dispCartas().some((x) => x.fecha === p.fecha) ? '<button class="hb-btn ghost" id="v-cd" type="button">💌 Carta de ese día</button>' : '') + (l ? '<button class="hb-btn ghost" id="v-lug" type="button">📍 Ver el lugar</button><button class="hb-btn ghost" id="v-lf" type="button">🖼️ Fotos de este lugar</button>' : '') + '<button class="hb-btn ghost hb-adm" id="v-ed" type="button">✎ Editar</button></div></div>';
    $('v-x').onclick = closeViewer;
    $('v-fav').onclick = () => toggleFav(p.archivo);
    if (l) { $('v-lug').onclick = () => { closeViewer(); selLugar = l.id; lugaresTab = 'mapa'; goto('lugares'); }; $('v-lf').onclick = () => { closeViewer(); Object.assign(F, { desde: '', hasta: '', cat: '', fav: false, lugar: l.id }); fotosTab = 'album'; goto('fotos'); }; }
    if ($('v-cd')) $('v-cd').onclick = () => { closeViewer(); openCarta(p.fecha); };
    $('v-ed').onclick = () => editFoto(p);
    const img = $('v-img'); let t0 = null;
    img.querySelector('img').addEventListener('dblclick', (e) => e.currentTarget.classList.toggle('z'));
    img.addEventListener('touchstart', (e) => { t0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    img.addEventListener('touchend', (e) => { if (t0 == null) return; const dx = e.changedTouches[0].clientX - t0; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); t0 = null; }, { passive: true });
  }
  function step(d) { vIdx = (vIdx + d + vList.length) % vList.length; drawViewer(); }
  async function toggleFav(a) {
    const on = !D.favoritos.includes(a);
    D.favoritos = on ? D.favoritos.concat(a) : D.favoritos.filter((x) => x !== a);
    try { localStorage.setItem(LS, JSON.stringify(D)); } catch (e) {}
    drawViewer();
    try { const j = await api('POST', null, { action: 'fav', archivo: a, on }); if (!j || j.ok !== true) throw new Error('x'); }
    catch (e) { D.favoritos = on ? D.favoritos.filter((x) => x !== a) : D.favoritos.concat(a); drawViewer(); toast('No se pudo guardar el favorito'); }
  }

  /* ---------------- Editar foto (admin) ---------------- */
  function editFoto(p) {
    const cats = D.categorias.slice(); p.categorias.forEach((c) => { if (cats.indexOf(c) < 0) cats.push(c); });
    modal('<h3>Editar foto</h3><p class="hb-small">' + esc(p.archivo) + '</p>' +
      '<label>Lugar<select class="hb-in" id="e-l"><option value="">— sin lugar —</option>' + D.lugares.map((l) => '<option value="' + esc(l.id) + '"' + (p.lugar_id === l.id ? ' selected' : '') + '>' + esc(l.nombre) + '</option>').join('') + '</select></label>' +
      '<label>Fecha<input class="hb-in" id="e-d" type="date" value="' + esc(p.fecha) + '"></label>' +
      '<label>Categorías</label><div class="cks" id="e-c">' + cats.map((c) => '<label><input type="checkbox" value="' + esc(c) + '"' + (p.categorias.indexOf(c) >= 0 ? ' checked' : '') + '>' + esc(c) + '</label>').join('') + '</div>' +
      '<label>Nueva categoría (opcional)<input class="hb-in" id="e-n" maxlength="30" placeholder="ej.: paseos"></label>' +
      '<label>Nota<textarea class="hb-in" id="e-t" rows="2" maxlength="300">' + esc(p.nota) + '</textarea></label><div class="err" id="e-e"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="e-x" type="button">Cancelar</button><button class="hb-btn" id="e-g" type="button">Guardar</button></div><button class="hb-btn danger" id="e-del" type="button">Quitar esta foto del sitio</button>');
    $('e-x').onclick = closeModal;
    $('e-del').onclick = async () => {
      if (!confirm('¿Quitar esta foto del sitio?' + (/^drive_/.test(p.archivo) ? ' Se manda a la papelera de tu Drive.' : ' (El archivo sigue en tu carpeta fotos/; bórralo allí, vuelve a ejecutar ACTUALIZAR_FOTOS.bat y sube los cambios.)'))) return;
      closeModal(); const j = await adminPost('foto_borrar', { archivo: p.archivo });
      if (j.ok) { await load(); closeViewer(); rerender(); toast('Foto quitada'); } else if (j.error !== 'cancel') toast(errTxt(j));
    };
    $('e-g').onclick = async () => {
      const nueva = $('e-n').value.trim().toLowerCase().replace(/,/g, '');
      const cs = Array.from($('e-c').querySelectorAll('input:checked')).map((i) => i.value); if (nueva && cs.indexOf(nueva) < 0) cs.push(nueva);
      const data = { archivo: p.archivo, lugar_id: $('e-l').value, fecha: $('e-d').value, categorias: cs, nota: $('e-t').value.trim() };
      closeModal();
      if (nueva) { const r = await adminPost('categoria_agregar', { nombre: nueva }); if (!r.ok) { if (r.error !== 'cancel') toast(errTxt(r)); return; } }
      const j = await adminPost('foto_guardar', data);
      if (j.ok) { await load(); closeViewer(); rerender(); toast('Foto guardada'); } else if (j.error !== 'cancel') toast(errTxt(j));
    };
  }

  /* ---------------- LUGARES ---------------- */
  function placeDates(l) {
    const s = new Set((l.fechas || []).filter(isDate)); photos().forEach((p) => { if (p.lugar_id === l.id && isDate(p.fecha)) s.add(p.fecha); });
    return Array.from(s).sort();
  }
  function vLugares() {
    const w = W();
    w.innerHTML = '<div class="hb-tabs" role="tablist"><button class="hb-tab' + (lugaresTab === 'cal' ? ' on' : '') + '" data-t="cal" role="tab" type="button">📅 Calendario</button><button class="hb-tab' + (lugaresTab === 'mapa' ? ' on' : '') + '" data-t="mapa" role="tab" type="button">🗺️ Mapa</button>' + (FN().por_visitar ? '<button class="hb-tab' + (lugaresTab === 'pv' ? ' on' : '') + '" data-t="pv" role="tab" type="button">⭐ Por visitar</button>' : '') + '</div><div style="margin-bottom:.7rem"><button class="hb-btn hb-adm" id="l-new" type="button">＋ Nuevo lugar</button></div><div id="hb-lb"></div>';
    w.querySelectorAll('.hb-tab').forEach((b) => b.addEventListener('click', () => { lugaresTab = b.dataset.t; vLugares(); }));
    $('l-new').onclick = () => editLugar(null);
    if (!D.lugares.length) { $('hb-lb').innerHTML = '<div class="hb-card"><p>Aún no hay lugares guardados. ' + (admin ? '' : 'Pronto aparecerán aquí.') + '</p></div>'; if (lugaresTab !== 'mapa') return; }
    lugaresTab === 'pv' && FN().por_visitar ? lugPorVisitar() : lugaresTab === 'cal' ? lugCal() : lugMapa();
  }
  function lugPorVisitar() {
    const L = D.lugares.filter((l) => l.estado === 'por_visitar'), h = $('hb-lb');
    h.innerHTML = L.length ? '<div class="hb-list">' + L.map((l) => '<div class="hb-item"><b>⭐ ' + esc(l.nombre) + '</b>' + (l.nota ? '<small>' + esc(l.nota) + '</small>' : '') + (isFinite(l.lat) && isFinite(l.lng) ? '<a class="hb-btn ghost" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=' + l.lat + ',' + l.lng + '">🗺️ Ver en Google Maps</a>' : '') + '<button class="hb-btn hb-adm" data-v="' + esc(l.id) + '" type="button">✓ Ya lo visitamos</button><button class="hb-btn ghost hb-adm" data-e="' + esc(l.id) + '" type="button">✎ Editar</button></div>').join('') + '</div>' : emptyHtml('⭐', 'Sin lugares pendientes', 'Añade un lugar y elige “Por visitar” para soñar el próximo paseo.');
    h.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => editLugar(D.lugares.find((l) => l.id === b.dataset.e)); });
    h.querySelectorAll('[data-v]').forEach((b) => { b.onclick = async () => { const l = D.lugares.find((x) => x.id === b.dataset.v); const j = await adminPost('lugar_guardar', { id: l.id, nombre: l.nombre, lat: l.lat, lng: l.lng, fechas: (l.fechas || []).concat(todayStr()), nota: l.nota || '', estado: 'visitado' }); if (j.ok) { await load(); rerender(); toast('🎉 ¡Lugar visitado!'); } else if (j.error !== 'cancel') toast(errTxt(j)); }; });
  }
  function placeCard(l) {
    const ph = photos().filter((p) => p.lugar_id === l.id).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
    const fechas = placeDates(l);
    return '<h3>📍 ' + esc(l.nombre) + '</h3>' + (fechas.length ? '<p>' + fechas.map((f) => '<span class="hb-chip">' + fmtDate(f) + '</span>').join('') + '</p>' : '') + (l.nota ? '<p>' + esc(l.nota) + '</p>' : '') + (ph.length ? '<div class="hb-grid" style="margin-top:.5rem" id="pc-g">' + ph.slice(0, 12).map((p, i) => '<button class="hb-ph" type="button" data-i="' + i + '"><img loading="lazy" alt="" src="' + thumbSrc(p) + '"><span class="miss">Falta</span></button>').join('') + '</div><button class="hb-btn ghost" id="pc-all" type="button">🖼️ Ver todas las fotos de este lugar</button>' : '<p class="hb-small">Aún no hay fotos de este lugar.</p>') +
      (!(isFinite(l.lat) && isFinite(l.lng) && Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180) ? '<p class="hb-small">⚠️ Este lugar no tiene una ubicación válida. ' + (admin ? 'Toca ✎ Editar lugar y pega el enlace de Google Maps.' : '') + '</p>' : '<div class="row" style="margin-top:.5rem"><a class="hb-btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=' + l.lat + ',' + l.lng + '">🗺️ Abrir en Google Maps</a><a class="hb-btn ghost" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=' + l.lat + ',' + l.lng + '">🧭 Cómo llegar</a></div>') +
      '<div style="margin-top:.4rem"><button class="hb-btn ghost hb-adm" id="pc-ed" type="button">✎ Editar lugar</button></div>';
  }
  function bindPlace(host, l) {
    const ph = photos().filter((p) => p.lugar_id === l.id).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')).slice(0, 12);
    host.querySelectorAll('.hb-ph').forEach((b) => { b.querySelector('img').addEventListener('error', () => b.classList.add('bad')); b.addEventListener('click', () => openViewer(ph, Number(b.dataset.i))); });
    const all = host.querySelector('#pc-all'); if (all) all.onclick = () => { Object.assign(F, { desde: '', hasta: '', cat: '', fav: false, lugar: l.id }); fotosTab = 'album'; goto('fotos'); };
    const ed = host.querySelector('#pc-ed'); if (ed) ed.onclick = () => editLugar(l);
  }
  function lugCal() {
    const marks = {}; D.lugares.forEach((l) => placeDates(l).forEach((f) => { marks[f] = '📍'; }));
    $('hb-lb').innerHTML = '<div id="hb-c"></div><div id="hb-day" style="margin-top:.8rem"></div>';
    calendar($('hb-c'), marks, (k) => {
      const ls = D.lugares.filter((l) => placeDates(l).indexOf(k) >= 0);
      $('hb-day').innerHTML = '<div class="hb-card"><h3>✨ Aquí pasó algo · ' + fmtDate(k) + '</h3>' + (ls.length ? ls.map((l) => '<div class="hb-item" style="margin-bottom:.4rem"><b>' + esc(l.nombre) + '</b>' + (l.nota ? '<small>' + esc(l.nota) + '</small>' : '') + '</div>').join('') : '<p>Sin recuerdos este día.</p>') + '</div>';
      const ph = photos().filter((p) => p.fecha === k);
      if (ph.length) { const x = document.createElement('div'); x.className = 'hb-card'; x.innerHTML = '<h3>Fotos de ese día</h3>' + gridHtml(ph); $('hb-day').appendChild(x); bindGrid(x, ph); }
      ls.forEach((l) => { const b = document.createElement('button'); b.className = 'hb-btn ghost'; b.type = 'button'; b.textContent = '🗺️ ' + l.nombre + ' en el mapa'; b.onclick = () => { selLugar = l.id; lugaresTab = 'mapa'; vLugares(); }; $('hb-day').appendChild(b); });
    }, {});
  }
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    return new Promise((res, rej) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onerror = () => rej(new Error('leaflet'));
      s.onload = () => { const c2 = document.createElement('script'); c2.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js'; c2.onload = res; c2.onerror = res; document.head.appendChild(c2); };   // si falla el agrupador, el mapa funciona igual
      document.head.appendChild(s);
    });
  }
  let mapTok = 0, gmSat = false;
  /* Google Maps incrustado (sin clave): muestra el punto exacto del lugar elegido con su pin. */
  function gmapSrc(l, sat) {
    const ok = l && isFinite(l.lat) && isFinite(l.lng) && Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180;
    return 'https://www.google.com/maps?q=' + encodeURIComponent(ok ? l.lat + ',' + l.lng : 'El Salvador') + '&z=' + (ok ? 16 : 8) + '&hl=es&output=embed' + (sat ? '&t=k' : '');
  }
  /* Saca latitud y longitud de un enlace o texto de Google Maps. */
  function parseCoords(t) {
    t = decodeURIComponent(String(t || '').replace(/\+/g, ' ')); let m;
    if ((m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(t))) return [m[1], m[2]];
    if ((m = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(t))) return [m[1], m[2]];
    if ((m = /[?&](?:q|ll|query|destination|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(t))) return [m[1], m[2]];
    if ((m = /^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(t))) return [m[1], m[2]];
    return null;
  }
  function lugMapa() {
    const tok = ++mapTok, host = $('hb-lb');
    host.innerHTML = (pick ? '<div class="hb-banner" id="hb-pb">📍 Toca el mapa para elegir el lugar. <button class="hb-btn ghost" id="hb-pc" type="button" style="margin:0 0 0 .5rem;padding:.2rem .7rem;color:#fff;border-color:#fff">Cancelar</button></div>' : '') +
      '<button class="hb-btn ghost" id="hb-lt" type="button" aria-expanded="' + lugListOpen + '" style="margin:0 0 .6rem">' + (lugListOpen ? '▾' : '▸') + ' Lugares (' + D.lugares.length + ')</button>' + (pick ? '' : '<button class="hb-btn ghost" id="hb-vc" type="button" style="margin:0 0 .6rem .5rem">🎬 Crear video</button>' + mapCtl()) + '<div class="hb-map-wrap' + (lugListOpen ? '' : ' collapsed') + '" id="hb-mw"><div class="hb-list" id="hb-ll">' + D.lugares.map((l) => '<button class="hb-item' + (l.id === selLugar ? ' on' : '') + '" data-id="' + esc(l.id) + '" type="button">📍 ' + esc(l.nombre) + '<small>' + (placeDates(l).length ? fmtDate(placeDates(l)[0]) : 'sin fecha') + '</small></button>').join('') + '</div><div id="hb-map" role="application" aria-label="Mapa de lugares"></div></div><div class="hb-card" id="hb-pd" style="margin-top:.8rem;display:none"></div>';
    $('hb-lt').onclick = () => {
      lugListOpen = !lugListOpen; try { localStorage.setItem('hb_lug_list', lugListOpen ? '1' : '0'); } catch (e) {}
      $('hb-mw').classList.toggle('collapsed', !lugListOpen); $('hb-lt').setAttribute('aria-expanded', String(lugListOpen));
      $('hb-lt').textContent = (lugListOpen ? '▾' : '▸') + ' Lugares (' + D.lugares.length + ')';
      if (map) setTimeout(() => map.invalidateSize(), 60);
    };
    if (pick) $('hb-pc').onclick = () => { const d = pick; pick = null; editLugar(d.draft, true); };
    loadLeaflet().then(() => {
      if (tok !== mapTok || map || cur !== 'lugares' || !$('hb-map')) return;   // otra pintada más reciente ya se encargó
      const L = window.L; map = L.map('hb-map', { zoomControl: true, attributionControl: true }).setView([13.7, -89.2], 8);
      mapBaseSet(mapBase);
      cluster = L.markerClusterGroup ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48, disableClusteringAtZoom: 15, spiderfyOnMaxZoom: true, iconCreateFunction: (c) => L.divIcon({ className: '', html: '<div class="lp-c">' + c.getChildCount() + '</div>', iconSize: [58, 58] }) }) : L.layerGroup();
      map.addLayer(cluster);
      mapPinta(true);
      if (pick) map.on('click', (e) => { const d = pick; pick = null; d.draft.lat = e.latlng.lat.toFixed(6); d.draft.lng = e.latlng.lng.toFixed(6); editLugar(d.draft, true); });
      if (selLugar && lugarById(selLugar)) showPlace(selLugar);
      bindMapCtl();
    }).catch(() => { if (tok !== mapTok || !$('hb-map') || map) return;
      if (!pick) { $('hb-map').innerHTML = '<iframe id="hb-gm" title="Google Maps" src="' + esc(gmapSrc(selLugar ? lugarById(selLugar) : null, gmSat)) + '" style="width:100%;height:100%;border:0" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>'; if (selLugar && lugarById(selLugar)) showPlace(selLugar); }
      else $('hb-map').innerHTML = '<p class="hb-small" style="padding:1rem">No se pudo cargar el mapa (¿sin conexión?). La lista sigue funcionando.</p>'; });
    $('hb-ll').querySelectorAll('.hb-item').forEach((b) => b.addEventListener('click', () => showPlace(b.dataset.id)));
  }

  /* ================= v18 · Mapa de lugares con fotos: pines con miniatura, agrupación, ruta y filtros ================= */
  let cluster = null, baseLayer = null, routeLine = null, viajeT = 0, viajeOn = false, mapYear = '';
  let mapBase = 'dark'; try { mapBase = localStorage.getItem('hb_map_base') || 'dark'; } catch (e) {}
  const MAP_BASES = { osm: ['🗺️ Mapa', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap', ''], dark: ['🌙 Oscuro', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap', ''], sat: ['🛰️ Satélite', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Imágenes © Esri', ''] };
  const MAP_ORD = ['dark', 'osm', 'sat'];
  function mapBaseSet(k) {
    if (!map || !window.L || !MAP_BASES[k]) return; mapBase = k; try { localStorage.setItem('hb_map_base', k); } catch (e) {}
    if (baseLayer) { try { map.removeLayer(baseLayer); } catch (e) {} }
    map.getContainer().dataset.base = k;
    const b = MAP_BASES[k], o = { maxZoom: 19, attribution: b[2], referrerPolicy: 'origin' }; if (b[3]) o.subdomains = b[3]; if (k === 'dark') o.className = 'hb-tiles-dark';
    baseLayer = window.L.tileLayer(b[1], o).addTo(map); baseLayer.bringToBack && baseLayer.bringToBack();
    const bt = $('hb-sat'); if (bt) bt.textContent = MAP_BASES[MAP_ORD[(MAP_ORD.indexOf(k) + 1) % MAP_ORD.length]][0];
    if (routeLine) mapRuta(true);
  }
  function lugFoto(l) {
    const ph = photos().filter((p) => p.lugar_id === l.id); if (!ph.length) return null;
    return ph.slice().sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))[0];
  }
  function lugAnios() { const y = new Set(); D.lugares.forEach((l) => placeDates(l).forEach((f) => y.add(String(f).slice(0, 4)))); return Array.from(y).filter(Boolean).sort().reverse(); }
  function lugVisitados() { return D.lugares.filter((l) => isFinite(l.lat) && isFinite(l.lng) && l.estado !== 'por_visitar' && placeDates(l).length).sort((a, b) => String(placeDates(a)[0]).localeCompare(String(placeDates(b)[0]))); }
  function mapCtl() {
    const yrs = lugAnios();
    return '<button class="hb-btn ghost" id="hb-sat" type="button" style="margin:0 0 .6rem .4rem">' + MAP_BASES[MAP_ORD[(MAP_ORD.indexOf(mapBase) + 1) % MAP_ORD.length]][0] + '</button>' +
      (yrs.length ? '<select class="hb-in" id="hb-yr" aria-label="Filtrar por año" style="width:auto;margin:0 0 .6rem .4rem;display:inline-block"><option value="">Todos los años</option>' + yrs.map((y) => '<option value="' + y + '"' + (y === mapYear ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' : '') +
      '<button class="hb-btn ghost" id="hb-rt" type="button" style="margin:0 0 .6rem .4rem">🧭 Ruta</button><button class="hb-btn ghost" id="hb-pl" type="button" style="margin:0 0 .6rem .4rem">▶ Nuestro viaje</button>';
  }
  function pinIcon(l) {
    const ph = lugFoto(l), pv = l.estado === 'por_visitar';
    return window.L.divIcon({ className: '', html: '<div class="lp' + (pv ? ' pv' : '') + '"><span class="lp-i">' + (ph ? '<img alt="" decoding="async" src="' + esc(thumbSrc(ph)) + '">' : (pv ? '⭐' : '📍')) + '</span></div>', iconSize: [64, 76], iconAnchor: [32, 74] });
  }
  function mapPinta(fit) {
    if (!map || !cluster || !window.L) return; cluster.clearLayers(); markers = {}; const pts = [];
    D.lugares.forEach((l) => {
      if (D.mapa_pines === false || !isFinite(l.lat) || !isFinite(l.lng)) return;
      if (mapYear && !placeDates(l).some((f) => String(f).slice(0, 4) === mapYear)) return;
      pts.push([l.lat, l.lng]);
      const mk = window.L.marker([l.lat, l.lng], { icon: pinIcon(l), title: l.nombre, keyboard: true }); mk.bindTooltip(l.nombre, { direction: 'top', offset: [0, -70], className: 'lp-tip' });
      mk.on('click', () => showPlace(l.id)); markers[l.id] = mk; cluster.addLayer(mk);
    });
    if (fit && !pick && pts.length) map.fitBounds(pts, { padding: [50, 50], maxZoom: 14 });
    setTimeout(() => { try { hydrate(); } catch (e) {} }, 60);
    if (routeLine) mapRuta(true);
  }
  function mapRuta(forzar) {
    if (!map || !window.L) return;
    if (routeLine) { try { map.removeLayer(routeLine); } catch (e) {} routeLine = null; if (!forzar) { const b = $('hb-rt'); if (b) b.classList.remove('on'); return; } }
    const v = lugVisitados().filter((l) => !mapYear || placeDates(l).some((f) => String(f).slice(0, 4) === mapYear)); if (v.length < 2) { if (!forzar) toast('Hacen falta al menos 2 lugares visitados con fecha'); return; }
    const C = { dark: ['#ffd54a', '#000'], osm: ['#c2185b', '#fff'], sat: ['#00e5ff', '#000'] }[mapBase] || ['#ff4d7d', '#fff'], pts = v.map((l) => [l.lat, l.lng]);
    routeLine = window.L.layerGroup([window.L.polyline(pts, { color: C[1], weight: 9, opacity: .85 }), window.L.polyline(pts, { color: C[0], weight: 5, opacity: 1, dashArray: '10 10' })]).addTo(map);
    const b = $('hb-rt'); if (b) b.classList.add('on');
  }
  function musica() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = new AC(), out = ac.createGain(), dest = ac.createMediaStreamDestination ? ac.createMediaStreamDestination() : null;
    out.gain.value = .9; out.connect(ac.destination); if (dest) out.connect(dest); ac.resume();
    const N = [261.6, 329.6, 392, 523.3, 220, 261.6, 329.6, 440, 174.6, 220, 261.6, 349.2, 196, 246.9, 293.7, 392]; let k = 0;
    const toca = () => { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = N[k++ % N.length] * 2; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.15); };
    toca(); const id = setInterval(toca, 380);
    return { pista: dest ? dest.stream.getAudioTracks()[0] : null, parar: () => { clearInterval(id); ac.close(); } };
  }
  function mapViaje() {
    const v = lugVisitados().filter((l) => !mapYear || placeDates(l).some((f) => String(f).slice(0, 4) === mapYear)), b = $('hb-pl');
    if (viajeOn) { viajeOn = false; clearTimeout(viajeT); if (b) b.textContent = '▶ Nuestro viaje'; return; }
    if (v.length < 2) { toast('Hacen falta al menos 2 lugares visitados con fecha'); return; }
    viajeOn = true; if (b) b.textContent = '⏹ Detener'; if (!routeLine) mapRuta(); let i = 0;
    const vivo = () => { if (!viajeOn || !map || cur !== 'lugares' || !$('hb-map')) { viajeOn = false; return false; } return true; };
    const ir = (id) => { const e = $(id); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    const luego = (ms, fn) => { viajeT = setTimeout(() => { if (vivo()) fn(); }, ms); };
    const paso = () => {
      if (i >= v.length) { viajeOn = false; const bb = $('hb-pl'); if (bb) bb.textContent = '▶ Nuestro viaje'; finViaje(v); return; }
      ir('hb-map'); const l = v[i++];
      luego(700, () => { showPlace(l.id, true); window.FX && FX.pagina && FX.pagina('rec');
        luego(2200, () => { ir('hb-pd'); luego(3800, paso); }); });
    };
    paso();
  }
  function finViaje(v) {
    const cual = mapYear ? 'de ' + mapYear : 'de este año';
    modal('<h3>💖 Esos son nuestros viajes ' + cual + '</h3><p class="hb-small">' + v.length + ' lugares juntos.</p><button class="hb-btn" id="vj-g" type="button">🎬 Preparar mi video</button><button class="hb-btn ghost" id="vj-x" type="button">Cerrar</button>');
    $('vj-x').onclick = closeModal; $('vj-g').onclick = () => prepararVideo(v, cual);
  }
  /* Codifica el video cuadro por cuadro (WebCodecs): funciona en el teléfono, no graba la pantalla y sale limpio. */
  function cargarMux() {
    if (window.Mp4Muxer) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.min.js'; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('mux')); }; document.head.appendChild(s); });
  }
  async function pistaMusica(seg) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 48000, ac = new OC(2, Math.ceil(sr * seg), sr);
    const N = [261.6, 329.6, 392, 523.3, 220, 261.6, 329.6, 440, 174.6, 220, 261.6, 349.2, 196, 246.9, 293.7, 392];
    for (let k = 0, t = 0; t < seg - .4; k++, t += .38) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = N[k % N.length] * 2; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1.15); }
    return ac.startRendering();
  }
  async function codificar(cv, escenas, sigue, avance, conAudio) {
    await cargarMux();
    const FPS = 30, seg = escenas.reduce((t, e) => t + e.s, 0), base = { width: cv.width, height: cv.height, bitrate: 5000000, framerate: FPS, avc: { format: 'avc' } };
    let cfg = null;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f']) { const c = Object.assign({ codec }, base); if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; } }
    if (!cfg) throw new Error('h264');
    let audio = null;
    if (conAudio && window.AudioEncoder && window.AudioData) {
      for (const [codec, nombre] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) { audio = { c, nombre }; break; } } catch (e) {} }
    }
    const op = { target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: cv.width, height: cv.height }, fastStart: 'in-memory' };
    if (audio) op.audio = { codec: audio.nombre, sampleRate: 48000, numberOfChannels: 2 };
    const mux = new Mp4Muxer.Muxer(op); let falla = null;
    const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => { falla = e; } }); ve.configure(cfg);
    let n = 0;
    for (const es of escenas) {
      if (es.antes) await es.antes();
      const cuadros = Math.round(es.s * FPS);
      for (let i = 0; i < cuadros; i++, n++) {
        if (falla) throw falla; if (!sigue()) { ve.close(); return null; }
        es.d(i / Math.max(1, cuadros - 1));
        const f = new VideoFrame(cv, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(f, { keyFrame: n % 60 === 0 }); f.close();
        while (ve.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
        if (n % 10 === 0) { avance(Math.round(n / (seg * FPS) * 100)); await new Promise((r) => setTimeout(r, 0)); }
      }
    }
    await ve.flush(); ve.close(); if (falla) throw falla;
    if (audio) {
      const buf = await pistaMusica(n / FPS), ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => { falla = e; } }); ae.configure(audio.c);
      for (let i = 0; i < buf.length; i += 4800) {
        const len = Math.min(4800, buf.length - i), datos = new Float32Array(len * 2); datos.set(buf.getChannelData(0).subarray(i, i + len), 0); datos.set(buf.getChannelData(1).subarray(i, i + len), len);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: datos }); ae.encode(ad); ad.close();
      }
      await ae.flush(); ae.close(); if (falla) throw falla;
    }
    mux.finalize();
    return { blob: new Blob([mux.target.buffer], { type: 'video/mp4' }), audio: !!audio };
  }
  /* Intro del calendario dibujada en lienzo: abre el video del recorrido. */
  function introVideo(fecha, msg) {
const c=document.createElement('canvas'); c.width=1080; c.height=1920; const x=c.getContext('2d');
const MES=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
const INI=Date.UTC(2026,10,11), FPS=30, DUR=11, S=2, CE=150, W=7*CE+80;
const sh=document.createElement('canvas'), g=sh.getContext('2d');
let T, H, off, dias, previos, tx, ty, pintado;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);

function preparar(){
  T=clamp(Date.parse(fecha)||Date.now(),INI,Date.UTC(2027,11,31));
  const d=new Date(T), y=d.getUTCFullYear(), m=d.getUTCMonth();
  off=(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7;
  dias=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  previos=[]; for(let i=1;i<d.getUTCDate();i++) if(Date.UTC(y,m,i)>=INI) previos.push(i);
  H=280+Math.ceil((off+dias)/7)*CE+40;
  const p=off+d.getUTCDate()-1;
  tx=40+(p%7)*CE+CE/2; ty=280+Math.floor(p/7)*CE+CE/2;
  sh.width=W*S; sh.height=H*S; pintado='';
}
function caja(a,b,w,h,r){g.beginPath();g.roundRect(a,b,w,h,r);}
function hoja(n,luz){
  if(pintado===n+'|'+luz) return; pintado=n+'|'+luz;
  const d=new Date(T), y=d.getUTCFullYear(), m=d.getUTCMonth();
  g.setTransform(S,0,0,S,0,0); g.clearRect(0,0,W,H);
  g.fillStyle='#240b18'; caja(0,0,W,H,36); g.fill();
  g.textAlign='center'; g.textBaseline='middle';
  g.fillStyle='#f7e29c'; g.font='700 72px Cinzel,serif'; g.fillText(MES[m]+' '+y,W/2,110);
  g.font='600 34px Montserrat,sans-serif'; g.fillStyle='#b9a8a5';
  [...'LMMJVSD'].forEach((l,i)=>g.fillText(l,40+i*CE+CE/2,235));
  for(let i=1;i<=dias;i++){
    const p=off+i-1, a=40+(p%7)*CE+6, b=280+Math.floor(p/7)*CE+6, w=CE-12;
    const u=Date.UTC(y,m,i), pas=previos.indexOf(i)>=0&&previos.indexOf(i)<n, hoy=u===T;
    g.globalAlpha=u<INI?.42:1;
    g.fillStyle=hoy&&luz?'#c2164a':pas?'#6b2430':'#3a1527'; caja(a,b,w,w,20); g.fill();
    if(pas||hoy){g.strokeStyle='#d4af37';g.lineWidth=hoy&&luz?7:2;g.stroke();}
    g.fillStyle=pas?'#ffe2a0':'#fff5e9'; g.font='600 52px Montserrat,sans-serif'; g.fillText(i,a+w/2,b+w/2);
    if(pas){g.strokeStyle='#f7e29c';g.lineWidth=5;g.beginPath();g.moveTo(a+20,b+w*.62);g.lineTo(a+w-20,b+w*.38);g.stroke();}
  }
  g.globalAlpha=1;
}
function camara(p){
  const k=Math.min(1080*.92/W,1920*.82/H), X=W*.5, Y=H*.46;
  const a=f=>[X+(tx-X)*f,Y+(ty-Y)*f];
  const K=[[0,X,Y,56,k*.78],[.42,...a(.6),52,k*1.2],[.68,...a(.93),46,k*2.3],[.86,tx,ty,22,k*3.6],[1,tx,ty,0,3.8]];
  let i=0; while(i<3&&p>K[i+1][0]) i++;
  const t=ease(clamp((p-K[i][0])/(K[i+1][0]-K[i][0])));
  return K[i].map((v,j)=>v+(K[i+1][j]-v)*t);
}
function dibujar(t){
  x.fillStyle='#12060d'; x.fillRect(0,0,1080,1920);
  if(t<7.9){
    const n=Math.floor(clamp((t-1.1)/3.1)*previos.length); hoja(n,t>5);
    const [,fx,fy,ang,z]=camara(clamp(t/7.5)), r=ang*Math.PI/180, sn=Math.sin(r), cs=Math.cos(r), P=2600;
    const pr=v=>{const dy=(v-fy)*z, den=P-dy*sn; if(den<P*.2) return null; const s=P/den; return [960+dy*cs*s,s];};
    for(let v=0;v<H;v+=4){
      const a=pr(v), b=pr(Math.min(v+4,H)); if(!a||!b||b[0]<0||a[0]>1920) continue;
      const s=(a[1]+b[1])/2;
      x.drawImage(sh,0,v*S,W*S,Math.min(4,H-v)*S,540-fx*z*s,a[0],W*z*s,b[0]-a[0]+1);
    }
  } else {
    for(let i=0;i<26;i++){
      x.globalAlpha=.25+(i%5)*.12; x.fillStyle=i%3?'#e23a6a':'#f7e29c';
      x.font=(30+(i*17)%60)+'px serif'; x.textAlign='center';
      x.fillText('♥',(i*397)%1080+Math.sin(t+i)*30, 2000-(((t-7.9)*(160+i*9)+i*211)%2100));
    }
    x.globalAlpha=clamp((t-8.1)/.8); x.fillStyle='#fff5e9'; x.textAlign='center';
    let tam=150; do{x.font=tam+'px "Great Vibes",cursive';tam-=4;}while(x.measureText(msg).width>980&&tam>40);
    x.fillText(msg,540,920);
    const d=new Date(T); x.font='600 40px Montserrat,sans-serif'; x.fillStyle='#f7e29c';
    x.fillText(d.getUTCDate()+' de '+MES[d.getUTCMonth()].toLowerCase()+' de '+d.getUTCFullYear(),540,1050);
    x.globalAlpha=1;
  }
  const fl=Math.max(0,1-Math.abs(t-7.9)/.45), negro=clamp(1-t/1.2);
  if(fl){x.fillStyle=`rgba(255,240,225,${fl})`;x.fillRect(0,0,1080,1920);}
  if(negro){x.fillStyle=`rgba(18,6,13,${negro})`;x.fillRect(0,0,1080,1920);}
}
preparar(); return (t)=>{ dibujar(t); return c; };
  }
  /* ================= Video del recorrido =================
     1) prepararVideo(): se elige mapa, acercamiento, lugares y fotos.
     2) videoViaje(): mapa animado con pines con foto y líneas, dibujado en un lienzo en el propio dispositivo. */
  const VID_ZOOM = [[15, 'Cerca'], [16, 'Más cerca'], [17, 'Muy cerca'], [18, 'Máximo']];
  const VID_BASES = { dark: ['🌙 Oscuro', '#ffd54a', '#1a0a12'], osm: ['🗺️ Calles', '#c2185b', '#ffffff'], sat: ['🛰️ Satélite', '#00e5ff', '#00222a'] };
  const vidFotos = (id) => photos().filter((p) => p.lugar_id === id).sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')));
  const vidTesela = (base, z, x, y) => MAP_BASES[base][1].replace('{z}', z).replace('{x}', x).replace('{y}', y) + '?video';
  /* Proyección Web Mercator en el rango 0..1 */
  const vidXY = (l) => { const r = Math.max(-85, Math.min(85, l.lat)) * Math.PI / 180; return [(l.lng + 180) / 360, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2]; };

  /* ---- Piezas que usan igual el video y la vista previa (así lo que se ve antes es lo que sale) ---- */
  const VW = 720, VH = 1280, VCY = 600;   // VCY: altura de pantalla donde queda el punto enfocado
  const vidImg = (src, cors) => new Promise((res) => { if (!src) return res(null); const im = new Image(); if (cors) { im.crossOrigin = 'anonymous'; im.referrerPolicy = 'origin'; } const t = setTimeout(() => res(null), 12000); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = src; });
  const vidDrive = async (id) => { let d = await idb.get(id); if (!d) { const j = await api('GET', { action: 'foto_drive', id }).catch(() => null); d = j && j.ok ? j.data : null; if (d && d.length < 450000) idb.set(id, d); } return d; };
  /* Las fotos se reducen antes de usarlas para que el teléfono no se quede sin memoria. */
  const vidAchica = (im, max) => { if (!im) return null; const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; };
  const vidFoto = async (p) => { if (!/^drive_/.test(p.archivo)) return vidAchica(await vidImg(FOTOS_DIR + encodeURIComponent(p.archivo)), 1100); let d = await vidDrive(p.archivo.slice(6)); if (!d && p.miniatura) d = await vidDrive(p.miniatura); return vidAchica(await vidImg(d), 1100); };
  function vidVisibles(base, cam, fn) {
    const zMax = base === 'sat' ? 18 : 19, z = Math.max(0, Math.min(zMax, cam.vuela ? 2 * Math.round(cam.z / 2) : Math.round(cam.z))), n = Math.pow(2, z), lado = 256 * Math.pow(2, cam.z - z);
    const ox = VW / 2 - cam.x * n * lado, oy = VCY - cam.y * n * lado;
    for (let tx = Math.floor(-ox / lado); tx * lado + ox < VW; tx++) for (let ty = Math.max(0, Math.floor(-oy / lado)); ty < n && ty * lado + oy < VH; ty++) fn(z, ((tx % n) + n) % n, ty, tx * lado + ox, ty * lado + oy, lado);
  }
  async function vidTeselas(base, usa, teselas, sigue) {
    const cola = [];
    usa.forEach((t, clave) => { const ya = teselas.get(clave); if (ya) { teselas.delete(clave); teselas.set(clave, ya); } else cola.push([clave, t]); });
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (cola.length && sigue()) {
        const [clave, t] = cola.shift(), im = await vidImg(vidTesela(base, t[0], t[1], t[2]), true);
        if (im) teselas.set(clave, vidTinte(im, base));
      }
    }));
  }
  function vidMapa(g, base, teselas, cam) {
    g.fillStyle = base === 'osm' ? '#dfdad3' : '#17101a'; g.fillRect(0, 0, VW, VH);
    vidVisibles(base, cam, (z, x, y, dx, dy, lado) => {
      for (let s = 0; s <= z && s < 8; s++) {   // si falta una tesela, se usa la de un nivel más lejano
        const t = teselas.get((z - s) + '/' + (x >> s) + '/' + (y >> s)); if (!t) continue;
        const parte = 256 / (1 << s); g.drawImage(t, (x % (1 << s)) * parte, (y % (1 << s)) * parte, parte, parte, dx, dy, lado + 1, lado + 1); return;
      }
    });
  }
  const vidPantalla = (cam, p) => { const s = 256 * Math.pow(2, cam.z); return [VW / 2 + (p[0] - cam.x) * s, VCY + (p[1] - cam.y) * s]; };
  /* Líneas entre lugares. hasta = cuántos tramos van dibujados (admite decimales). */
  function vidLineas(g, base, P, cam, hasta, punta) {
    if (hasta <= 0 || P.length < 2) return;
    const S = P.map((p) => vidPantalla(cam, p)), pts = [S[0]];
    for (let i = 1; i < S.length && i - 1 < hasta; i++) { const t = Math.min(1, hasta - (i - 1)); pts.push([S[i - 1][0] + (S[i][0] - S[i - 1][0]) * t, S[i - 1][1] + (S[i][1] - S[i - 1][1]) * t]); }
    const traza = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = VID_BASES[base][2]; g.lineWidth = 16; traza();
    g.strokeStyle = VID_BASES[base][1]; g.lineWidth = 9; g.setLineDash([22, 16]); traza(); g.restore();
    if (punta) { const f = pts[pts.length - 1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '56px system-ui, sans-serif'; g.fillStyle = '#ff4d7d'; g.fillText('💖', f[0], f[1]); g.textBaseline = 'alphabetic'; }
  }
  const vidCaja = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  /* Parte un texto en renglones que caben en el ancho (también corta palabras larguísimas). */
  function vidRenglones(g, t, ancho, max) {
    const L = [''];
    String(t).trim().split(/\s+/).forEach((w) => {
      const u = L[L.length - 1] ? L[L.length - 1] + ' ' + w : w;
      if (g.measureText(u).width <= ancho) { L[L.length - 1] = u; return; }
      if (L[L.length - 1]) L.push('');
      Array.from(w).forEach((ch) => { if (g.measureText(L[L.length - 1] + ch).width > ancho) L.push(''); L[L.length - 1] += ch; });
    });
    return L.slice(0, max);
  }
  function vidTexto(g, t, y, tam, col) { g.textAlign = 'center'; g.fillStyle = col || '#fff'; g.font = '700 ' + tam + 'px system-ui, sans-serif'; vidRenglones(g, t, VW - 100, 4).forEach((q, k) => g.fillText(q, VW / 2, y + k * tam * 1.2, VW - 80)); }
  const vidTitulo = (g, t) => { g.fillStyle = 'rgba(20,6,12,.82)'; vidCaja(g, 30, 40, VW - 60, 88, 26); g.fill(); vidTexto(g, t, 97, 36, '#f6d78b'); };
  /* Tarjeta de abajo: nombre del lugar, fecha y, si lo escribieron, su texto. Devuelve dónde empieza. */
  function vidRotulo(g, nombre, fecha, texto) {
    g.font = '500 32px system-ui, sans-serif';
    const L = texto && texto.trim() ? vidRenglones(g, texto, VW - 120, 4) : [];
    if (!nombre && !L.length) return 1240;
    const alto = (nombre ? 180 : 44) + (L.length ? L.length * 42 + (nombre ? 12 : 0) : 0), y = 1240 - alto;
    g.fillStyle = 'rgba(20,6,12,.85)'; vidCaja(g, 30, y, VW - 60, alto, 28); g.fill(); g.textAlign = 'center';
    if (nombre) { g.fillStyle = '#fff'; g.font = '700 42px system-ui, sans-serif'; g.fillText(nombre, VW / 2, y + 75, VW - 100); vidTexto(g, fecha, y + 136, 30, '#f6d78b'); }
    g.textAlign = 'center'; g.fillStyle = '#ffe9f0'; g.font = '500 32px system-ui, sans-serif';
    L.forEach((q, k) => g.fillText(q, VW / 2, y + (nombre ? 192 : 52) + k * 42, VW - 90));
    return y;
  }
  /* Foto con marco blanco encima del fondo, con su tarjeta. a = avance de la escena (0..1). */
  function vidRecuerdo(g, im, pie, a) {
    const conLugar = !!pie.nombre;
    g.globalAlpha = 1; const arriba = vidRotulo(g, pie.nombre, pie.fecha, pie.texto) - 30;
    const e = Math.min((conLugar ? 620 : 660) / im.width, Math.min(conLugar ? 820 : 940, arriba - 188) / im.height) * (1 + a * .04), w = im.width * e, h = im.height * e, cy = (160 + arriba) / 2;
    g.globalAlpha = Math.min(1, a * 5); g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = '#fff'; g.fillRect((VW - w) / 2 - 14, cy - h / 2 - 14, w + 28, h + 28); g.restore();
    g.drawImage(im, (VW - w) / 2, cy - h / 2, w, h); g.globalAlpha = 1;
  }
  const vidLeeTextos = () => { try { return JSON.parse(localStorage.getItem('hb_video_textos') || '{}') || {}; } catch (e) { return {}; } };
  const vidGuardaTextos = (t) => { try { localStorage.setItem('hb_video_textos', JSON.stringify(t)); } catch (e) {} };

  /* Vista previa de una foto tal como saldrá en el video. */
  async function vidVistaPrevia(p, lugares, op) {
    const m = $('hb-modal'), ov = document.createElement('div'); ov.className = 'vp-prev';
    ov.innerHTML = '<canvas width="' + VW + '" height="' + VH + '" aria-label="Vista previa"></canvas><p class="hb-small">Cargando la vista previa…</p><button class="hb-btn" type="button">← Volver</button>';
    m.appendChild(ov); ov.querySelector('button').onclick = () => ov.remove(); ov.querySelector('button').focus();
    const cv = ov.querySelector('canvas'), g = cv.getContext('2d'), aviso = ov.querySelector('p'), sigue = () => ov.isConnected;
    g.fillStyle = '#17080f'; g.fillRect(0, 0, VW, VH);
    const im = await vidFoto(p); if (!sigue()) return;
    if (!im) { aviso.textContent = 'No se pudo cargar la foto. Revisa tu internet.'; return; }
    const texto = op.textos[p.archivo] || '', l = lugarById(p.lugar_id), k = lugares.findIndex((x) => l && x.id === l.id);
    if (k >= 0) {
      const P = lugares.map(vidXY), cam = { x: P[k][0], y: P[k][1], z: op.zoom + .25 }, usa = new Map(), teselas = new Map();
      vidVisibles(op.base, cam, (z, x, y) => usa.set(z + '/' + x + '/' + y, [z, x, y]));
      await vidTeselas(op.base, usa, teselas, sigue); if (!sigue()) return;
      vidMapa(g, op.base, teselas, cam); vidLineas(g, op.base, P, cam, k, false); g.fillStyle = 'rgba(18,6,13,.72)'; g.fillRect(0, 0, VW, VH);
      vidRecuerdo(g, im, { nombre: l.nombre, fecha: fmtDate(placeDates(l)[0]), texto }, .5); vidTitulo(g, 'Nuestros recuerdos 📸');
    } else { vidRecuerdo(g, im, { texto }, .5); vidTitulo(g, 'Más recuerdos 📸'); }
    aviso.textContent = 'Así se verá en el video.';
  }

  function prepararVideo(v, cual) {
    const op = { base: VID_BASES[mapBase] ? mapBase : 'dark', zoom: 17, intro: true, sonido: true, lugares: new Set(v.map((l) => l.id)), fotos: new Set(), textos: vidLeeTextos() };
    v.forEach((l) => vidFotos(l.id).slice(-3).forEach((p) => op.fotos.add(p.archivo)));
    const sueltas = photos().filter((p) => !v.some((l) => l.id === p.lugar_id));
    const mini = (p) => '<button type="button" class="vp-f" data-f="' + esc(p.archivo) + '" aria-pressed="' + op.fotos.has(p.archivo) + '" aria-label="' + esc(p.nota || 'Foto ' + fmtDate(p.fecha)) + '"><img alt="" loading="lazy" decoding="async" src="' + esc(thumbSrc(p)) + '"></button>';
    const grupo = (titulo, fs, id) => '<div class="vp-g"' + (id ? ' data-g="' + esc(id) + '"' : '') + '><div class="vp-h">' + (id ? '<label><input type="checkbox" data-l="' + esc(id) + '" checked> ' + titulo + '</label>' : '<b>' + titulo + '</b>') + (fs.length ? '<span><button type="button" data-t="1">Todas</button><button type="button" data-t="0">Ninguna</button></span>' : '') + '</div>' +
      (fs.length ? '<div class="vp-grid">' + fs.map(mini).join('') + '</div><div class="vp-tx"></div>' : '<p class="hb-small">Sin fotos todavía. El lugar sale igual en el mapa.</p>') + '</div>';
    const p0 = vidXY(v[0]), tz = 13, tx = Math.floor(p0[0] * 8192), ty = Math.floor(p0[1] * 8192);
    modal('<h3>🎬 Preparar mi video</h3>' +
      '<p class="vp-t">1. Elige el mapa</p><div class="vp-maps">' + Object.keys(VID_BASES).map((k) => '<button type="button" class="vp-m" data-m="' + k + '" aria-pressed="' + (k === op.base) + '"><span class="vp-img ' + k + '"><img alt="" referrerpolicy="origin" src="' + esc(vidTesela(k, tz, tx, ty)) + '"></span><b>' + VID_BASES[k][0] + '</b></button>').join('') + '</div>' +
      '<p class="vp-t">2. Acercamiento</p><div class="vp-z">' + VID_ZOOM.map((z) => '<button type="button" class="vp-c" data-z="' + z[0] + '" aria-pressed="' + (z[0] === op.zoom) + '">' + z[1] + '</button>').join('') + '</div>' +
      '<p class="vp-t">3. Lugares y fotos <small>(toca una foto para ponerla o quitarla; abajo puedes escribirle un texto)</small></p>' +
      v.map((l) => grupo('📍 ' + esc(l.nombre) + ' <small>' + fmtDate(placeDates(l)[0]) + '</small>', vidFotos(l.id), l.id)).join('') +
      (sueltas.length ? grupo('📸 Más recuerdos (fotos de otros momentos)', sueltas) : '') +
      '<label class="vp-o"><input type="checkbox" id="vp-in" checked> Empezar con la intro del calendario</label><label class="vp-o"><input type="checkbox" id="vp-so" checked> Con música</label>' +
      '<div class="vp-pie"><span class="hb-small" id="vp-n"></span><button class="hb-btn" id="vp-ok" type="button">🎬 Crear video</button><button class="hb-btn ghost" id="vp-x" type="button">Cancelar</button></div>', 'wide');
    const box = $('hb-modal').querySelector('.mbox');
    const elegidos = () => v.filter((l) => op.lugares.has(l.id));
    const activas = () => { const vis = new Set(elegidos().map((l) => l.id)), ids = new Set(v.map((l) => l.id)); return photos().filter((p) => op.fotos.has(p.archivo) && (!ids.has(p.lugar_id) || vis.has(p.lugar_id))); };
    const cuenta = () => {
      const n = elegidos().length, fs = activas(), f = fs.length, s = Math.round((op.intro ? 11 : 0) + 9 + n * 6 + f * 2.2 + fs.filter((p) => (op.textos[p.archivo] || '').trim()).length * 1.4);
      $('vp-n').textContent = n + (n === 1 ? ' lugar · ' : ' lugares · ') + f + (f === 1 ? ' foto · ' : ' fotos · ') + 'dura cerca de ' + Math.floor(s / 60) + ':' + pad(s % 60);
      $('vp-ok').disabled = !n;
    };
    const marca = (sel, b) => box.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    box.querySelectorAll('.vp-m').forEach((b) => { b.onclick = () => { op.base = b.dataset.m; marca('.vp-m', b); }; });
    box.querySelectorAll('.vp-c').forEach((b) => { b.onclick = () => { op.zoom = Number(b.dataset.z); marca('.vp-c', b); }; });
    const porArchivo = {}; photos().forEach((p) => { porArchivo[p.archivo] = p; });
    /* Una fila por cada foto puesta: miniatura, texto y vista previa. */
    const pintaTextos = (gr) => {
      const caja = gr.querySelector('.vp-tx'); if (!caja) return;
      const fs = Array.from(gr.querySelectorAll('.vp-f')).map((b) => porArchivo[b.dataset.f]).filter((p) => p && op.fotos.has(p.archivo));
      caja.innerHTML = fs.map((p, i) => '<div class="vp-r" data-f="' + esc(p.archivo) + '"><img alt="" src="' + esc(thumbSrc(p)) + '"><input class="hb-in" type="text" maxlength="100" aria-label="Texto de la foto ' + (i + 1) + '" placeholder="Escribe algo (opcional)" value="' + esc(op.textos[p.archivo] || '') + '"><button type="button" aria-label="Vista previa de la foto ' + (i + 1) + '">👁️ Vista previa</button></div>').join('');
      caja.querySelectorAll('.vp-r').forEach((r) => {
        const a = r.dataset.f;
        r.querySelector('input').oninput = (e) => { if (e.target.value.trim()) op.textos[a] = e.target.value; else delete op.textos[a]; vidGuardaTextos(op.textos); cuenta(); };
        r.querySelector('button').onclick = () => vidVistaPrevia(porArchivo[a], elegidos(), op);
      });
      hydrate();
    };
    const pon = (b, si) => { si ? op.fotos.add(b.dataset.f) : op.fotos.delete(b.dataset.f); b.setAttribute('aria-pressed', String(si)); };
    box.querySelectorAll('.vp-f').forEach((b) => { b.onclick = () => { pon(b, !op.fotos.has(b.dataset.f)); pintaTextos(b.closest('.vp-g')); cuenta(); }; });
    box.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { b.closest('.vp-g').querySelectorAll('.vp-f').forEach((f) => pon(f, b.dataset.t === '1')); pintaTextos(b.closest('.vp-g')); cuenta(); }; });
    box.querySelectorAll('[data-l]').forEach((c) => { c.onchange = () => { c.checked ? op.lugares.add(c.dataset.l) : op.lugares.delete(c.dataset.l); c.closest('.vp-g').classList.toggle('off', !c.checked); cuenta(); }; });
    $('vp-in').onchange = (e) => { op.intro = e.target.checked; cuenta(); };
    $('vp-so').onchange = (e) => { op.sonido = e.target.checked; };
    $('vp-x').onclick = closeModal;
    $('vp-ok').onclick = () => videoViaje(elegidos(), cual, Object.assign({}, op, { elegidas: activas() }));
    box.querySelectorAll('.vp-g').forEach(pintaTextos); cuenta(); hydrate();
  }

  /* Aplica a cada tesela los mismos colores que se ven en el mapa de la web. */
  function vidTinte(im, base) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 256, 256);
    try {
      const id = x.getImageData(0, 0, 256, 256), d = id.data, oscuro = base === 'dark', br = oscuro ? 1.2 : 1, co = oscuro ? 1.2 : 1.12, sa = oscuro ? 1.5 : (base === 'osm' ? 1.3 : 1.15);
      for (let i = 0; i < d.length; i += 4) {
        let r = d[i], g = d[i + 1], b = d[i + 2];
        if (oscuro) { const R = 255 - r, G = 255 - g, B = 255 - b; r = -.574 * R + 1.43 * G + .144 * B; g = .426 * R + .43 * G + .144 * B; b = .426 * R + 1.43 * G - .856 * B; }
        r = (r * br - 128) * co + 128; g = (g * br - 128) * co + 128; b = (b * br - 128) * co + 128;
        const l = .213 * r + .715 * g + .072 * b; d[i] = l + (r - l) * sa; d[i + 1] = l + (g - l) * sa; d[i + 2] = l + (b - l) * sa;
      }
      x.putImageData(id, 0, 0);
    } catch (e) {}
    return c;
  }

  async function videoViaje(v, cual, op) {
    const W0 = VW, H0 = VH;
    const tipo = window.MediaRecorder && ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rapido = window.VideoEncoder && window.VideoFrame;
    if (!rapido && (!tipo || !HTMLCanvasElement.prototype.captureStream)) { toast('Este navegador no permite crear videos. Prueba con Chrome.'); return; }
    modal('<h3>🎬 Tu video</h3><p class="hb-small" id="vj-e">Preparando fotos y mapas… no salgas de esta pantalla.</p><canvas id="vj-c" width="720" height="1280" style="display:block;margin:0 auto;height:45vh;max-width:100%;border-radius:12px;background:#17080f"></canvas><div id="vj-r"></div><button class="hb-btn ghost" id="vj-x" type="button">Cerrar</button>');
    let cancelado = false; const cv = $('vj-c'), g = cv.getContext('2d');
    $('vj-x').onclick = () => { cancelado = true; closeModal(); };
    const sigue = () => !cancelado && cv.isConnected && cv.getClientRects().length > 0;
    /* ---- Fotos elegidas ---- */
    const fotosDe = new Map(), pinImg = new Map(); let sueltas = [], cargadas = 0;
    for (const p of op.elegidas) {
      if (!sigue()) return;
      $('vj-e').textContent = 'Preparando foto ' + (++cargadas) + ' de ' + op.elegidas.length + '…';
      const im = await vidFoto(p); if (!im) continue;
      const dato = { im, texto: (op.textos[p.archivo] || '').trim() };
      if (v.some((l) => l.id === p.lugar_id)) { if (!fotosDe.has(p.lugar_id)) fotosDe.set(p.lugar_id, []); fotosDe.get(p.lugar_id).push(dato); } else sueltas.push(dato);
    }
    for (const l of v) {
      const primero = (fotosDe.get(l.id) || [])[0]; let im = primero && primero.im;
      if (!im) { const p = lugFoto(l); if (p) { if (p.miniatura) im = vidAchica(await vidImg(await vidDrive(p.miniatura)), 300); else im = await vidFoto(p); } }
      if (im) pinImg.set(l.id, im);
    }

    /* ---- Cámara: x, y en 0..1 y z = nivel de acercamiento ---- */
    const P = v.map(vidXY), lim = (a) => Math.max(0, Math.min(1, a)), suave = (a) => { a = lim(a); return a * a * (3 - 2 * a); }, mezcla = (a, b, t) => a + (b - a) * t;
    const encuadre = (pts, max) => {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const z = Math.min(max, Math.log2((W0 - 260) / (256 * Math.max(x1 - x0, 1e-9))), Math.log2((H0 - 560) / (256 * Math.max(y1 - y0, 1e-9))));
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.max(3, z) };
    };
    const general = encuadre(P, v.length > 1 ? 15 : 12);
    const cerca = (k, extra) => ({ x: P[k][0], y: P[k][1], z: op.zoom + (extra || 0) });
    /* Vuelo: se aleja, se desplaza y vuelve a acercarse. */
    const vuelo = (a, b, t) => {
      const lejos = Math.min(a.z, b.z, encuadre([[a.x, a.y], [b.x, b.y]], 18).z), m = suave((t - .2) / .6);
      const z = t < .35 ? mezcla(a.z, lejos, suave(t / .35)) : t > .65 ? mezcla(lejos, b.z, suave((t - .65) / .35)) : lejos;
      return { x: mezcla(a.x, b.x, m), y: mezcla(a.y, b.y, m), z, m, vuela: t > .06 && t < .94 };
    };

    /* ---- Mapa ---- */
    const teselas = new Map();
    const mapa = (cam) => vidMapa(g, op.base, teselas, cam);
    const pantalla = vidPantalla, color = VID_BASES[op.base][1];
    const lineas = (cam, hasta, punta) => vidLineas(g, op.base, P, cam, hasta, punta);
    const caja = (x, y, w, h, r) => vidCaja(g, x, y, w, h, r);
    const cubre = (im, x, y, w, h) => { const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h); };
    /* Pines con foto, como en el mapa de la web, con el nombre debajo si no se enciman. */
    const pines = (cam, escala, foco) => {
      const ocupado = [], orden = v.map((l, i) => i).sort((a, b) => (a === foco) - (b === foco) || P[a][1] - P[b][1]);
      const puestos = orden.map((i) => { const xy = pantalla(cam, P[i]), e = i === foco ? 1.45 : escala; return { i, x: xy[0], y: xy[1], e }; }).filter((p) => p.x > -150 && p.x < W0 + 150 && p.y > -50 && p.y < H0 + 200);
      puestos.forEach((p) => {
        const t = 104 * p.e, x = p.x - t / 2, y = p.y - t - 20 * p.e, im = pinImg.get(v[p.i].id);
        g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = color;
        g.beginPath(); g.moveTo(p.x - 18 * p.e, y + t - 2); g.lineTo(p.x, p.y); g.lineTo(p.x + 18 * p.e, y + t - 2); g.fill(); caja(x, y, t, t, 20 * p.e); g.fill(); g.restore();
        g.save(); caja(x + 7 * p.e, y + 7 * p.e, t - 14 * p.e, t - 14 * p.e, 14 * p.e); g.clip(); g.fillStyle = '#2a1220'; g.fillRect(x, y, t, t);
        if (im) cubre(im, x, y, t, t); else { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = (t * .5) + 'px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText('📍', p.x, y + t / 2); g.textBaseline = 'alphabetic'; }
        g.restore();
      });
      puestos.slice().reverse().forEach((p) => {
        g.font = '700 ' + (p.i === foco ? 30 : 24) + 'px system-ui, sans-serif'; const nombre = v[p.i].nombre, w = Math.min(420, g.measureText(nombre).width + 28), h = p.i === foco ? 46 : 38, dentro = p.x > 0 && p.x < W0, x = dentro ? Math.max(8, Math.min(W0 - w - 8, p.x - w / 2)) : p.x - w / 2, y = p.y + 10;
        if (ocupado.some((o) => x < o[0] + o[2] && x + w > o[0] && y < o[1] + o[3] && y + h > o[1])) return; ocupado.push([x, y, w, h]);
        g.fillStyle = 'rgba(20,8,16,.9)'; caja(x, y, w, h, h / 2); g.fill(); g.strokeStyle = color; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nombre, x + w / 2, y + h / 2 + 1, w - 20); g.textBaseline = 'alphabetic';
      });
    };

    const fondo = () => { g.fillStyle = '#17080f'; g.fillRect(0, 0, W0, H0); };
    const titulo = (t) => vidTitulo(g, t);
    const pieDe = (k, texto) => ({ nombre: v[k].nombre, fecha: fmtDate(placeDates(v[k])[0]), texto });
    const rotulo = (k) => vidRotulo(g, v[k].nombre, fmtDate(placeDates(v[k])[0]));

    /* ---- Escenas ---- */
    const escenas = [];
    const deMapa = (s, camara, encima, dir) => escenas.push({ s, camara, dir, d: (a) => { const c = camara(a); mapa(c); encima(c, a); } });
    if (op.intro) {
      await Promise.all(['700 72px Cinzel', '150px "Great Vibes"', '600 40px Montserrat'].map((f) => document.fonts.load(f))).catch(() => {});
      const intro = introVideo(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador' }).format(new Date()), 'Te amo, mi reina ♥');
      escenas.push({ s: 11, d: (a) => g.drawImage(intro(a * 11), 0, 0, W0, H0) });
    }
    deMapa(4, (a) => Object.assign({}, general, { z: general.z + a * .15 }), (c, a) => {
      lineas(c, suave((a - .15) / .7) * (v.length - 1), a < .85); pines(c, .8, -1); titulo('Nuestro viaje 💖');
    });
    v.forEach((l, k) => {
      const desde = k ? cerca(k - 1, .25) : Object.assign({}, general, { z: general.z + .15 });
      deMapa(3.4, (a) => vuelo(desde, cerca(k), a), (c, a) => {
        lineas(c, k ? k - 1 + c.m : 0, k > 0 && a < .9); pines(c, .8, a > .75 ? k : -1); titulo(k ? 'Siguiente parada ✈️' : 'Primera parada 💫');
      }, k && fotosDe.has(v[k - 1].id) ? -1 : 0);
      deMapa(2.6, (a) => cerca(k, suave(a) * .25), (c) => { lineas(c, k, false); pines(c, .8, k); titulo(k ? 'Siguiente parada ✈️' : 'Primera parada 💫'); rotulo(k); });
      (fotosDe.get(l.id) || []).forEach((f, i) => {
        const camF = cerca(k, .25);
        escenas.push({ s: f.texto ? 3.6 : 2.2, camara: () => camF, dir: i ? 0 : 1, d: (a) => {
          mapa(camF); lineas(camF, k, false); g.fillStyle = 'rgba(18,6,13,.72)'; g.fillRect(0, 0, W0, H0);
          vidRecuerdo(g, f.im, pieDe(k, f.texto), a); titulo('Nuestros recuerdos 📸');
        } });
      });
    });
    sueltas.forEach((f) => escenas.push({ s: f.texto ? 3.6 : 2.2, d: (a) => { fondo(); vidRecuerdo(g, f.im, { texto: f.texto }, a); titulo('Más recuerdos 📸'); } }));
    const ult = cerca(v.length - 1, .25);
    deMapa(5, (a) => vuelo(ult, general, lim(a / .5)), (c, a) => {
      lineas(c, v.length - 1, false); pines(c, .8, -1);
      g.globalAlpha = suave((a - .45) / .2); g.fillStyle = 'rgba(20,6,12,.85)'; caja(30, 1000, W0 - 60, 260, 28); g.fill();
      vidTexto(g, 'Esos son nuestros viajes ' + cual + ' 💖', 1070, 40, '#f6d78b');
      vidTexto(g, 'Video hecho en Nuestro Rincón', 1186, 24, '#fff'); g.globalAlpha = 1;
    });

    /* ---- El mapa se descarga escena por escena (solo lo que se va a ver) y se libera lo viejo para no llenar la memoria ---- */
    const cargar = async (es) => {
      if (!es.camara) return;
      const usa = new Map(), pasos = Math.ceil(es.s * 30);
      for (let i = 0; i <= pasos; i++) vidVisibles(op.base, es.camara(i / pasos), (z, x, y) => usa.set(z + '/' + x + '/' + y, [z, x, y]));
      await vidTeselas(op.base, usa, teselas, sigue);
      for (const clave of teselas.keys()) { if (teselas.size <= 500) break; if (!usa.has(clave)) teselas.delete(clave); }
    };
    escenas.forEach((es) => { if (es.camara) es.antes = () => cargar(es); });
    const primera = escenas.find((es) => es.camara);
    $('vj-e').textContent = 'Descargando el mapa…';
    await primera.antes();
    if (!sigue()) return;
    if (!teselas.size) { $('vj-e').textContent = 'No se pudo descargar el mapa. Revisa tu internet e inténtalo otra vez.'; return; }

    /* La cámara baja a las fotos (dir 1) y sube otra vez al mapa (dir -1). */
    const capa = () => { const c = document.createElement('canvas'); c.width = W0; c.height = H0; return c; }, A = capa(), B = capa();
    const originales = escenas.slice();
    originales.forEach((es, i) => { if (!es.dir) return; const ant = originales[i - 1]; escenas[i] = { s: es.s, antes: es.antes, d: (a) => {
      const t = Math.min(1, a * es.s / .8); if (t >= 1) return es.d(a);
      const q = t * t * (3 - 2 * t), ax = A.getContext('2d'), bx = B.getContext('2d'); ant.d(1); ax.drawImage(cv, 0, 0); es.d(a); bx.drawImage(cv, 0, 0);
      g.drawImage(A, 0, -es.dir * q * H0); g.drawImage(B, 0, es.dir * (1 - q) * H0);
    } }; });
    $('vj-e').textContent = 'Grabando el video… no salgas de esta pantalla.';
    escenas[0].d(0);
    if (rapido) {
      try {
        const r = await codificar(cv, escenas, sigue, (p) => { $('vj-e').textContent = 'Creando el video… ' + p + ' %'; }, op.sonido);
        if (!r || !sigue()) return;
        entregar(r.blob, 'mp4', !op.sonido ? '¡Listo! Video sin música.' : r.audio ? '¡Listo! Video con sonido.' : '¡Listo! Este teléfono no permite agregar sonido; el video va sin audio.'); return;
      } catch (e) { console.warn(e); if (!tipo || !HTMLCanvasElement.prototype.captureStream) { $('vj-e').textContent = 'Este teléfono no pudo crear el video.'; return; } }
    }
    const flujo = cv.captureStream(30), m = op.sonido ? musica() : null; if (m && m.pista) flujo.addTrack(m.pista);
    const trozos = [], rec = new MediaRecorder(flujo, { mimeType: tipo, videoBitsPerSecond: 5000000 });
    rec.ondataavailable = (e) => { if (e.data.size) trozos.push(e.data); };
    const fin = new Promise((res) => { rec.onstop = res; }); rec.start();
    for (const es of escenas) {
      if (es.antes) { if (rec.state === 'recording') rec.pause(); await es.antes(); if (rec.state === 'paused') rec.resume(); }
      const t0 = performance.now(); let a = 0;
      while (a < 1 && sigue()) { a = Math.min(1, (performance.now() - t0) / (es.s * 1000)); es.d(a); await new Promise((r) => setTimeout(r, 33)); }
    }
    rec.stop(); await fin; if (m) m.parar();
    if (!sigue()) return;
    entregar(new Blob(trozos, { type: tipo.split(';')[0] }), tipo.indexOf('mp4') >= 0 ? 'mp4' : 'webm', '¡Listo! Ya puedes guardar tu video.');
  }
  function entregar(blob, ext, aviso) {
    const nombre = 'nuestro-viaje.' + ext;
    $('vj-e').textContent = aviso;
    $('vj-r').innerHTML = '<a class="hb-btn" id="vj-d" style="text-decoration:none;display:block;text-align:center">⬇️ Descargar video</a>';
    $('vj-d').href = URL.createObjectURL(blob); $('vj-d').download = nombre;
    const file = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { const c = document.createElement('button'); c.className = 'hb-btn ghost'; c.type = 'button'; c.textContent = '📤 Compartir'; c.onclick = () => navigator.share({ files: [file] }).catch(() => {}); $('vj-r').appendChild(c); }
  }
  function bindMapCtl() {
    const vc = $('hb-vc'); if (vc) vc.onclick = () => {
      const v = lugVisitados().filter((l) => !mapYear || placeDates(l).some((f) => String(f).slice(0, 4) === mapYear));
      if (!v.length) { toast('Hace falta al menos 1 lugar visitado con fecha'); return; }
      prepararVideo(v, mapYear ? 'de ' + mapYear : 'de este año');
    };
    const sb = $('hb-sat'); if (sb) sb.onclick = () => mapBaseSet(MAP_ORD[(MAP_ORD.indexOf(mapBase) + 1) % MAP_ORD.length]);
    const yr = $('hb-yr'); if (yr) yr.onchange = () => { mapYear = yr.value; mapPinta(true); };
    const rt = $('hb-rt'); if (rt) rt.onclick = () => mapRuta(false);
    const pl = $('hb-pl'); if (pl) pl.onclick = mapViaje;
  }
  function showPlace(id, quieto) {
    const l = lugarById(id); if (!l) return; selLugar = id;
    $('hb-ll').querySelectorAll('.hb-item').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    const gm = $('hb-gm'); if (gm) gm.src = gmapSrc(l, gmSat);
    if (map && isFinite(l.lat)) {
      map.flyTo([l.lat, l.lng], Math.max(map.getZoom(), 15), { duration: .8 });
      setTimeout(() => { document.querySelectorAll('.lp.sel').forEach((x) => x.classList.remove('sel')); const ic = markers[id] && markers[id]._icon; if (ic && ic.querySelector) { const q = ic.querySelector('.lp'); if (q) q.classList.add('sel'); } }, 950);
      if (selMk) { try { map.removeLayer(selMk); } catch (e) {} selMk = null; }
      if (!markers[id] && window.L) selMk = window.L.marker([l.lat, l.lng], { icon: pinIcon(l), title: l.nombre }).addTo(map);
    }
    const d = $('hb-pd'); d.style.display = 'block'; d.innerHTML = placeCard(l); bindPlace(d, l);
    if (!pick && !quieto) d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function editLugar(l, keep) {
    const draft = keep ? l : { id: l ? l.id : '', nombre: l ? l.nombre : '', lat: l ? String(l.lat) : '', lng: l ? String(l.lng) : '', fechas: l ? l.fechas.join(', ') : '', nota: l ? l.nota : '', estado: l && l.estado === 'por_visitar' ? 'por_visitar' : 'visitado' };
    modal('<h3>' + (draft.id ? 'Editar lugar' : 'Nuevo lugar') + '</h3>' + (FN().por_visitar ? '<label>Estado<select class="hb-in" id="p-st"><option value="visitado"' + (draft.estado === 'visitado' ? ' selected' : '') + '>📍 Ya lo visitamos</option><option value="por_visitar"' + (draft.estado === 'por_visitar' ? ' selected' : '') + '>⭐ Por visitar</option></select></label>' : '') + '<label>Nombre<input class="hb-in" id="p-n" maxlength="80" value="' + esc(draft.nombre) + '"></label>' +
      '<div class="row"><label>Latitud<input class="hb-in" id="p-la" inputmode="decimal" value="' + esc(draft.lat) + '"></label><label>Longitud<input class="hb-in" id="p-lo" inputmode="decimal" value="' + esc(draft.lng) + '"></label></div>' +
      '<label>Enlace de Google Maps (compartir → copiar enlace)<input class="hb-in" id="p-gl" placeholder="https://maps.app.goo.gl/... o 13.69, -89.19" autocomplete="off"></label><div class="row"><button class="hb-btn ghost" id="p-gb" type="button">🗺️ Usar este enlace</button></div>' +
      '<div class="row"><button class="hb-btn ghost" id="p-map" type="button">📍 Elegir en el mapa</button><button class="hb-btn ghost" id="p-gps" type="button">🎯 Mi ubicación</button></div>' +
      '<label>Fechas de visita (AAAA-MM-DD, separadas por coma)<textarea class="hb-in" id="p-f" rows="2">' + esc(draft.fechas) + '</textarea></label>' +
      '<div class="row"><input class="hb-in" id="p-fd" type="date" aria-label="Añadir fecha"><button class="hb-btn ghost" id="p-fa" type="button">Añadir fecha</button></div>' +
      '<label>Nota<textarea class="hb-in" id="p-t" rows="2" maxlength="300">' + esc(draft.nota) + '</textarea></label><div class="err" id="p-e"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="p-x" type="button">Cancelar</button><button class="hb-btn" id="p-g" type="button">Guardar</button></div>' + (draft.id ? '<button class="hb-btn danger" id="p-del" type="button">Borrar lugar</button>' : ''));
    const read = () => ({ id: draft.id, nombre: $('p-n').value.trim(), lat: $('p-la').value.trim(), lng: $('p-lo').value.trim(), fechas: $('p-f').value, nota: $('p-t').value.trim(), estado: $('p-st') ? $('p-st').value : draft.estado });
    $('p-x').onclick = closeModal;
    $('p-gb').onclick = async () => {
      const v = $('p-gl').value.trim(); if (!v) { $('p-e').textContent = 'Pega primero el enlace.'; return; }
      let c = parseCoords(v);
      if (!c && /^https:\/\//.test(v)) { $('p-e').style.color = ''; $('p-e').textContent = 'Leyendo el enlace…'; const j = await adminPost('mapa_resolver', { url: v }); if (j.ok && j.lat != null) c = [String(j.lat), String(j.lng)]; else if (j.error === 'cancel') return; }
      if (!c) { $('p-e').textContent = 'No pude sacar la ubicación de ese enlace. Prueba con otro enlace o escribe latitud y longitud.'; return; }
      $('p-la').value = Number(c[0]).toFixed(6); $('p-lo').value = Number(c[1]).toFixed(6); $('p-e').style.color = '#9fe3a5'; $('p-e').textContent = 'Ubicación lista ✓'; setTimeout(() => { $('p-e').style.color = ''; }, 2500);
    };
    $('p-fa').onclick = () => { const v = $('p-fd').value; if (isDate(v)) { $('p-f').value = ($('p-f').value.trim() ? $('p-f').value.trim() + ', ' : '') + v; $('p-fd').value = ''; } };
    $('p-map').onclick = () => { pick = { draft: read() }; closeModal(); lugaresTab = 'mapa'; selLugar = ''; vLugares(); };
    $('p-gps').onclick = () => { if (!navigator.geolocation) { $('p-e').textContent = 'Este dispositivo no permite ubicación.'; return; } navigator.geolocation.getCurrentPosition((pos) => { $('p-la').value = pos.coords.latitude.toFixed(6); $('p-lo').value = pos.coords.longitude.toFixed(6); }, () => { $('p-e').textContent = 'No se pudo obtener la ubicación.'; }); };
    if ($('p-del')) $('p-del').onclick = async () => { if (!confirm('¿Borrar este lugar? Sus fotos quedarán sin lugar.')) return; closeModal(); const j = await adminPost('lugar_borrar', { id: draft.id }); if (j.ok) { await load(); selLugar = ''; rerender(); toast('Lugar borrado'); } else if (j.error !== 'cancel') toast(errTxt(j)); };
    $('p-g').onclick = async () => {
      const v = read(), fechas = v.fechas.split(',').map((x) => x.trim()).filter(Boolean);
      if (!v.nombre) { $('p-e').textContent = 'Escribe el nombre.'; return; }
      if (!isFinite(Number(v.lat)) || !isFinite(Number(v.lng)) || v.lat === '' || v.lng === '') { $('p-e').textContent = 'Falta la ubicación (usa el mapa o escribe latitud y longitud).'; return; }
      if (fechas.some((f) => !isDate(f))) { $('p-e').textContent = 'Revisa las fechas (AAAA-MM-DD).'; return; }
      closeModal(); const j = await adminPost('lugar_guardar', { id: v.id, nombre: v.nombre, lat: Number(v.lat), lng: Number(v.lng), fechas, nota: v.nota, estado: v.estado });
      if (j.ok) { await load(); if (j.id) selLugar = j.id; rerender(); toast('Lugar guardado'); } else if (j.error !== 'cancel') toast(errTxt(j));
    };
  }

  /* ---------------- LÍNEA DE TIEMPO ---------------- */
  function vLinea() {
    const ev = [];
    if (isDate(D.fecha_conocernos)) ev.push({ k: D.fecha_conocernos, t: 'start', txt: '✨ Nos conocimos' });
    if (startParts()) ev.push({ k: D.fecha_inicio, t: 'start', txt: '💞 Comenzó nuestra historia' });
    pastAnniv().filter((a) => D.linea_aniv !== false || a.n % 12 === 0).forEach((a) => ev.push({ k: a.k, t: 'an', txt: '🎂 ' + a.label + ' juntos' }));
    D.lugares.forEach((l) => placeDates(l).forEach((f) => ev.push({ k: f, t: 'lug', txt: '📍 ' + l.nombre, id: l.id })));
    const byDate = {}; photos().forEach((p) => { if (isDate(p.fecha)) (byDate[p.fecha] = byDate[p.fecha] || []).push(p); });
    Object.keys(byDate).forEach((k) => ev.push({ k, t: 'ph', txt: '🖼️ ' + pl(byDate[k].length, 'foto', 'fotos'), ph: byDate[k] }));
    D.favoritos_cartas.forEach((k) => { const x = CD.disponibles.find((d) => d.fecha === k); ev.push({ k, t: 'carta', txt: '💌 Carta favorita' + (x && x.titulo ? ': ' + x.titulo : '') }); });
    D.notas.forEach((n) => { if (isDate(n.fecha)) ev.push({ k: n.fecha, t: 'nota', txt: '💬 ' + n.texto }); });
    ev.sort((a, b) => b.k.localeCompare(a.k));
    const sinF = D.notas.filter((n) => !isDate(n.fecha));
    const notasHtml = sinF.length ? '<div class="hb-card"><h3>💬 Notas de ella</h3>' + sinF.map((n) => '<p>' + esc(n.texto) + '</p>').join('') + '</div>' : '';
    if (!ev.length) { W().innerHTML = notasHtml + '<div class="hb-card"><h3>⏳ Línea de tiempo</h3><p>Aquí irá apareciendo nuestra historia: fotos, lugares y aniversarios.</p></div>'; return; }
    let h = '<div class="hb-tl">', y = '', m = '';
    ev.forEach((e, i) => { const p = e.k.split('-'); if (p[0] !== y) { y = p[0]; m = ''; h += '<h4>' + y + '</h4>'; } if (p[1] !== m) { m = p[1]; h += '<h5>' + MES[Number(m) - 1] + '</h5>'; }
      h += '<button class="hb-ev" type="button" data-i="' + i + '"><b>' + esc(e.txt) + '</b><br><span class="hb-small">' + fmtDate(e.k) + '</span>' + (e.ph ? '<div class="th">' + e.ph.slice(0, 5).map((x) => '<img loading="lazy" alt="" src="' + thumbSrc(x) + '">').join('') + '</div>' : '') + '</button>'; });
    W().innerHTML = notasHtml + h + '</div>';
    W().querySelectorAll('.hb-ev').forEach((b) => { const e = ev[Number(b.dataset.i)]; b.querySelectorAll('img').forEach((im) => im.addEventListener('error', () => { im.style.display = 'none'; }));
      b.addEventListener('click', () => { if (e.t === 'ph') openViewer(e.ph, 0); else if (e.t === 'carta') openCarta(e.k); else if (e.t === 'lug') { selLugar = e.id; lugaresTab = 'mapa'; goto('lugares'); } }); });
  }

  /* ---------------- STOP SITE (bloqueo remoto del sitio) ---------------- */
  let sbMode = null, sbBusy = false, siteT = null, sbReason = '';
  function setSiteBlock(on) {
    const el = $('site-block'); if (!el) return;
    el.classList.toggle('on', !!on); el.setAttribute('aria-hidden', on ? 'false' : 'true');
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  /* j = respuesta del servidor con sitio_bloqueado (todo el sitio) y paginas_bloqueadas (por página) */
  function applyBlock(j) {
    if (!j || typeof j.sitio_bloqueado !== 'boolean') return;
    const pg = Array.isArray(j.paginas_bloqueadas) ? j.paginas_bloqueadas : [];
    sbReason = j.sitio_bloqueado ? 'sitio' : pg.indexOf(PAGE) >= 0 ? 'pagina' : '';
    setSiteBlock(!!sbReason);
  }
  function sbOpen(mode) { sbMode = mode; $('sb-q').textContent = 'Contraseña para reactivar' + (sbReason === 'pagina' ? ' esta página' : ' el sitio'); $('sb-err').textContent = ''; $('sb-key').value = ''; $('sb-pass').classList.add('on'); setTimeout(() => $('sb-key').focus(), 50); }
  function sbClose() { $('sb-pass').classList.remove('on'); sbMode = null; $('sb-key').value = ''; }
  async function sbSubmit(e) {
    e.preventDefault(); if (sbBusy || !sbMode) return;
    const clave = $('sb-key').value; if (!clave) return;
    sbBusy = true; $('sb-err').textContent = 'Enviando…';
    try {
      const body = sbReason === 'pagina' ? { action: 'bloqueo_set', alcance: 'pagina', pagina: PAGE, bloquear: false, clave } : { action: 'start_site', clave };
      const j = await api('POST', null, body);
      if (j && j.ok === true) { applyBlock(j); sbClose(); toast('Reactivado'); } else $('sb-err').textContent = ERR[j && j.error] || 'No se pudo completar.';
    } catch (err) { $('sb-err').textContent = 'Sin conexión. No se cambió nada.'; }
    sbBusy = false; $('sb-key').value = '';
  }
  async function siteCheck() {
    clearTimeout(siteT);
    if (!document.hidden) { try { applyBlock(await api('GET', { action: 'estado' })); } catch (e) {} }
    siteT = setTimeout(siteCheck, 15000 + Math.random() * 3000);
  }
  function initSiteBlock() {
    $('sb-form').addEventListener('submit', sbSubmit); $('sb-no').addEventListener('click', sbClose);
    $('sb-icon').addEventListener('dblclick', () => sbOpen('start'));
    let tap = 0; $('sb-icon').addEventListener('touchend', (e) => { const n = Date.now(); if (n - tap < 450) { e.preventDefault(); sbOpen('start'); } tap = n; });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) siteCheck(); }); window.addEventListener('online', siteCheck);
    siteCheck();
  }

  /* ---------------- v16.1 · Dispositivos vinculados (sin contraseña a cada rato) ---------------- */
  const isDev = (k) => String(k || '').indexOf('dev:') === 0;
  const devLocal = () => { try { const v = JSON.parse(localStorage.getItem('hb_dev') || 'null'); return v && v.token ? v : null; } catch (e) { return null; } };
  const devGuardar = (v) => { try { v ? localStorage.setItem('hb_dev', JSON.stringify(v)) : localStorage.removeItem('hb_dev'); } catch (e) {} };
  const nombreDisp = () => (navigator.userAgent.match(/(Android|iPhone|iPad|Windows|Mac OS X|Linux)/) || ['Dispositivo'])[0].replace('Mac OS X', 'Mac');
  function adminOff() { admin = false; adminKey = ''; ssSet('hb_admin', ''); ssSet('hb_key', ''); ssSet('hb_rol', ''); ssSet('hb_nodev', '1'); document.body.classList.remove('hb-admin'); }
  /** Aplica el rol de este dispositivo: el tuyo entra como administrador sin contraseña; el de ella, solo si le diste permisos. */
  function devAplicar() {
    const dv = devLocal(); if (!dv || ss('hb_nodev') === '1') return;
    const on = () => { admin = true; adminKey = 'dev:' + dv.token; ssSet('hb_admin', '1'); ssSet('hb_rol', dv.rol); ssSet('hb_key', adminKey); document.body.classList.add('hb-admin'); };
    if (dv.rol === 'yo') { if (!admin || !adminKey || adminKey === LIBRE) on(); return; }
    ssSet('hb_rol', 'ella');
    const perm = (D && D.ella_permisos) || [];
    if (perm.length && (!admin || adminKey === LIBRE || !adminKey)) on();
    else if (!perm.length && admin && isDev(adminKey)) adminOff();
  }
  async function devCanjear(codigo) {
    const j = await api('POST', null, { action: 'disp_canjear', codigo }, { busy: 'Vinculando…' }).catch(() => null);
    if (!j || j.ok !== true) return { ok: false, error: (j && j.error) || 'red' };
    devGuardar({ token: j.token, rol: j.rol }); ssSet('hb_nodev', ''); devAplicar(); return { ok: true, rol: j.rol };
  }
  const ERR_VINC = { codigo: 'Ese código no sirve o ya venció. Pide uno nuevo.', limite: 'Demasiados intentos. Espera un rato.', limite_disp: 'Ya hay 12 dispositivos vinculados. Quita alguno en Ajustes.', red: 'Sin conexión. Intenta otra vez.' };
  async function devVincularUrl() {
    const c = new URLSearchParams(location.search).get('vincular'); if (!c) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    const r = await devCanjear(c);
    if (r.ok) { window.FX && FX.ok(); toast(r.rol === 'ella' ? '💖 Este celular quedó vinculado como el de ella' : '🙋 Este dispositivo quedó vinculado como tuyo'); await load().catch(() => {}); devAplicar(); buildNav(); rerender(); }
    else toast(ERR_VINC[r.error] || 'No se pudo vincular.');
  }

  /* ---------------- ADMIN y SOPORTE ---------------- */
  function onAdminMenu() { toggleNav(false); if (admin) adminPanel(); else adminLogin(); }
  function adminLogin() {
    if (D && D.admin_libre) {
      api('POST', null, { action: 'admin_entrar', clave: LIBRE }).then((j) => {
        if (j && j.ok === true) { admin = true; adminKey = LIBRE; ssSet('hb_admin', '1'); ssSet('hb_rol', j.rol || 'yo'); ssSet('hb_key', LIBRE); document.body.classList.add('hb-admin'); window.FX && FX.ok(); toast('Modo administrador activado (acceso libre)'); if (cur === 'pend' || cur === 'admin') render(); else adminPanel(); }
        else toast('No se pudo entrar. Intenta otra vez.');
      }).catch(() => toast('Sin conexión. Intenta otra vez.'));
      return;
    }
    modal('<h3>Administrador</h3><input class="hb-in" id="ad-k" type="password" inputmode="numeric" autocomplete="off" aria-label="Contraseña" placeholder="Contraseña"><div class="err" id="ad-e"></div><div class="row"><button class="hb-btn ghost" id="ad-c" type="button">Cancelar</button><button class="hb-btn" id="ad-o" type="button">Entrar</button></div>');
    const k = $('ad-k'); k.focus(); let busy = false;
    const go = async () => {
      if (busy || !k.value) return; busy = true; $('ad-e').style.color = ''; $('ad-e').textContent = 'Verificando…';
      try {
        const j = await api('POST', null, { action: 'admin_entrar', clave: k.value });
        if (j && j.ok === true) { admin = true; adminKey = k.value; ssSet('hb_nodev', ''); ssSet('hb_admin', '1'); ssSet('hb_rol', j.rol || 'yo'); ssSet('hb_key', adminKey); document.body.classList.add('hb-admin'); closeModal(); window.FX && FX.ok(); toast('Modo administrador activado'); if (cur === 'pend' || cur === 'admin') render(); else adminPanel(); return; }
        $('ad-e').textContent = ERR[j && j.error] || 'No se pudo entrar.';
      } catch (e) { $('ad-e').textContent = 'Sin conexión. Intenta otra vez.'; }
      busy = false; k.value = '';
    };
    $('ad-o').onclick = go; k.onkeydown = (e) => { if (e.key === 'Enter') go(); }; $('ad-c').onclick = closeModal;
  }
  /* Un solo panel de administración: lo que antes era la ventana «🛠 Administrador» ahora abre el panel completo. */
  function adminPanel() { if (cur === 'admin') vAdmin(); else location.href = 'admin.html'; }
  function irTab(t) { adTab = t; ssSet('hb_adtab', t); if (cur === 'admin') vAdmin(); else location.href = 'admin.html'; }
  const estadoPanel = () => irTab('estado');
  async function accesoElla() {
    const r = await adminPost('ella_admin_leer', {}); if (!r.ok) { if (r.error !== 'cancel') toast(errTxt(r)); return; }
    modal('<h3>👩 Acceso de ella</h3><p class="hb-small">Si lo activas, ella puede entrar al modo administrador con su propia contraseña y usar las mismas funciones que tú (menos cambiar este acceso).</p>' +
      '<div class="cks"><label><input type="checkbox" id="ea-a"' + (r.activo ? ' checked' : '') + '>Ella puede ser administradora</label></div>' +
      '<label>Contraseña de ella<input class="hb-in" id="ea-k" type="text" autocomplete="off" maxlength="40" placeholder="' + (r.tiene_clave ? 'Déjalo vacío para no cambiarla' : 'Mínimo 4 caracteres') + '"></label>' +
      '<div class="err" id="ea-e"></div><div class="row"><button class="hb-btn ghost" id="ea-x" type="button">Cancelar</button><button class="hb-btn" id="ea-g" type="button">Guardar</button></div>');
    $('ea-x').onclick = closeModal;
    $('ea-g').onclick = async () => {
      const k = $('ea-k').value.trim(), act = $('ea-a').checked;
      if (act && !r.tiene_clave && k.length < 4) { $('ea-e').textContent = 'Pon una contraseña de al menos 4 caracteres.'; return; }
      if (k && k.length < 4) { $('ea-e').textContent = 'La contraseña debe tener al menos 4 caracteres.'; return; }
      const data = { activo: act }; if (k) data.clave_ella = k;
      const j = await adminPost('ella_admin_set', data);
      if (j.ok) { closeModal(); toast(act ? 'Ella ya puede ser administradora' : 'Acceso de ella desactivado'); } else if (j.error !== 'cancel') $('ea-e').textContent = j.error === 'datos' ? 'Contraseña no válida (no puede ser igual a la tuya).' : errTxt(j);
    };
  }
  async function soporte() {
    modal('<h3>SOPORTE</h3><p class="hb-small">Cargando…</p>');
    let st; try { st = await api('GET', { action: 'estado' }); } catch (e) { st = null; }
    if (!st || st.ok !== true) { modal('<h3>SOPORTE</h3><p>No se pudo leer el estado. Revisa tu conexión.</p><button class="hb-btn ghost" id="so-x" type="button">Cerrar</button>'); $('so-x').onclick = closeModal; return; }
    const draw = () => {
      const pg = Array.isArray(st.paginas_bloqueadas) ? st.paginas_bloqueadas : [];
      const row = (label, off, attr) => '<div class="hb-item" style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;cursor:default"><span>' + (off ? '🔴' : '🟢') + ' ' + esc(label) + '<small>' + (off ? 'Bloqueada (⚠️)' : 'Activa') + '</small></span><button class="hb-btn ' + (off ? '' : 'danger') + '" ' + attr + ' type="button" style="margin:0">' + (off ? 'Activar' : 'Bloquear') + '</button></div>';
      modal('<h3>SOPORTE</h3><p class="hb-small">Bloquea una sección o todo el sitio: se muestra la pantalla ⚠️ de mantenimiento. Se reactiva con doble clic en el ⚠️ y la contraseña.</p><div class="hb-list">' + row('Página completa (todo el sitio)', !!st.sitio_bloqueado, 'data-sitio="1"') + PAGES.filter((p) => !p[4]).map((p) => row(p[2] + ' ' + p[3], pg.indexOf(p[0]) >= 0, 'data-p="' + p[0] + '"')).join('') + '</div><div class="err" id="so-e"></div><button class="hb-btn ghost" id="so-x" type="button">Cerrar</button>');
      $('so-x').onclick = closeModal;
      $('hb-modal').querySelectorAll('button[data-sitio], button[data-p]').forEach((b) => b.addEventListener('click', async () => {
        const esSitio = !!b.dataset.sitio, id = b.dataset.p, off = esSitio ? !!st.sitio_bloqueado : pg.indexOf(id) >= 0;
        if (!off && !confirm(esSitio ? '¿Bloquear TODO el sitio ahora?' : '¿Bloquear esta sección ahora?')) return;
        const r = await adminPost('bloqueo_set', esSitio ? { alcance: 'sitio', bloquear: !off } : { alcance: 'pagina', pagina: id, bloquear: !off });
        if (r.ok) { st = Object.assign({}, st, r); applyBlock(r); draw(); toast(off ? 'Activada ✓' : 'Bloqueo enviado a la nube'); }
        else { draw(); if (r.error !== 'cancel') { const e = $('so-e'); if (e) e.textContent = errTxt(r); } }
      }));
    };
    draw();
  }

  /* ================= v14 · interruptores, apariencia y secciones nuevas ================= */
  const FN_D = { estado: 1, validar: 1, correo_carta: 0, hace_anio: 1, por_visitar: 1, metas: 1, capsulas: 1, musica: 1, retro: 1, album: 1, aniv_mes: 1, temas: 1, barra: 1, feedback: 1, lecturas: 1, adviento: 1, respuestas: 1, resumen: 1, intro_calendario: 1, intro_final: 1, regalo_calendario: 1, contador: 1, tarjeta_fechas: 1, tarjeta_sorpresa: 1 };
  function FN() {
    const f = Object.assign({}, FN_D), s = D && D.fn;
    if (s && typeof s === 'object') Object.keys(s).forEach((k) => { f[k] = s[k] === true || s[k] === 'TRUE' || s[k] === 1 || s[k] === 'true'; });
    return f;
  }
  const advY = (t) => String(t || todayStr()).slice(0, 4);
  const advVisible = (t) => { t = t || todayStr(); return t >= advY(t) + '-12-01' && t <= advY(t) + '-12-31'; };
  const featOn = (p) => (!p[5] || FN()[p[5]]) && (p[0] !== 'adviento' || advVisible()) && (p[0] !== 'resumen' || admin || todayStr().slice(5) === '12-31' || P_ANIO());
  const P_ANIO = () => { const t = todayStr(); return t > '2026-12-31'; };
  const emptyHtml = (ico, t, s) => '<div class="hb-empty"><div class="ei" aria-hidden="true">' + ico + '</div><b>' + esc(t) + '</b><p>' + esc(s || '') + '</p></div>';
  const skelHtml = () => '<div class="hb-skel"></div><div class="hb-skel s2"></div><div class="hb-skel s3"></div>';

  /* ---- Apariencia (se guarda solo en este dispositivo) ---- */
  const PREF0 = { tema: '', intro: 'auto', fuente: 100, anim: true, vib: true, sonido: true, alto: false, ambiente: false, noche: true, dis: 'auto' };
  function prefs() { try { return Object.assign({}, PREF0, JSON.parse(localStorage.getItem('hub_pref') || '{}')); } catch (e) { return Object.assign({}, PREF0); } }
  function setPref(k, v) { const p = prefs(); p[k] = v; try { localStorage.setItem('hub_pref', JSON.stringify(p)); } catch (e) {} applyLook(); }
  function temaAuto() {
    const md = todayStr().slice(5);
    if (md >= '12-11' && md <= '12-13') return 'doce';
    if (md >= '12-01' || md <= '01-06') return 'navidad';
    if (md >= '02-07' && md <= '02-15') return 'sanvalentin';
    return 'clasico';
  }
  const TEMAS = [['auto', 'Automático (según la fecha)'], ['clasico', 'Clásico'], ['navidad', 'Navidad 🎄'], ['sanvalentin', 'San Valentín 💘'], ['doce', 'Doce de diciembre 🎁'], ['rosa', 'Rosa 🌸'], ['lavanda', 'Lavanda 💜'], ['medianoche', 'Medianoche 🌙'], ['atardecer', 'Atardecer 🌅'], ['esmeralda', 'Esmeralda 🍀'], ['oceano', 'Océano 🌊']];
  const TEMA_FX = { navidad: '❄', sanvalentin: '♥', rosa: '✿', lavanda: '✦', medianoche: '★', atardecer: '✧', esmeralda: '❀', oceano: '○' };
  const INTROS = [['auto', 'Cambia cada día'], ['calendario', 'Calendario en perspectiva'], ['sobre', 'Sobre que se abre'], ['cortina', 'Cortina de teatro'], ['constelacion', 'Constelación de corazón'], ['faro', 'Faro de luz'], ['lluvia', 'Lluvia de cartas'], ['cajamusica', 'Caja de música'], ['globo', 'Globo de nieve'], ['polaroid', 'Polaroid'], ['latido', 'Latido']];
  function temaActual() { const p = prefs(); let t = FN().temas ? (p.tema || (D && D.tema) || 'auto') : 'clasico'; if (t === 'auto') t = temaAuto(); return t; }
  function esNoche() { let h = 12; if (SIM) { h = nowSV().getUTCHours(); return h >= 21 || h < 5; } try { h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/El_Salvador' }).format(new Date())); } catch (e) { h = new Date().getHours(); } return h >= 21 || h < 5; }
  /* v17 · 40 diseños: rota cada semana (lunes a domingo). Preferencia 'dis': auto · 0 (original) · 1 a 40 */
  const DIS = [["Vino y oro", "r", "2", "1", "c", "serif", "stars", "glow"], ["Rosa algodón", "p", "2", "1", "c", "round", "hearts", "float"], ["Bosque", "s", "4", "2", "l", "serif", "fireflies", "none"], ["Océano", "r", "s", "1", "b", "sans", "bubbles", "float"], ["Atardecer", "g", "l", "1", "l", "script", "drift", "glow"], ["Lavanda", "p", "4", "m", "m", "round", "petals", "pop"], ["Neón medianoche", "n", "2", "2", "c", "mono", "grid", "glow"], ["Café", "f", "l", "1", "m", "serif", "pulse", "none"], ["Menta", "r", "4", "2", "b", "sans", "bubbles", "pop"], ["Cereza", "s", "2", "1", "l", "serif", "petals", "none"], ["Cielo", "g", "s", "m", "c", "round", "snow", "float"], ["Miel", "f", "2", "2", "b", "script", "sparkles", "pop"], ["Uva", "g", "l", "1", "c", "serif", "aurora", "glow"], ["Grafito rosa", "f", "4", "2", "m", "sans", "none", "tilt"], ["Aurora", "g", "2", "m", "b", "round", "aurora", "float"], ["Coral", "b", "r", "1", "p", "hand", "waves", "float"], ["Turquesa", "x", "3", "2", "c", "sans", "waves", "glow"], ["Rubí", "k", "2", "1", "p", "slab", "sparkles", "pop"], ["Lila noche", "g", "r", "m", "c", "italic", "stars", "float"], ["Oro negro", "x", "l", "1", "p", "serif", "sparkles", "glow"], ["Sakura", "b", "r", "m", "m", "script", "petals", "float"], ["Jade", "u", "4", "2", "l", "cond", "fireflies", "none"], ["Zafiro", "n", "s", "1", "b", "sans", "rays", "glow"], ["Mandarina", "k", "3", "2", "p", "slab", "sparkles", "pop"], ["Frambuesa", "p", "r", "1", "c", "round", "hearts", "float"], ["Hielo", "g", "4", "m", "m", "cond", "snow", "tilt"], ["Otoño", "f", "l", "2", "l", "serif", "petals", "float"], ["Lavanda gris", "u", "2", "1", "m", "italic", "pulse", "none"], ["Limón", "k", "3", "2", "b", "hand", "bubbles", "pop"], ["Chocolate", "f", "l", "1", "c", "serif", "drift", "glow"], ["Magenta", "n", "r", "2", "p", "mono", "grid", "glow"], ["Océano profundo", "b", "s", "m", "b", "sans", "bubbles", "float"], ["Bosque encantado", "x", "4", "1", "l", "italic", "fireflies", "glow"], ["Atardecer rosa", "g", "2", "1", "c", "script", "drift", "float"], ["Medianoche dorada", "x", "r", "2", "p", "serif", "stars", "glow"], ["Ceniza roja", "s", "l", "1", "l", "cond", "pulse", "none"], ["Cielo nocturno", "g", "3", "m", "c", "round", "stars", "float"], ["Caramelo", "b", "2", "1", "m", "hand", "sparkles", "pop"], ["Violeta eléctrico", "n", "4", "2", "b", "mono", "rays", "glow"], ["Amanecer", "p", "r", "1", "c", "script", "drift", "float"]];
  function disSemana() { const d = (x) => { const p = x.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / 86400000; }; const idx = Math.floor((d(todayStr()) - d('2026-12-28')) / 7), n = DIS.length; return ((((idx + 1) * 7 + 34) % n) + n) % n + 1; }
  function disActual() { const v = prefs().dis; if (v === undefined || v === 'auto' || v === '') return disSemana(); return Math.max(0, Math.min(DIS.length, Number(v) || 0)); }
  function applyLook() {
    const p = prefs(), h = document.documentElement; let t = temaActual();
    if (p.noche !== false && FN().temas && disActual() <= 1 && (p.tema || (D && D.tema) || 'auto') === 'auto' && esNoche() && TEMAS.some((x) => x[0] === 'medianoche')) t = 'medianoche';
    const night = t === 'medianoche' && p.noche !== false && esNoche() && (p.tema || (D && D.tema) || 'auto') === 'auto';
    { const dv = disActual(), dd = DIS[dv - 1], fiesta = ['navidad', 'sanvalentin', 'doce'].indexOf(t) >= 0, auto = (p.tema || (D && D.tema) || 'auto') === 'auto';
      if (dv && dd) { h.dataset.dis = dv; h.dataset.dc = dd[1]; h.dataset.dq = dd[2]; h.dataset.df = dd[3]; h.dataset.dh = dd[4]; h.dataset.dt = dd[5]; h.dataset.da = dd[6]; h.dataset.dm = dd[7]; if (auto && !fiesta && !night) h.dataset.dpal = '1'; else delete h.dataset.dpal; }
      else ['dis', 'dc', 'dq', 'df', 'dh', 'dt', 'da', 'dm', 'dpal'].forEach((k) => delete h.dataset[k]); }
    window.HB_FX_OFF = !FN().feedback; h.dataset.tema = t; aplicarMes(h); h.style.fontSize = Math.max(85, Math.min(140, Number(p.fuente) || 100)) + '%';
    h.classList.toggle('no-anim', !p.anim || RM); h.classList.toggle('alto', !!p.alto);
    document.body.classList.toggle('hb-bar', !!FN().barra);
    let fx = $('hb-fx'); const quiere = p.anim && !RM && !!TEMA_FX[t];
    if (quiere && !fx) { fx = document.createElement('div'); fx.id = 'hb-fx'; fx.setAttribute('aria-hidden', 'true'); document.body.appendChild(fx); }
    if (fx) { if (!quiere) fx.remove(); else { const ch = TEMA_FX[t] || '♥'; let s = ''; for (let i = 0; i < 14; i++) s += '<i style="left:' + Math.round((i * 7.3 + 3) % 100) + '%;animation-delay:' + (-(i * 1.7) % 12).toFixed(1) + 's;animation-duration:' + (9 + (i % 5) * 2) + 's;font-size:' + (10 + (i % 4) * 4) + 'px">' + ch + '</i>'; fx.innerHTML = s; } }
  }
  const buzz = (n) => { if (prefs().vib && navigator.vibrate) { try { navigator.vibrate(n || 10); } catch (e) {} } };
  function buildTabbar() {
    let b = $('hb-tabbar'); if (!b) { b = document.createElement('nav'); b.id = 'hb-tabbar'; b.setAttribute('aria-label', 'Acceso rápido'); document.body.appendChild(b); }
    const t = [['home', 'index.html', '🏠', 'Inicio'], ['cartas', 'cartas.html', '✉️', 'Cartas'], ['fotos', 'fotos.html', '🖼️', 'Fotos'], ['lugares', 'lugares.html', '📍', 'Lugares']];
    b.innerHTML = t.map((x) => '<a href="' + x[1] + '"' + (x[0] === PAGE ? ' class="cur" aria-current="page"' : '') + '><span aria-hidden="true">' + x[2] + '</span>' + x[3] + nbHtml(x[0]) + '</a>').join('') + '<button type="button" id="hb-tb-more" aria-controls="hb-nav" aria-expanded="false" aria-label="Más secciones"><span aria-hidden="true">☰</span>Más' + (nbOtros(t.map((x) => x[0])) ? '<em class="nb dot"></em>' : '') + '</button>';
    $('hb-tb-more').onclick = () => toggleNav(true);
  }

  /* ---- Papel de carta genérico (cápsulas y mini sorpresas) ---- */
  function showPaper(c) {
    const L = $('hb-letter');
    L.innerHTML = '<div class="lpaper"><button class="hb-ib lx" id="l-x" type="button" aria-label="Cerrar">✕</button><div class="ld">' + esc(c.fecha || '') + '</div><h3 class="lt">' + esc(c.titulo || 'Para ti') + '</h3><div class="lb">' + String(c.texto || '').split(/\n{2,}/).map((p) => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') + '</div>' + (c.pie ? '<p class="hb-small" style="text-align:center">' + esc(c.pie) + '</p>' : '') + (c.admin ? '<div class="vrow"><button class="hb-btn ghost hb-adm" id="l-ed" type="button">✎ Editar</button></div>' : '') + '</div>';
    L.classList.add('on'); L.setAttribute('aria-hidden', 'false'); L.scrollTop = 0; buzz(18); window.FX && FX.capsula && FX.capsula();
    $('l-x').onclick = closeCarta; if ($('l-ed') && c.admin) $('l-ed').onclick = () => { closeCarta(); c.admin(); };
  }
  async function openAniv(n) {
    let j = null; try { j = await api('GET', { action: 'aniv_carta', n }, null, { busy: 'Abriendo tu mini sorpresa…' }); } catch (e) {}
    if (!j || j.ok !== true) { toast('No se pudo abrir ahora. Revisa tu conexión.'); return; }
    if (j.bloqueada) { toast('Esta sorpresa se abre el ' + fmtDate(j.fecha)); return; }
    showPaper({ fecha: fmtDate(j.fecha) + ' · ' + j.tiempo, titulo: j.titulo, texto: j.texto, admin: () => editAniv(j) });
  }
  function editAniv(j) {
    modal('<h3>Mini sorpresa · ' + esc(j.tiempo) + '</h3><p class="hb-small">Si lo dejas vacío y guardas, vuelve el texto automático.</p><label>Título<input class="hb-in" id="an-t" maxlength="100" value="' + esc(j.titulo) + '"></label><label>Texto<textarea class="hb-in" id="an-x" rows="10" maxlength="3000">' + esc(j.texto) + '</textarea></label><div class="err" id="an-e"></div><div class="row"><button class="hb-btn ghost" id="an-c" type="button">Cancelar</button><button class="hb-btn" id="an-g" type="button">Guardar</button></div>');
    $('an-c').onclick = closeModal;
    $('an-g').onclick = async () => { const r = await adminPost('aniv_guardar', { n: j.n, titulo: $('an-t').value.trim(), texto: $('an-x').value }); if (r.ok) { closeModal(); toast('Guardado'); } else if (r.error !== 'cancel') $('an-e').textContent = errTxt(r); };
  }
  const saveLocal = () => { try { localStorage.setItem(LS, JSON.stringify(D)); } catch (e) {} };

  /* ---- Metas y sueños ---- */
  function vMetas() {
    const w = W(), L = (D.metas || []).slice().sort((a, b) => (a.hecha === b.hecha ? a.orden - b.orden : a.hecha ? 1 : -1));
    const hechas = L.filter((m) => m.hecha).length, pct = L.length ? Math.round(hechas * 100 / L.length) : 0;
    w.innerHTML = '<div class="hb-card"><h3>🌟 Nuestros sueños y metas</h3><div class="hb-big">' + hechas + ' de ' + L.length + ' cumplidos</div><div class="hb-prog" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div></div>' +
      '<div style="margin-bottom:.7rem"><button class="hb-btn hb-adm" id="m-new" type="button">＋ Nueva meta</button></div>' +
      (L.length ? '<div class="hb-list">' + L.map((m) => '<div class="hb-meta' + (m.hecha ? ' on' : '') + '"><button class="hb-chk" type="button" data-id="' + esc(m.id) + '" aria-pressed="' + (m.hecha ? 'true' : 'false') + '" aria-label="Marcar como cumplida">' + (m.hecha ? '✓' : '') + '</button><div><b>' + esc(m.texto) + '</b>' + (m.nota ? '<small>' + esc(m.nota) + '</small>' : '') + (m.hecha && isDate(m.fecha_hecha) ? '<small>Cumplida el ' + fmtDate(m.fecha_hecha) + '</small>' : '') + '</div><button class="hb-ib hb-adm" type="button" data-ed="' + esc(m.id) + '" aria-label="Editar">✎</button></div>').join('') + '</div>' : emptyHtml('🌟', 'Aún no hay metas', 'Aquí van los sueños de los dos: viajes, lugares por conocer, cosas por vivir juntos.'));
    $('m-new').onclick = () => editMeta(null);
    w.querySelectorAll('[data-ed]').forEach((b) => { b.onclick = () => editMeta(D.metas.find((m) => m.id === b.dataset.ed)); });
    w.querySelectorAll('.hb-chk').forEach((b) => b.addEventListener('click', async () => {
      const m = D.metas.find((x) => x.id === b.dataset.id); if (!m) return;
      m.hecha = !m.hecha; m.fecha_hecha = m.hecha ? todayStr() : ''; saveLocal(); buzz(m.hecha ? [14, 40, 14] : 8); rerender(); if (m.hecha) toast('🎉 ¡Meta cumplida!');
      try { const j = await api('POST', null, { action: 'meta_toggle', id: m.id, hecha: m.hecha }); if (!j || j.ok !== true) throw new Error('x'); }
      catch (e) { m.hecha = !m.hecha; saveLocal(); rerender(); toast('No se pudo guardar. Intenta de nuevo.'); }
    }));
  }
  function editMeta(m) {
    modal('<h3>' + (m ? 'Editar meta' : 'Nueva meta') + '</h3><label>Meta o sueño<input class="hb-in" id="me-t" maxlength="160" value="' + esc(m ? m.texto : '') + '"></label><label>Nota (opcional)<textarea class="hb-in" id="me-n" rows="2" maxlength="300">' + esc(m ? m.nota : '') + '</textarea></label><div class="err" id="me-e"></div><div class="row"><button class="hb-btn ghost" id="me-c" type="button">Cancelar</button><button class="hb-btn" id="me-g" type="button">Guardar</button></div>' + (m ? '<button class="hb-btn danger" id="me-d" type="button">Borrar meta</button>' : ''));
    $('me-c').onclick = closeModal;
    $('me-g').onclick = async () => { const t = $('me-t').value.trim(); if (!t) { $('me-e').textContent = 'Escribe la meta.'; return; } closeModal(); const j = await adminPost('meta_guardar', { id: m ? m.id : '', texto: t, nota: $('me-n').value.trim() }); if (j.ok) { await load(); rerender(); toast('Meta guardada'); } else if (j.error !== 'cancel') toast(errTxt(j)); };
    if ($('me-d')) $('me-d').onclick = async () => { if (!confirm('¿Borrar esta meta?')) return; closeModal(); const j = await adminPost('meta_borrar', { id: m.id }); if (j.ok) { await load(); rerender(); } else if (j.error !== 'cancel') toast(errTxt(j)); };
  }

  /* ---- Cápsulas del tiempo ---- */
  function vCapsulas() {
    const w = W(), L = (D.capsulas || []).slice().sort((a, b) => String(a.abre).localeCompare(String(b.abre)));
    w.innerHTML = '<div class="hb-card"><h3>📮 Cápsulas del tiempo</h3><p>Escribe un mensaje para el futuro. Nadie, ni tú, podrá leerlo hasta la fecha que elijas.</p><button class="hb-btn" id="c-new" type="button">＋ Escribir una cápsula</button></div>' +
      (L.length ? '<div class="hb-list">' + L.map((c) => { const d = daysTo(c.abre); const abierta = d <= 0; return '<button type="button" class="hb-item" data-id="' + esc(c.id) + '" data-ab="' + (abierta ? '1' : '') + '">' + (abierta ? '💌 ' : '🔒 ') + esc(c.titulo) + '<small>De ' + (c.autor === 'ella' ? 'ella' : 'mí') + ' · se abre el ' + fmtDate(c.abre) + (abierta ? ' · ¡ya se puede abrir!' : ' · faltan ' + pl(d, 'día', 'días')) + '</small></button>'; }).join('') + '</div>' : emptyHtml('📮', 'Todavía no hay cápsulas', 'Escribe la primera y se abrirá en la fecha que quieras.'));
    $('c-new').onclick = newCapsula;
    w.querySelectorAll('.hb-item[data-id]').forEach((b) => b.addEventListener('click', async () => {
      if (!b.dataset.ab) { toast('Aún no es el momento 🔒'); return; }
      let j = null; try { j = await api('GET', { action: 'capsula_abrir', id: b.dataset.id }, null, { busy: 'Abriendo la cápsula…' }); } catch (e) {}
      if (!j || j.ok !== true) { toast('No se pudo abrir ahora.'); return; }
      if (j.bloqueada) { toast('Se abre el ' + fmtDate(j.abre)); return; }
      showPaper({ fecha: 'Escrita el ' + fmtDate(j.creado) + ' · abierta hoy', titulo: j.titulo, texto: j.texto, pie: 'De ' + (j.autor === 'ella' ? 'ella' : 'mí') + ' para el futuro' });
    }));
    if (admin) w.querySelectorAll('.hb-item[data-id]').forEach((b) => b.addEventListener('contextmenu', (e) => { e.preventDefault(); borrarCapsula(b.dataset.id); }));
  }
  async function borrarCapsula(id) { if (!confirm('¿Borrar esta cápsula?')) return; const j = await adminPost('capsula_borrar', { id }); if (j.ok) { await load(); rerender(); } else if (j.error !== 'cancel') toast(errTxt(j)); }
  function newCapsula() {
    const man = (() => { const d = new Date(nowSV().getTime() + 86400000); return ymd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); })();
    modal('<h3>📮 Nueva cápsula</h3><label>¿Quién escribe?<select class="hb-in" id="cp-a"><option value="yo">Yo</option><option value="ella">Ella</option></select></label><label>Título<input class="hb-in" id="cp-t" maxlength="80"></label><label>Mensaje<textarea class="hb-in" id="cp-x" rows="7" maxlength="3000" placeholder="Para quien seamos cuando se abra…"></textarea></label><label>Se abre el<input class="hb-in" id="cp-d" type="date" min="' + man + '"></label><p class="hb-small">⚠️ Una vez enviada no se puede leer ni cambiar hasta esa fecha.</p><div class="err" id="cp-e"></div><div class="row"><button class="hb-btn ghost" id="cp-c" type="button">Cancelar</button><button class="hb-btn" id="cp-g" type="button">Guardar cápsula</button></div>');
    $('cp-c').onclick = closeModal;
    $('cp-g').onclick = async () => {
      const t = $('cp-t').value.trim(), x = $('cp-x').value.trim(), d = $('cp-d').value;
      if (!t || !x) { $('cp-e').textContent = 'Escribe el título y el mensaje.'; return; }
      if (!isDate(d) || d <= todayStr()) { $('cp-e').textContent = 'Elige una fecha futura.'; return; }
      closeModal();
      try { const j = await api('POST', null, { action: 'capsula_crear', autor: $('cp-a').value, titulo: t, texto: x, abre: d }, { busy: 'Guardando tu cápsula…' }); if (j && j.ok) { await load(); rerender(); toast('📮 Cápsula guardada. Se abrirá el ' + fmtDate(d)); buzz(20); } else toast(errTxt(j)); } catch (e) { toast('No se pudo guardar. Revisa tu conexión.'); }
    };
  }

  /* ---- Música ---- */
  function cancionDelDia() {
    const L = D.canciones || []; if (!L.length) return null;
    const hoy = L.find((c) => c.fecha === todayStr()); if (hoy) return hoy;
    const sinFecha = L.filter((c) => !c.fecha); const base = sinFecha.length ? sinFecha : L;
    const t = todayStr().split('-').map(Number); return base[Math.floor(Date.UTC(t[0], t[1] - 1, t[2]) / 86400000) % base.length];
  }
  const songHtml = (c) => '<b>🎵 ' + esc(c.titulo) + '</b>' + (c.artista ? '<small>' + esc(c.artista) + '</small>' : '') + (c.nota ? '<small>' + esc(c.nota) + '</small>' : '') + (c.url ? '<a class="hb-btn" target="_blank" rel="noopener noreferrer" href="' + esc(c.url) + '">▶ Escuchar</a>' : '');
  function vMusica() {
    const w = W(), L = D.canciones || [], hoy = cancionDelDia();
    w.innerHTML = '<div style="margin-bottom:.7rem"><button class="hb-btn hb-adm" id="s-new" type="button">＋ Añadir canción</button></div>' + (hoy ? '<div class="hb-card"><h3>🎶 Canción del día</h3>' + songHtml(hoy) + '</div>' : '') +
      (L.length ? '<div class="hb-card"><h3>Nuestra playlist</h3><div class="hb-list">' + L.map((c) => '<div class="hb-item">' + songHtml(c) + '<button class="hb-btn ghost hb-adm" type="button" data-ed="' + esc(c.id) + '">✎ Editar</button></div>').join('') + '</div></div>' : emptyHtml('🎵', 'Aún no hay canciones', 'Aquí vivirá la playlist de los dos.'));
    $('s-new').onclick = () => editCancion(null);
    w.querySelectorAll('[data-ed]').forEach((b) => { b.onclick = () => editCancion(L.find((c) => c.id === b.dataset.ed)); });
  }
  function editCancion(c) {
    modal('<h3>' + (c ? 'Editar canción' : 'Nueva canción') + '</h3><label>Título<input class="hb-in" id="so-t" maxlength="100" value="' + esc(c ? c.titulo : '') + '"></label><label>Artista<input class="hb-in" id="so-a" maxlength="100" value="' + esc(c ? c.artista : '') + '"></label><label>Enlace (https, opcional)<input class="hb-in" id="so-u" maxlength="300" value="' + esc(c ? c.url : '') + '" placeholder="https://..."></label><label>Dedicada al día (opcional)<input class="hb-in" id="so-f" type="date" value="' + esc(c && isDate(c.fecha) ? c.fecha : '') + '"></label><label>Nota<input class="hb-in" id="so-n" maxlength="200" value="' + esc(c ? c.nota : '') + '"></label><div class="err" id="so-e"></div><div class="row"><button class="hb-btn ghost" id="so-c" type="button">Cancelar</button><button class="hb-btn" id="so-g" type="button">Guardar</button></div>' + (c ? '<button class="hb-btn danger" id="so-d" type="button">Borrar canción</button>' : ''));
    $('so-c').onclick = closeModal;
    $('so-g').onclick = async () => { const t = $('so-t').value.trim(), u = $('so-u').value.trim(); if (!t) { $('so-e').textContent = 'Escribe el título.'; return; } if (u && !/^https:\/\/\S+$/.test(u)) { $('so-e').textContent = 'El enlace debe empezar con https://'; return; } closeModal(); const j = await adminPost('cancion_guardar', { id: c ? c.id : '', titulo: t, artista: $('so-a').value.trim(), url: u, fecha: $('so-f').value, nota: $('so-n').value.trim() }); if (j.ok) { await load(); rerender(); toast('Canción guardada'); } else if (j.error !== 'cancel') toast(errTxt(j)); };
    if ($('so-d')) $('so-d').onclick = async () => { if (!confirm('¿Borrar esta canción?')) return; closeModal(); const j = await adminPost('cancion_borrar', { id: c.id }); if (j.ok) { await load(); rerender(); } else if (j.error !== 'cancel') toast(errTxt(j)); };
  }

  /* ---- Retrospectiva anual ---- */
  function vRetro() {
    const w = W(), hoyY = Number(todayStr().slice(0, 4)), md = todayStr().slice(5), ys = new Set([hoyY]);
    photos().forEach((p) => { if (isDate(p.fecha)) ys.add(Number(p.fecha.slice(0, 4))); });
    D.lugares.forEach((l) => placeDates(l).forEach((f) => ys.add(Number(f.slice(0, 4)))));
    (D.metas || []).forEach((m) => { if (isDate(m.fecha_hecha)) ys.add(Number(m.fecha_hecha.slice(0, 4))); });
    const years = Array.from(ys).filter((y) => y >= 2000).sort((a, b) => b - a);
    let Y = Number(P.get('anio')) || retroY || hoyY; if (!years.includes(Y)) Y = hoyY; retroY = Y;
    const tabs = '<div class="hb-tabs" role="tablist">' + years.map((y) => '<button class="hb-tab' + (y === Y ? ' on' : '') + '" data-y="' + y + '" role="tab" type="button">' + y + '</button>').join('') + '</div>';
    if (Y === hoyY && md < '12-01' && !admin) { w.innerHTML = tabs + '<div class="hb-card"><h3>✨ Nuestro ' + Y + '</h3><p>Tu retrospectiva se abre el <b>1 de diciembre</b>. Mientras tanto, sigan sumando recuerdos 💛</p></div>'; bindY(); return; }
    const inY = (k) => isDate(k) && Number(k.slice(0, 4)) === Y;
    const fotosY = photos().filter((p) => inY(p.fecha)), lugs = D.lugares.filter((l) => placeDates(l).some(inY));
    const metasY = (D.metas || []).filter((m) => m.hecha && inY(m.fecha_hecha));
    let leidas = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('carta_vista_' + Y) === 0) leidas++; } } catch (e) {}
    const porMes = {}; fotosY.forEach((p) => { const m = p.fecha.slice(5, 7); porMes[m] = (porMes[m] || 0) + 1; });
    const topM = Object.keys(porMes).sort((a, b) => porMes[b] - porMes[a])[0];
    const porLug = {}; fotosY.forEach((p) => { if (p.lugar_id) porLug[p.lugar_id] = (porLug[p.lugar_id] || 0) + 1; });
    const topL = Object.keys(porLug).sort((a, b) => porLug[b] - porLug[a])[0], topLug = topL && D.lugares.find((l) => l.id === topL);
    const dias = (() => { const sp = startParts(); if (!sp) return 0; const fin = Y === hoyY ? todayStr() : Y + '-12-31', ini = Y + '-01-01'; const a = Math.max(Date.UTC(sp[0], sp[1] - 1, sp[2]), Date.UTC(Y, 0, 1)), b = Date.UTC(...fin.split('-').map((x, i) => (i === 1 ? Number(x) - 1 : Number(x)))); return b >= a ? Math.round((b - a) / 86400000) + 1 : 0; })();
    const tile = (n, t) => '<div class="hb-tile"><div class="hb-big">' + n + '</div><span>' + t + '</span></div>';
    w.innerHTML = tabs + '<div class="hb-card"><h3>✨ Nuestro ' + Y + '</h3><p>Lo que vivimos este año, en un vistazo.</p></div><div class="hb-tiles">' + tile(dias, 'días juntos') + tile(fotosY.length, 'fotos') + tile(lugs.length, 'lugares visitados') + tile(metasY.length, 'metas cumplidas') + tile(leidas, 'cartas abiertas') + '</div>' +
      (topM ? '<div class="hb-card"><h3>📸 Mes con más fotos</h3><div class="hb-big">' + MES[Number(topM) - 1] + '</div><p>' + pl(porMes[topM], 'foto', 'fotos') + '</p></div>' : '') + (topLug ? '<div class="hb-card"><h3>📍 Lugar favorito del año</h3><div class="hb-big">' + esc(topLug.nombre) + '</div><p>' + pl(porLug[topL], 'foto', 'fotos') + ' ahí</p></div>' : '') +
      (lugs.length ? '<div class="hb-card"><h3>Lugares de ' + Y + '</h3><p>' + lugs.map((l) => '<span class="hb-chip">' + esc(l.nombre) + '</span>').join('') + '</p></div>' : '') + (metasY.length ? '<div class="hb-card"><h3>🌟 Metas cumplidas</h3>' + metasY.map((m) => '<p>✓ ' + esc(m.texto) + '</p>').join('') + '</div>' : '') + (!fotosY.length && !lugs.length && !metasY.length ? emptyHtml('✨', 'Año por escribir', 'Cuando haya fotos, lugares o metas de ' + Y + ', aparecerán aquí.') : '');
    bindY();
    function bindY() { w.querySelectorAll('.hb-tab[data-y]').forEach((b) => b.addEventListener('click', () => { retroY = Number(b.dataset.y); vRetro(); })); }
  }
  let retroY = 0;

  /* ---- Álbum con historia ---- */
  function histHtml(list) {
    const por = {}; list.forEach((p) => { if (isDate(p.fecha)) (por[p.fecha.slice(0, 7)] = por[p.fecha.slice(0, 7)] || []).push(p); });
    const meses = Object.keys(por).sort();
    if (!meses.length) return emptyHtml('📖', 'Sin historia todavía', 'Las fotos con fecha se ordenan aquí mes a mes, con los lugares y fechas de cada etapa.');
    return meses.map((m, i) => {
      const [y, mm] = m.split('-').map(Number), lugs = D.lugares.filter((l) => placeDates(l).some((f) => f.slice(0, 7) === m)), fs = D.fechas.filter((f) => isDate(f.fecha) && f.fecha.slice(0, 7) === m);
      return '<section class="hb-hist"><h3>' + MES[mm - 1] + ' ' + y + '</h3>' + (lugs.length || fs.length ? '<p>' + lugs.map((l) => '<span class="hb-chip">📍 ' + esc(l.nombre) + '</span>').join('') + fs.map((f) => '<span class="hb-chip">💌 ' + esc(f.titulo) + '</span>').join('') + '</p>' : '') + '<div id="hist-' + i + '"></div></section>';
    }).join('') + '<!--h-->';
  }
  function histBind(host, list) {
    const por = {}; list.forEach((p) => { if (isDate(p.fecha)) (por[p.fecha.slice(0, 7)] = por[p.fecha.slice(0, 7)] || []).push(p); });
    Object.keys(por).sort().forEach((m, i) => { const h = host.querySelector('#hist-' + i); if (h) { h.innerHTML = gridHtml(por[m]); bindGrid(h, por[m]); } });
  }

  /* ---- Paneles de administración: Funciones y Estado del sistema ---- */
  const FN_TXT = { estado: ['🩺 Estado del sistema', 'Panel para revisar que todo funcione.'], validar: ['🛡 Datos a prueba de idioma', 'Revisa y repara fechas y coordenadas.'], correo_carta: ['💌 Carta por correo', 'Envía el texto de la carta a las 8:00 a. m.'], hace_anio: ['🌅 Hace un año hoy', 'Recuerdo del día en Inicio.'], por_visitar: ['⭐ Lugares por visitar', 'Lista de lugares pendientes.'], metas: ['🌟 Sueños y metas', 'Lista de metas que se marcan.'], capsulas: ['📮 Cápsulas del tiempo', 'Mensajes que se abren en el futuro.'], musica: ['🎵 Música', 'Canción del día y playlist.'], retro: ['✨ Retrospectiva anual', 'Resumen del año desde el 1 de diciembre.'], album: ['📖 Álbum con historia', 'Fotos ordenadas mes a mes.'], aniv_mes: ['🎂 Aniversarios mensuales', 'Mini sorpresa cada mes.'], temas: ['🎨 Temas de temporada', 'Navidad, San Valentín y 12/12.'], barra: ['📱 Barra inferior (móvil)', 'Botones rápidos abajo.'], feedback: ['🔔 Sonido, vibración y toques', 'Efectos al tocar, abrir cartas y marcar favoritos.'], intro_calendario: ['🗓 Calendario con “clip, clip”', 'Animación de entrada que va tachando las fechas.'], intro_final: ['💖 “Te amo” del día', 'Final de la animación: 40 textos y 20 escenas.'], regalo_calendario: ['🎁 Calendario animado en regalo.html', 'Tachado de fechas al abrir la página del regalo.'], contador: ['⏱ Contador de días juntos', 'Tarjeta en Inicio.'], tarjeta_fechas: ['📅 Tarjeta de fechas en Inicio', 'Próximas fechas importantes.'], tarjeta_sorpresa: ['🎁 Tarjeta de la sorpresa 12/12', 'Estado de la sorpresa en Inicio.'], respuestas: ['💬 Respuestas de ella', 'Botón “Responderte” en cartas y adviento.'], resumen: ['✨ Nuestro año (31/12)', 'Resumen anual para ella.'], adviento: ['🎄 Calendario de adviento', 'Ventanas del 1 al 24 de diciembre.'], lecturas: ['👁 Saber si abre las cartas', 'Registra cuándo ella abre cada carta diaria.'] };
  /* Preferencias de ESTE dispositivo: las usan la ventana «Apariencia» del menú y Ajustes → Este dispositivo. */
  function prefsHtml() {
    const p = prefs(), f = FN(), sw = (k, t, on, sub) => '<button type="button" class="hb-item sw' + (on ? ' on' : '') + '" data-p="' + k + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '">' + t + '<small>' + (sub || (on ? 'SÍ' : 'NO')) + '</small></button>';
    return '<label>Diseño de la web<select class="hb-in" data-pd><option value="auto"' + (!p.dis || p.dis === 'auto' ? ' selected' : '') + '>Cambia cada semana (ahora: ' + DIS[disSemana() - 1][0] + ')</option><option value="0"' + (String(p.dis) === '0' ? ' selected' : '') + '>Original (sin cambios)</option>' + DIS.map((x, i) => '<option value="' + (i + 1) + '"' + (String(p.dis) === String(i + 1) ? ' selected' : '') + '>' + (i + 1) + ' · ' + x[0] + '</option>').join('') + '</select></label>' +
      (f.temas ? '<label>Tema<select class="hb-in" data-pt><option value="">Como lo puso el administrador</option>' + TEMAS.map((t) => '<option value="' + t[0] + '"' + (p.tema === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></label>' : '') +
      '<label>Animación de entrada<select class="hb-in" data-pi>' + INTROS.map((t) => '<option value="' + t[0] + '"' + ((p.intro || 'auto') === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></label><button class="hb-btn ghost" data-pv type="button">▶ Ver la animación ahora</button>' +
      '<label>Tamaño de letra: <b data-pfv>' + p.fuente + '%</b><input data-pf type="range" min="90" max="140" step="5" value="' + p.fuente + '"></label>' +
      sw('anim', 'Animaciones', p.anim) + sw('sonido', 'Sonidos suaves', p.sonido !== false) + sw('vib', 'Vibración suave al tocar', p.vib, navigator.vibrate ? '' : 'no disponible en este teléfono') + sw('noche', 'Modo noche automático (de 9 pm a 5 am)', p.noche !== false) + sw('ambiente', 'Música ambiente suave (cartas y fotos)', p.ambiente) + sw('alto', 'Lectura con más contraste', p.alto);
  }
  function prefsBind(root, redo) {
    const t = root.querySelector('[data-pt]'), f = root.querySelector('[data-pf]');
    if (t) t.onchange = () => setPref('tema', t.value);
    const pd = root.querySelector('[data-pd]'); if (pd) pd.onchange = () => { setPref('dis', pd.value); redo(); };
    const pi = root.querySelector('[data-pi]'), pv = root.querySelector('[data-pv]');
    if (pi) pi.onchange = () => setPref('intro', pi.value);
    if (pv) pv.onclick = () => { location.href = 'index.html?intro=1'; };
    f.oninput = () => { root.querySelector('[data-pfv]').textContent = f.value + '%'; setPref('fuente', Number(f.value)); };
    root.querySelectorAll('.sw[data-p]').forEach((b) => b.addEventListener('click', () => { setPref(b.dataset.p, (b.dataset.p === 'sonido' || b.dataset.p === 'noche') ? prefs()[b.dataset.p] === false : !prefs()[b.dataset.p]); redo(); }));
  }
  function aparienciaPanel() {
    modal('<h3>🎨 Apariencia</h3><p class="hb-small">Se guarda solo en este dispositivo.</p>' + prefsHtml() + '<button class="hb-btn ghost" id="ap-nt" type="button">🔔 Avisos en este celular</button><button class="hb-btn ghost" id="ap-in" type="button">📲 Instalar la app</button><button class="hb-btn" id="ap-ok" type="button">Listo</button>');
    $('ap-ok').onclick = closeModal; $('ap-nt').onclick = () => { closeModal(); avisosPanel(); }; $('ap-in').onclick = () => { closeModal(); instalarApp(); };
    prefsBind($('hb-modal'), aparienciaPanel);
  }

  /* ================= v15 · PANEL ADMIN centralizado (admin.html) ================= */
  let adTab = ss('hb_adtab') || 'resumen', adData = null;
  const AD_TABS = [['resumen', '🏠', 'Resumen'], ['cartas', '💌', 'Cartas'], ['avisos', '🔔', 'Avisos'], ['sitio', '🔒', 'Sitio'], ['personas', '👥', 'Personas'], ['ajustes', '⚙️', 'Ajustes'], ['estado', '🩺', 'Estado'], ['sim', '🧪', 'Simulación']];
  const swH = (id, on, t, sub) => '<button type="button" class="hb-item sw' + (on ? ' on' : '') + '" id="' + id + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '">' + t + '<small>' + (sub || (on ? 'SÍ' : 'NO')) + '</small></button>';
  const quienEs = () => { const dv = devLocal(); if (dv) return dv.rol === 'ella' ? 'ella' : 'yo'; return ss('hb_rol') === 'ella' ? 'ella' : 'yo'; };
  async function adminDatos(force) {
    if (adData && !force) return adData;
    const est = await api('GET', { action: 'estado' }).catch(() => null);
    const lec = await adminPost('lecturas_listar', {});
    const rsp = await adminPost('respuestas_listar', {});
    adData = { est: est && est.ok === true ? est : null, lec: lec && lec.ok === true ? lec : null, resp: rsp && rsp.ok === true ? rsp : null };
    return adData;
  }
  function vAdmin() {
    const w = W();
    if (!admin) {
      w.innerHTML = '<div class="hb-card ad-login"><h3>🛠 Panel de administración</h3><p>' + (D.admin_libre ? 'El acceso está <b>libre</b>: puedes entrar sin contraseña.' : 'Aquí está todo en un solo lugar: cartas, sitio, personas y ajustes.') + '</p><button class="hb-btn" id="ad-in" type="button">' + (D.admin_libre ? '🔓 Entrar' : '🔐 Entrar con contraseña') + '</button></div>';
      $('ad-in').onclick = adminLogin; return;
    }
    w.innerHTML = '<div class="ad-top"><div><b>🛠 Panel de administración</b><small>Sesión: ' + (quienEs() === 'ella' ? 'ella' : 'tú') + (D.admin_libre ? ' · acceso libre 🔓' : '') + '</small></div><button class="hb-btn ghost" id="ad-out" type="button">Salir</button></div>' +
      '<div class="hb-tabs ad-tabs" role="tablist">' + AD_TABS.map((t) => '<button type="button" role="tab" class="hb-tab ad-tab' + (adTab === t[0] ? ' on' : '') + '" data-t="' + t[0] + '"><span aria-hidden="true">' + t[1] + '</span> ' + t[2] + '</button>').join('') + '</div><div id="ad-body"></div>';
    $('ad-out').onclick = () => { admin = false; adminKey = ''; ssSet('hb_admin', ''); ssSet('hb_key', ''); ssSet('hb_rol', ''); ssSet('hb_nodev', '1'); document.body.classList.remove('hb-admin'); toast('Modo administrador apagado'); render(); };
    w.querySelectorAll('.ad-tab').forEach((b) => b.addEventListener('click', () => { adTab = b.dataset.t; ssSet('hb_adtab', adTab); w.querySelectorAll('.ad-tab').forEach((x) => x.classList.toggle('on', x === b)); adBody(); }));
    adBody();
  }
  async function adBody() {
    const host = $('ad-body'); if (!host) return;
    const tab = adTab; host.innerHTML = '<p class="hb-small">Cargando…</p>';
    const A = ['avisos', 'personas', 'ajustes', 'estado', 'sim'].includes(tab) ? null : await adminDatos(); if (cur !== 'admin' || tab !== adTab || !$('ad-body')) return;
    ({ resumen: adResumen, cartas: adCartas, avisos: adAvisos, sitio: adSitio, personas: adPersonas, ajustes: adAjustes, estado: adEstado, sim: adSim })[tab](host, A);
  }
  const adRefresh = async () => { adData = null; await adBody(); };
  function adResumen(h, A) {
    const L = A.lec, E = A.est, hoy = hoyCartas();
    const disp = L ? L.cartas.filter((c) => !c.futura && c.escrita && !c.bloqueada) : [], leidas = disp.filter((c) => c.leida), hoyC = L && L.cartas.find((c) => c.fecha === hoy);
    const sin = disp.filter((c) => !c.leida).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
    const sitioOff = E && E.sitio_bloqueado, pg = (E && E.paginas_bloqueadas) || [];
    h.innerHTML = '<div class="ad-grid">' +
      '<button class="ad-tile" type="button" data-go="cartas"><span>💌</span><b>' + (L ? leidas.length + ' / ' + disp.length : '—') + '</b><small>cartas abiertas por ella</small></button>' +
      '<button class="ad-tile" type="button" data-go="cartas"><span>' + (hoyC ? (hoyC.leida ? '✅' : '⏳') : '📭') + '</span><b>' + (hoyC ? (hoyC.leida ? 'Leída' : 'Sin abrir') : 'Sin carta') + '</b><small>carta de hoy</small></button>' +
      '<button class="ad-tile" type="button" data-go="sitio"><span>' + (sitioOff ? '🔴' : '🟢') + '</span><b>' + (sitioOff ? 'Bloqueado' : pg.length ? pg.length + ' pág. bloq.' : 'Activo') + '</b><small>estado del sitio</small></button>' +
      '<button class="ad-tile" type="button" data-go="sitio"><span>' + (E && E.habilitado_12 ? '🎁' : '🔒') + '</span><b>' + (E && E.habilitado_12 ? 'Desbloqueada' : 'Bloqueada') + '</b><small>sorpresa del 12/12</small></button></div>' +
      (sin.length ? '<div class="hb-card"><h3>👀 Cartas sin abrir</h3><div class="ad-summary"><span class="ad-sum-num">' + sin.length + '</span><p class="hb-small">' + (sin.length === 1 ? 'carta pendiente' : 'cartas pendientes') + ' · la más reciente es del ' + fmtDate(sin[0].fecha) + '.</p></div><button class="hb-btn" type="button" data-sin-open="1">Ver todas las cartas</button></div>' : (L ? '<div class="hb-card"><p>✅ Ella ha abierto todas las cartas disponibles.</p></div>' : '')) +
      (!L ? '<div class="hb-card"><p>No se pudo leer el estado de las cartas. ' + (E ? '' : 'Revisa tu conexión. ') + '</p><button class="hb-btn" id="ad-r" type="button">Reintentar</button></div>' : '') +
      '<div class="hb-card"><h3>⚡ Accesos rápidos</h3><div class="ad-quick"><button class="hb-btn" id="q-hoy" type="button">💌 Carta de hoy</button><button class="hb-btn" id="q-12" type="button">🎁 Sorpresa 12/12</button><button class="hb-btn" id="q-co" type="button">📬 Correos</button><button class="hb-btn" id="q-st" type="button">🩺 Estado</button><button class="hb-btn" id="q-pe" type="button">📥 Pendientes</button><a class="hb-btn" href="adviento.html" style="text-decoration:none;text-align:center">🎄 Calendario de adviento</a></div></div>';
    wireAdCards(h);
    const xh = document.createElement('div'); h.insertBefore(xh, h.firstChild); xh.innerHTML = '<p class="hb-small">Cargando mañana y respuestas…</p>';
    adExtra().then((x) => { if (!$('ad-body') || !xh.isConnected) return; xh.innerHTML = adManana(x.man) + adRespuestas(x.resp); wireAdCards(xh); });
    h.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => { adTab = b.dataset.go; ssSet('hb_adtab', adTab); vAdmin(); });
    h.querySelectorAll('[data-pv]').forEach((b) => b.onclick = () => previewCarta(b.dataset.pv));
    if ($('ad-r')) $('ad-r').onclick = adRefresh;
    $('q-hoy').onclick = () => previewCarta(hoy); $('q-12').onclick = toggleSorpresa; $('q-co').onclick = adminCorreos; $('q-st').onclick = estadoPanel; $('q-pe').onclick = () => goto('pend');
  }
  function adCartas(h, A) {
    const L = A.lec; if (!L) { h.innerHTML = '<div class="hb-card"><p>No se pudo leer el calendario de cartas.</p><button class="hb-btn" id="ad-r" type="button">Reintentar</button></div>'; $('ad-r').onclick = adRefresh; return; }
    const by = {}; L.cartas.forEach((c) => { by[c.fecha] = c; });
    const disp = L.cartas.filter((c) => !c.futura && c.escrita && !c.bloqueada), leidas = disp.filter((c) => c.leida), fut = L.cartas.filter((c) => c.futura && c.escrita).length;
    const hoy = L.hoy, base = (hoy >= L.inicio && hoy <= L.fin ? hoy : L.inicio).split('-').map(Number);
    const rec = L.cartas.filter((c) => c.leida).sort((a, b) => (b.ultima || '').localeCompare(a.ultima || '')).slice(0, 6);
    h.innerHTML = '<div class="hb-card"><h3>💌 Calendario de cartas</h3><p class="hb-small">' + fmtDate(L.inicio) + ' → ' + fmtDate(L.fin) + ' · <b>' + leidas.length + '</b> abiertas de ' + disp.length + ' disponibles · ' + fut + ' por llegar</p><p class="hb-small">✅ abierta · 💌 sin abrir · 👀 futura (solo tú la ves) · 🔐 bloqueada por ti hasta habilitarla · 🔒 sin escribir · toca un día para ver la carta</p><div id="ad-cal"></div></div>' +
      (A.resp ? adRespuestas(A.resp).replace('Respuestas de ella', 'Respuestas de ella a las cartas') : '') +
      '<div class="hb-card"><h3>🕘 Últimas lecturas</h3>' + (rec.length ? rec.map((c) => '<button class="hb-item" type="button" data-pv="' + c.fecha + '">' + fmtDate(c.fecha) + ' · ' + esc(c.titulo || '') + '<small>' + (c.veces > 1 ? 'la abrió ' + c.veces + ' veces · ' : '') + 'última vez: ' + esc(fmtTs(c.ultima)) + '</small></button>').join('') : '<p class="hb-small">Todavía no hay lecturas registradas.</p>') + '</div>' +
      '<div class="ad-quick"><button class="hb-btn" id="ac-imp" type="button">📥 Importar cartas</button><button class="hb-btn ghost" id="ac-reg" type="button">🎁 Calendario del regalo</button><button class="hb-btn ghost" id="ac-ca" type="button">✉️ Ver como ella</button><a class="hb-btn" href="adviento.html" style="text-decoration:none;text-align:center">🎄 Calendario de adviento</a></div>';
    wireAdCards(h);
    calendar($('ad-cal'), (k) => { const c = by[k]; if (!c) return k >= L.inicio && k <= L.fin ? '🔒' : ''; if (!c.escrita) return '🔒'; if (c.bloqueada) return '🔐'; if (c.futura) return '👀'; return c.leida ? '✅' : '💌'; }, (k) => { if (by[k] && by[k].escrita) previewCarta(k); else if (k >= L.inicio && k <= L.fin) editCarta(k).then(adRefresh); }, { y: base[0], m: base[1] - 1 });
    h.querySelectorAll('[data-pv]').forEach((b) => b.onclick = () => previewCarta(b.dataset.pv));
    $('ac-imp').onclick = () => { importCartas(); }; $('ac-reg').onclick = () => { location.href = 'regalo.html'; }; $('ac-ca').onclick = () => { location.href = 'cartas.html'; };
  }
  function fmtTs(t) { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(t || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : '—'; }
  /* Vista previa para el administrador: abre cualquier carta (también las futuras) sin contarla como leída. */
  async function previewCarta(k) {
    modal('<h3>Carta del ' + fmtDate(k) + '</h3><p class="hb-small">Cargando…</p>');
    const r = await adminPost('carta_leer', { fecha: k }); if (!r.ok) { closeModal(); if (r.error !== 'cancel') toast(errTxt(r)); return; }
    const L = adData && adData.lec, c = L && L.cartas.find((x) => x.fecha === k), fut = k > hoyCartas();
    const st = c ? (c.bloqueada ? '<span class="mc-chip no">🔐 bloqueada hasta que la habilites</span>' : fut ? '<span class="mc-chip no">👀 aún no llega a ella</span>' : c.leida ? '<span class="mc-chip ok">✅ abierta ' + (c.veces > 1 ? c.veces + ' veces' : '1 vez') + '</span>' : '<span class="mc-chip no">💌 sin abrir</span>') : '';
    const reg = k >= '2026-11-11' && k <= '2026-12-12';
    modal('<h3>' + esc(r.titulo || 'Sin título') + '</h3><p class="hb-small">' + fmtDate(k) + ' ' + st + '</p>' + (c && c.leida ? '<p class="hb-small">Primera vez: ' + esc(fmtTs(c.primera)) + ' · Última: ' + esc(fmtTs(c.ultima)) + '</p>' : '') +
      (() => { const rs = ((adData && adData.resp && adData.resp.respuestas) || []).filter((x) => x.tipo === 'carta' && x.ref === k); return rs.length ? '<div class="hb-card" style="margin:.4rem 0"><b>💬 Ella respondió:</b>' + rs.map((x) => '<p style="margin:.3rem 0">' + esc((x.emoji || '') + ' ' + (x.texto || '')) + ' <small>' + esc(fmtTs(x.creada)) + '</small></p>').join('') + '</div>' : ''; })() + '<div class="ad-prev">' + (String(r.texto || '').trim() ? String(r.texto).split(/\n{2,}/).map((p) => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') : '<p class="hb-small">Esta carta aún no está escrita.</p>') + '</div>' +
      '<div class="row"><button class="hb-btn ghost" id="pv-x" type="button">Cerrar</button><button class="hb-btn" id="pv-e" type="button">✎ Editar</button></div><button class="hb-btn ghost" id="pv-b" type="button">' + (c && c.bloqueada ? '🔓 Habilitar esta carta' : '🔐 Bloquear hasta que yo la habilite') + '</button>' + (reg ? '<button class="hb-btn ghost" id="pv-r" type="button">🎁 Está también en el calendario del regalo</button>' : ''));
    $('pv-x').onclick = closeModal; $('pv-e').onclick = async () => { closeModal(); await editCarta(k); adRefresh(); };
    $('pv-b').onclick = async () => { const j = await adminPost('carta_bloqueo', { fecha: k, bloquear: !(c && c.bloqueada) }); if (j.ok) { closeModal(); window.FX && ((c && c.bloqueada) ? FX.on() : FX.lock()); toast((c && c.bloqueada) ? '🔓 Carta habilitada' : '🔐 Carta bloqueada'); await loadCartas(); adRefresh(); if (cur === 'cartas') rerender(); } else if (j.error !== 'cancel') toast(errTxt(j)); };
    if ($('pv-r')) $('pv-r').onclick = () => { location.href = 'regalo.html'; };
  }
  async function toggleSorpresa() {
    let st = null; try { st = await api('GET', { action: 'estado' }); } catch (e) {}
    if (!st || st.ok !== true) { toast('No se pudo leer el estado. Revisa tu conexión.'); return; }
    const nuevo = !st.habilitado_12;
    if (!confirm(nuevo ? 'La sorpresa del 12 está BLOQUEADA. ¿Desbloquearla ahora?' : 'La sorpresa del 12 está DESBLOQUEADA. ¿Volver a bloquearla?')) return;
    const j = await adminPost('sorpresa_set', { habilitada: nuevo });
    if (j.ok) { await load(); closeModal(); window.FX && FX.ok(); toast(j.habilitado_12 ? '🎁 Sorpresa del 12 desbloqueada' : '🔒 Sorpresa del 12 bloqueada'); if (cur === 'admin') adRefresh(); else if (cur === 'home') render(); } else if (j.error !== 'cancel') toast(errTxt(j));
  }
  function adSitio(h, A) {
    const E = A.est || {}, pg = E.paginas_bloqueadas || [];
    h.innerHTML = '<div class="hb-card"><h3>🔒 Estado del sitio</h3><div class="hb-list">' +
      '<div class="hb-item" style="cursor:default">' + (E.sitio_bloqueado ? '🔴 Todo el sitio está bloqueado (⚠️)' : '🟢 Sitio activo') + '<small>' + (pg.length ? 'Páginas bloqueadas: ' + esc(pg.join(', ')) : 'Ninguna página bloqueada por separado') + '</small></div>' +
      '<div class="hb-item" style="cursor:default">' + (E.habilitado_12 ? '🎁 Sorpresa del 12 desbloqueada' : '🔒 Sorpresa del 12 bloqueada') + '</div></div>' +
      '<div class="ad-quick"><button class="hb-btn" id="as-so" type="button">SOPORTE (bloquear / activar)</button><button class="hb-btn" id="as-12" type="button">🎁 Sorpresa 12/12</button><button class="hb-btn" id="as-st" type="button">🩺 Estado del sistema</button><button class="hb-btn" id="as-pe" type="button">📥 Pendientes por aprobar</button></div></div>' +
      '<div class="hb-card"><h3>🧭 Atajos</h3><div class="ad-quick">' + PAGES.filter((p) => !p[4] && featOn(p)).map((p) => '<a class="hb-btn ghost" style="text-decoration:none" href="' + p[1] + '">' + p[2] + ' ' + p[3] + '</a>').join('') + '</div></div>';
    $('as-so').onclick = async () => { await soporte(); }; $('as-12').onclick = toggleSorpresa; $('as-st').onclick = estadoPanel; $('as-pe').onclick = () => goto('pend');
  }
  function adPersonas(h) {
    const cfg = D;
    h.innerHTML = '<div class="hb-card"><h3>📬 Correos</h3><p class="hb-small">Aquí guardas el correo de los dos. Qué se avisa y a qué hora se configura en la pestaña 🔔 Avisos.</p><button class="hb-btn" id="ap-co" type="button">📬 Administrar correos (los dos)</button>' +
      swH('ap-ee', cfg.correo_ella_edita !== false, '✏️ Ella puede cambiar su correo') + '<div class="err" id="ap-e2"></div></div>' +
      (quienEs() === 'ella' ? '' : '<div class="hb-card"><h3>👩 Acceso de ella</h3><p class="hb-small">Si lo activas, ella entra al modo administrador con su propia contraseña. (Es más cómodo vincular su celular en Ajustes → Acceso y dispositivos.)</p><button class="hb-btn" id="ap-el" type="button">Configurar acceso de ella</button></div>');
    $('ap-co').onclick = adminCorreos; if ($('ap-el')) $('ap-el').onclick = accesoElla;
    $('ap-ee').onclick = async () => { const v = D.correo_ella_edita === false; const j = await adminPost('config_guardar', { correo_ella_edita: v }); if (j.ok) { D.correo_ella_edita = v; saveLocal(); window.FX && FX.ok(); adBody(); } else if (j.error !== 'cancel' && !j._avisado) $('ap-e2').textContent = errTxt(j); };
  }
  const GRUPOS_L = { cartas: ['💌 Cartas', 'Editar, bloquear, ver lecturas y respuestas'], adviento: ['🎄 Adviento', 'Editar las ventanas'], sitio: ['🔒 Sitio', 'SOPORTE, sorpresa del 12/12, estado'], fotos: ['🖼️ Fotos', 'Subir, editar y borrar fotos'], contenido: ['🗂️ Contenido', 'Lugares, fechas, metas, canciones, pendientes'], correos: ['📬 Correos', 'Ver y cambiar correos y avisos'], ajustes: ['⚙️ Ajustes', 'Funciones y configuración'], respaldo: ['💾 Copia de seguridad', 'Descargar y restaurar'] };
  /* Ajustes en 5 secciones: Acceso y dispositivos · Funciones · Apariencia · Este dispositivo · Copias */
  const AJ_SECC = [['acceso', '🔑', 'Acceso y dispositivos'], ['funciones', '🧩', 'Funciones'], ['apariencia', '🎨', 'Apariencia'], ['dispositivo', '📱', 'Este dispositivo'], ['copias', '💾', 'Copias']];
  let ajSec = ss('hb_ajsec') || 'acceso';
  function adAjustes(h) {
    if (!AJ_SECC.some((x) => x[0] === ajSec)) ajSec = 'acceso';
    h.innerHTML = '<div class="hb-tabs ad-tabs ad-seg" role="tablist">' + AJ_SECC.map((x) => '<button type="button" role="tab" class="hb-tab' + (ajSec === x[0] ? ' on' : '') + '" data-s="' + x[0] + '"><span aria-hidden="true">' + x[1] + '</span> ' + x[2] + '</button>').join('') + '</div><div id="aj-body"></div><div class="err" id="aj-e"></div>';
    h.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { ajSec = b.dataset.s; ssSet('hb_ajsec', ajSec); adAjustes(h); }));
    const err = (j) => { if (j && j.error !== 'cancel' && !j._avisado) $('aj-e').textContent = errTxt(j) || ERR_VINC[j.error] || 'No se pudo guardar.'; };
    ({ acceso: ajAcceso, funciones: ajFunciones, apariencia: ajApariencia, dispositivo: ajDispositivo, copias: ajCopias })[ajSec]($('aj-body'), err);
  }
  function ajAcceso(b, err) {
    const cfg = D, libre = !!cfg.admin_libre, lp = cfg.libre_permisos || ['cartas', 'adviento', 'sitio', 'contenido', 'fotos'];
    b.innerHTML = '<div id="aj-dsp"></div><div class="hb-card ad-acc' + (libre ? ' libre' : '') + '"><h3>🔑 Acceso libre</h3><p class="hb-small">' + (libre ? '🔓 <b>Libre:</b> cualquier persona que abra el sitio puede entrar al modo administrador sin contraseña.' : '🔐 <b>Con contraseña:</b> solo entra quien tenga la clave, o un dispositivo vinculado.') + '</p>' +
      swH('aj-lib', libre, libre ? '🔓 Acceso libre ACTIVADO' : '🔐 Acceso libre apagado', libre ? 'Toca para volver a pedir contraseña' : 'Toca para dejar el sitio libre') + '<p class="hb-small">Cambiar esto siempre pide la contraseña principal.</p>' +
      '<h4 style="margin:.9rem 0 .2rem">¿Qué puede hacer quien entre sin contraseña?</h4><p class="hb-small">Solo aplica si el acceso libre está activado. Las funciones apagadas piden la contraseña.</p><div class="hb-list">' +
      Object.keys(GRUPOS_L).map((g) => '<button type="button" class="hb-item sw' + (lp.includes(g) ? ' on' : '') + '" data-g="' + g + '" role="switch" aria-checked="' + lp.includes(g) + '">' + GRUPOS_L[g][0] + '<small>' + GRUPOS_L[g][1] + '</small></button>').join('') + '</div></div>';
    dispositivos($('aj-dsp'), err);
    $('aj-lib').onclick = async () => {
      const nuevo = !libre;
      if (nuevo && !confirm('Con el acceso libre, CUALQUIERA que abra el sitio podrá entrar como administrador (bloquear el sitio, editar cartas, ver correos…). ¿Activarlo?')) return;
      const j = await adminPost('acceso_set', { libre: nuevo }, true);
      if (j.ok) { D.admin_libre = nuevo; saveLocal(); window.FX && FX.ok(); toast(nuevo ? '🔓 Acceso libre activado' : '🔐 Ahora se pide contraseña'); adBody(); } else err(j);
    };
    b.querySelectorAll('.sw[data-g]').forEach((x) => x.addEventListener('click', async () => {
      const g = x.dataset.g, nx = lp.includes(g) ? lp.filter((y) => y !== g) : lp.concat([g]);
      const j = await adminPost('acceso_set', { permisos: nx }); if (j.ok) { D.libre_permisos = j.libre_permisos || nx; saveLocal(); adBody(); } else err(j);
    }));
  }
  function ajFunciones(b, err) {
    const f = FN(), cfg = D;
    b.innerHTML = '<div class="hb-card"><h3>⏳ Línea de tiempo</h3>' + swH('aj-lin', cfg.linea_aniv !== false, '🎂 Mostrar aniversarios mensuales', cfg.linea_aniv !== false ? 'Se ven todos los meses' : 'Solo los aniversarios anuales') + '</div>' +
      '<div class="hb-card"><h3>🧩 Funciones</h3><p class="hb-small">Enciende o apaga partes del sitio. Los avisos por correo y por la app se eligen en 🔔 Avisos.</p><div class="hb-list">' + Object.keys(FN_TXT).filter((k) => k !== 'correo_carta').map((k) => '<button type="button" class="hb-item sw' + (f[k] ? ' on' : '') + '" data-k="' + k + '" role="switch" aria-checked="' + (f[k] ? 'true' : 'false') + '">' + FN_TXT[k][0] + '<small>' + FN_TXT[k][1] + '</small></button>').join('') + '</div></div>';
    $('aj-lin').onclick = async () => { const v = cfg.linea_aniv === false; const j = await adminPost('config_guardar', { linea_aniv: v }); if (j.ok) { D.linea_aniv = v; saveLocal(); toast(v ? 'Aniversarios mensuales visibles' : 'Solo aniversarios anuales'); adBody(); } else err(j); };
    b.querySelectorAll('.sw[data-k]').forEach((x) => x.addEventListener('click', async () => { const k = x.dataset.k, on = !FN()[k], j = await adminPost('config_guardar', { fn: { [k]: on } }); if (j.ok) { D.fn = Object.assign({}, D.fn || {}, { [k]: on }); saveLocal(); buildNav(); buildTabbar(); applyLook(); adBody(); } else err(j); }));
  }
  function ajApariencia(b, err) {
    const cfg = D;
    b.innerHTML = '<div class="hb-card"><h3>🎨 Tema del sitio</h3><p class="hb-small">Es el tema que ven todos por defecto.</p><label>Tema del sitio<select class="hb-in" id="aj-te">' + TEMAS.map((t) => '<option value="' + t[0] + '"' + ((cfg.tema || 'auto') === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></label><p class="hb-small">Tu apariencia personal (letra, sonidos, vibración) está en la sección <b>Este dispositivo</b>.</p><button class="hb-btn ghost" id="aj-go" type="button">📱 Ir a Este dispositivo</button></div>';
    $('aj-te').onchange = async () => { const v = $('aj-te').value, j = await adminPost('config_guardar', { tema: v }); if (j.ok) { D.tema = v; saveLocal(); applyLook(); toast('Guardado'); } else err(j); };
    $('aj-go').onclick = () => { ajSec = 'dispositivo'; ssSet('hb_ajsec', ajSec); adBody(); };
  }
  function ajDispositivo(b) {
    b.innerHTML = '<div class="hb-card"><h3>📱 Este dispositivo</h3><p class="hb-small">Se guarda solo aquí. Es lo mismo que ven ella y los demás en ☰ → Apariencia.</p><div id="aj-pf">' + prefsHtml() + '</div>' +
      '<div class="ad-quick"><button class="hb-btn ghost" id="ad-pt" type="button">🔔 Probar sonido y vibración</button><button class="hb-btn ghost" id="aj-av" type="button">🔔 Avisos en este celular</button><button class="hb-btn ghost" id="aj-in" type="button">📲 Instalar la app</button></div></div>';
    prefsBind($('aj-pf'), () => ajDispositivo(b));
    $('ad-pt').onclick = () => { if (window.FX) { FX.ok(); } else buzz([20, 40, 20]); }; $('aj-av').onclick = avisosPanel; $('aj-in').onclick = instalarApp;
  }
  async function ajCopias(b, err) {
    b.innerHTML = '<div class="hb-card" id="aj-ca"><h3>📧 Copia automática</h3><p class="hb-small">Cargando…</p></div>';
    adBackup(b);
    const N = await adminPost('notif_leer', {}); const card = $('aj-ca'); if (!card) return;
    if (!N.ok) { card.innerHTML = '<h3>📧 Copia automática</h3><p class="hb-small">' + esc(N.error === 'cancel' ? '' : errTxt(N)) + '</p>'; return; }
    const dr = () => {
      card.innerHTML = '<h3>📧 Copia automática</h3><p class="hb-small">Cada domingo por la mañana te envío por correo un archivo con todo lo que hay en la hoja. Última copia: <b>' + (N.respaldo_ultimo ? esc(fmtTs(N.respaldo_ultimo)) : 'ninguna todavía') + '</b>.</p>' +
        swH('bk-au', N.respaldo_auto, '📅 Copia semanal por correo', N.respaldo_auto ? 'SÍ: cada domingo' : 'NO') + '<div class="ad-quick"><button class="hb-btn" id="bk-now" type="button">💾 Enviarme una copia ahora</button></div><div class="err" id="bk-e3"></div>';
      $('bk-au').onclick = async () => { const j = await adminPost('notif_guardar', { respaldo_auto: !N.respaldo_auto }); if (j.ok) { Object.assign(N, j); window.FX && FX.ok(); dr(); } else err(j); };
      $('bk-now').onclick = async () => { const j = await adminPost('backup_enviar', {}); if (j.ok) { N.respaldo_ultimo = j.ultimo || N.respaldo_ultimo; toast('💾 Copia enviada a tu correo (' + j.kb + ' KB)'); dr(); } else if (j.error !== 'cancel' && !j._avisado) $('bk-e3').textContent = j.error === 'sin-correos' ? 'Falta guardar tu correo (Personas → Administrar correos).' : (j.detalle || errTxt(j)); };
    };
    dr();
  }

  /* ================= v15.1 · CALENDARIO DE ADVIENTO (adviento.html) ================= */
  const ADV_TIPOS = { recuerdo: ['📸', 'Recuerdo'], voz: ['🎙', 'Nota de voz'], salida: ['💃', 'Salida'], musica: ['🎵', 'Música'], plan: ['🎬', 'Plan a distancia'], carta: ['💌', 'Mini carta'] };
  let AV = { ok: false, hoy: '', dias: [] }, avBusy = false;
  const advFecha = (n) => advY() + '-12-' + (n < 10 ? '0' : '') + n;
  async function avLoad(force) {
    if (avBusy) return; avBusy = true;
    try {
      const j = admin ? await adminPost('adviento_listar', {}) : await api('GET', { action: 'adviento' });
      if (j && j.ok === true && Array.isArray(j.dias)) { AV = Object.assign({}, j, { ok: true }); try { localStorage.setItem('hub_adv', JSON.stringify(j)); } catch (e) {} }
    } catch (e) {}
    avBusy = false;
  }
  function vAdviento() {
    const w = W();
    if (!admin && !advVisible()) { const yy = Number(advY()), nx = (todayStr() > yy + '-12-31' ? yy + 1 : yy); w.innerHTML = '<div class="hb-card" style="text-align:center"><h3>🎄 Calendario de adviento</h3><p>Vuelve el <b>1 de diciembre de ' + nx + '</b>. Hasta entonces, sigue guardando momentos conmigo. 💖</p></div>'; return; }
    if (!AV.ok) { try { const c = JSON.parse(localStorage.getItem('hub_adv') || 'null'); if (c && c.dias && !admin) AV = Object.assign({}, c, { ok: false }); } catch (e) {} }
    const hoy = AV.hoy || todayStr(), dias = AV.dias.length ? AV.dias : Array.from({ length: 24 }, (_, i) => ({ dia: i + 1, estado: 'pronto' }));
    const hoyN = hoy >= advY(hoy) + '-12-01' && hoy <= advY(hoy) + '-12-24' ? Number(hoy.slice(8)) : 0;
    w.innerHTML = '<div class="hb-card av-head"><h3>🎄 Calendario de adviento</h3><p>' + (hoy < advY(hoy) + '-12-01' ? 'Empieza el 1 de diciembre. Cada día se abre una sorpresa nueva (faltan ' + pl(daysBetween(hoy, advY(hoy) + '-12-01'), 'día', 'días') + ').' : hoy > advY(hoy) + '-12-24' ? 'Ya se abrieron todas las ventanas. Puedes volver a verlas cuando quieras. 💖' : 'Hoy puedes abrir la ventana del ' + hoyN + ' 🎁') + '</p>' + (admin ? '<p class="hb-small">Modo admin: toca cualquier ventana para ver su vista previa o editarla. 🔒 = bloqueada a mano · 👀 = aún no llega · ✎ = vacía.</p>' : '') + '</div><div class="av-grid" id="av-g"></div>';
    $('av-g').innerHTML = dias.map((d) => {
      const n = d.dia, st = d.estado, open = st === 'abierto', t = open || admin ? ADV_TIPOS[d.tipo] : null;
      let ic = open ? (t ? t[0] : '🎁') : st === 'bloqueado' ? '🔒' : st === 'pronto' ? (admin ? '✎' : '✨') : (admin ? '👀' : '🎁');
      return '<button type="button" class="av-door ' + st + (n === hoyN ? ' hoy' : '') + '" data-n="' + n + '" aria-label="Ventana ' + n + ' de diciembre"><b>' + n + '</b><span>' + ic + '</span></button>';
    }).join('');
    $('av-g').querySelectorAll('.av-door').forEach((b) => b.addEventListener('click', () => avOpen(Number(b.dataset.n))));
    if (!AV.ok || admin) avLoad().then(() => { if (cur === 'adviento' && $('av-g')) { const sig = JSON.stringify(AV.dias); if (sig !== vAdviento.sig) { vAdviento.sig = sig; vAdviento(); } } });
  }
  function embedUrl(u) {
    u = String(u || ''); let m;
    if ((m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/.exec(u))) return { src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], h: m[1] === 'track' || m[1] === 'episode' ? 152 : 352 };
    if ((m = /^https:\/\/(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{11})/.exec(u)) || (m = /^https:\/\/youtu\.be\/([\w-]{11})/.exec(u)) || (m = /^https:\/\/(?:www\.)?youtube\.com\/(?:shorts|embed)\/([\w-]{11})/.exec(u))) return { src: 'https://www.youtube-nocookie.com/embed/' + m[1], h: 232 };
    if ((m = /^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/.exec(u)) || (m = /^https:\/\/drive\.google\.com\/open\?id=([\w-]+)/.exec(u))) return { src: 'https://drive.google.com/file/d/' + m[1] + '/preview', h: 120 };
    return null;
  }
  const avBody = (r) => {
    const t = ADV_TIPOS[r.tipo] || ADV_TIPOS.carta, e = embedUrl(r.url), url = /^https:\/\//.test(r.url || '') ? r.url : '';
    let h = '<div class="av-tipo">' + t[0] + ' ' + t[1] + '</div><h3>' + esc(r.titulo || 'Sorpresa del día') + '</h3>';
    if (r.foto) h += '<img class="av-img" alt="" src="' + esc(src(r.foto)) + '">';
    if (r.tipo === 'voz' && url && /\.(mp3|m4a|ogg|wav)(\?|$)/i.test(url)) h += '<audio controls preload="none" src="' + esc(url) + '" style="width:100%"></audio>';
    else if (e) h += '<iframe class="av-emb" src="' + esc(e.src) + '" height="' + e.h + '" loading="lazy" allow="autoplay; encrypted-media; clipboard-write" referrerpolicy="no-referrer" title="Reproductor"></iframe>';
    if (r.texto) h += '<div class="av-txt">' + String(r.texto).split(/\n{2,}/).map((p) => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') + '</div>';
    if (url) h += '<a class="hb-btn" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:center">' + (r.tipo === 'musica' ? '▶ Abrir la canción' : r.tipo === 'plan' ? '🎬 Abrir el plan' : r.tipo === 'voz' ? '🎙 Abrir el audio' : '🔗 Abrir') + '</a>' + (e ? '<p class="hb-small">Si no suena aquí, ábrela con el botón.</p>' : '');
    return h;
  };
  async function avOpen(n) {
    const d = AV.dias.find((x) => x.dia === n) || { estado: 'pronto' };
    if (!admin) {
      if (d.estado === 'cerrado') { window.FX && FX.lock(); toast('Esta ventana se abre el ' + n + ' de diciembre 🎁'); return; }
      if (d.estado === 'bloqueado') { window.FX && FX.lock(); toast('Esta sorpresa se abrirá muy pronto 🔒'); return; }
      if (d.estado === 'pronto') { toast('Estoy preparando algo especial para este día ✨'); return; }
    }
    modal('<p class="hb-small">Abriendo la ventana ' + n + '…</p>');
    const r = admin ? await adminPost('adviento_leer', { dia: n }) : await api('GET', { action: 'adviento_dia', dia: n }).catch(() => null);
    if (!r || r.ok !== true) { closeModal(); if (!r || r.error !== 'cancel') toast('No se pudo abrir. Revisa tu conexión.'); return; }
    if (r.cerrado || r.bloqueado || r.pronto) { closeModal(); toast(r.pronto ? 'Estoy preparando algo especial ✨' : 'Todavía no se puede abrir 🔒'); return; }
    window.FX && (FX.ventana ? FX.ventana() : FX.open());
    const fut = advFecha(n) > (AV.hoy || todayStr());
    modal('<div class="av-card">' + (admin ? '<p class="hb-small">' + (r.bloqueado ? '🔒 Bloqueada a mano' : fut ? '👀 Aún no llega a ella' : '✅ Ya visible para ella') + '</p>' : '') + avBody(r) + '<div class="row">' + (admin ? '<button class="hb-btn ghost" id="av-e" type="button">✎ Editar</button><button class="hb-btn ghost" id="av-b" type="button">' + (r.bloqueado ? '🔓 Habilitar' : '🔒 Bloquear') + '</button>' : '') + '<button class="hb-btn" id="av-x" type="button">Cerrar</button></div>' + (FN().respuestas ? '<button class="hb-btn ghost" id="av-rs" type="button">💬 Responderte</button>' : '') + '</div>');
    $('av-x').onclick = closeModal; hydrate(); if ($('av-rs')) $('av-rs').onclick = () => responderModal('adviento', n);
    if (admin) { $('av-e').onclick = () => avEdit(n, r); $('av-b').onclick = async () => { const j = await adminPost('adviento_guardar', Object.assign({}, r, { dia: n, bloqueado: !r.bloqueado })); if (j.ok) { closeModal(); window.FX && (r.bloqueado ? FX.on() : FX.lock()); await avLoad(); vAdviento(); } else if (j.error !== 'cancel') toast(errTxt(j)); }; }
  }
  const ADV_IDEAS = { recuerdo: 'Cuenta por qué te encanta ese momento.', voz: 'Pega el enlace del audio (Drive o .mp3) y escribe qué le dices.', salida: 'Solo recordatorio: ¡hoy salimos!', musica: 'Enlace de Spotify o YouTube + la frase de por qué te recuerda a ella.', plan: 'Enlace a película sincronizada (Teleparty) o juego en línea.', carta: 'Ej.: “5 cosas que me gustan de ti” o una promesa para el próximo año.' };
  function avEdit(n, r) {
    r = r || {};
    modal('<h3>🎄 Ventana ' + n + ' de diciembre</h3><label>Tipo<select class="hb-in" id="ae-t">' + Object.keys(ADV_TIPOS).map((k) => '<option value="' + k + '"' + ((r.tipo || 'carta') === k ? ' selected' : '') + '>' + ADV_TIPOS[k][0] + ' ' + ADV_TIPOS[k][1] + '</option>').join('') + '</select></label><p class="hb-small" id="ae-h"></p>' +
      '<label>Título<input class="hb-in" id="ae-ti" maxlength="120" value="' + esc(r.titulo || '') + '"></label><label>Texto<textarea class="hb-in" id="ae-x" rows="6" maxlength="3000">' + esc(r.texto || '') + '</textarea></label>' +
      '<label>Enlace (https://…) — Spotify, YouTube, Drive, Teleparty…<input class="hb-in" id="ae-u" inputmode="url" maxlength="900" value="' + esc(r.url || '') + '"></label><label>Foto (nombre en fotos/, ej. foto3.jpg)<input class="hb-in" id="ae-f" maxlength="200" value="' + esc(r.foto || '') + '"></label>' + swH('ae-b', !!r.bloqueado, '🔒 Bloqueada hasta que yo la habilite', r.bloqueado ? 'SÍ' : 'NO') + '<div class="err" id="ae-e"></div><div class="row"><button class="hb-btn ghost" id="ae-c" type="button">Cancelar</button><button class="hb-btn" id="ae-g" type="button">Guardar</button></div>');
    const hint = () => { $('ae-h').textContent = '💡 ' + ADV_IDEAS[$('ae-t').value]; }; hint(); $('ae-t').onchange = hint;
    let blq = !!r.bloqueado; $('ae-b').onclick = () => { blq = !blq; $('ae-b').classList.toggle('on', blq); $('ae-b').setAttribute('aria-checked', blq); $('ae-b').querySelector('small').textContent = blq ? 'SÍ' : 'NO'; };
    $('ae-c').onclick = closeModal;
    $('ae-g').onclick = async () => { const j = await adminPost('adviento_guardar', { dia: n, tipo: $('ae-t').value, titulo: $('ae-ti').value.trim(), texto: $('ae-x').value, url: $('ae-u').value.trim(), foto: $('ae-f').value.trim(), bloqueado: blq }); if (j.ok) { closeModal(); window.FX && FX.ok(); toast('Ventana guardada'); await avLoad(); if (cur === 'adviento') vAdviento(); else if (cur === 'admin') adRefresh(); } else $('ae-e').textContent = j.error === 'url' ? 'El enlace debe empezar con https://' : errTxt(j); };
  }

  /* ================= v15.2 · Respuestas, copia de seguridad, mañana y "Nuestro año" ================= */
  const EMOJIS_R = ['❤️', '😍', '🥹', '😘', '🥰', '😂', '🔥', '🤗', '💋', '✨'];
  const FRASES_R = ['Te amo', 'Yo también 💖', 'Me encantó', 'Me hiciste llorar', 'Qué lindo eres', 'Gracias, mi amor'];
  function responderModal(tipo, ref) {
    modal('<h3>💬 Responderte</h3><p class="hb-small">Elige un emoji o escribe algo cortito. Le llega directo a él.</p><div class="rs-em">' + EMOJIS_R.map((e) => '<button type="button" class="rs-e" data-e="' + e + '">' + e + '</button>').join('') + '</div><div class="rs-fr">' + FRASES_R.map((f) => '<button type="button" class="hb-chip rs-f">' + esc(f) + '</button>').join('') + '</div><label>Tu mensaje (opcional)<input class="hb-in" id="rs-t" maxlength="200" placeholder="Escribe aquí…"></label><div class="err" id="rs-err"></div><div class="row"><button class="hb-btn ghost" id="rs-c" type="button">Cancelar</button><button class="hb-btn" id="rs-s" type="button">Enviar 💌</button></div>');
    let em = ''; const box = document.querySelector('.rs-em');
    box.querySelectorAll('.rs-e').forEach((b) => b.addEventListener('click', () => { em = b.dataset.e; box.querySelectorAll('.rs-e').forEach((x) => x.classList.toggle('on', x === b)); }));
    document.querySelectorAll('.rs-f').forEach((b) => b.addEventListener('click', () => { $('rs-t').value = b.textContent; }));
    $('rs-c').onclick = closeModal;
    $('rs-s').onclick = async () => {
      const t = $('rs-t').value.trim(); if (!em && !t) { $('rs-err').textContent = 'Elige un emoji o escribe algo.'; return; }
      $('rs-s').disabled = true;
      const j = await api('POST', null, { action: 'responder', tipo, ref: String(ref), emoji: em, texto: t }).catch(() => null);
      if (j && j.ok === true) { closeModal(); window.FX && FX.heart(); toast('Enviado 💌 Le va a encantar'); }
      else { $('rs-s').disabled = false; $('rs-err').textContent = !j ? 'Sin conexión. Intenta otra vez.' : j.error === 'limite' ? 'Muchas respuestas seguidas. Espera un rato.' : 'No se pudo enviar.'; }
    };
  }
  const fmtRel = (t) => fmtTs(t);
  /* --- Panel admin: tarjetas de Mañana, Respuestas y Copia de seguridad --- */
  async function adExtra() {
    const man = await adminPost('manana_ver', {});
    return { man: man && man.ok ? man : null, resp: adData && adData.resp };
  }
  function adManana(m) {
    if (!m) return '';
    const al = m.alertas || [];
    return '<div class="hb-card ' + (al.length ? 'ad-alert' : '') + '"><h3>🌅 Mañana (' + fmtDate(m.manana) + ')</h3>' +
      (al.length ? al.map((a) => '<p class="ad-red">⚠️ ' + esc(a) + '</p>').join('') : '<p>✅ Todo listo para mañana.</p>') +
      '<div class="hb-list">' + (m.carta ? '<div class="hb-item" style="cursor:default">💌 Carta: ' + esc(m.carta.titulo || 'sin título') + '<small>' + (!m.carta.escrita ? 'VACÍA' : m.carta.bloqueada ? 'bloqueada' : 'lista') + '</small></div>' : '') +
      (m.adviento ? '<div class="hb-item" style="cursor:default">🎄 Adviento ' + m.adviento.dia + ': ' + esc(m.adviento.titulo || 'sin título') + '<small>' + (!m.adviento.llena ? 'VACÍA' : m.adviento.bloqueado ? 'bloqueada' : 'lista') + '</small></div>' : '') + '</div>' +
      (m.vacias_semana && m.vacias_semana.length ? '<p class="hb-small">Cartas vacías en los próximos 7 días: ' + m.vacias_semana.map(fmtDate).join(', ') + '</p>' : '') + '</div>';
  }
  const normTxt = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function addDaysISO(s, n) {
    const p = String(s || todayStr()).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return ymd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  function wireAdCards(scope) {
    if (!scope) return;
    const rb = scope.querySelector('[data-rsp-open]');
    if (rb) rb.onclick = () => abrirRespuestas();
    const sb = scope.querySelector('[data-sin-open]');
    if (sb) sb.onclick = () => abrirCartasSinAbrir();
  }
  function adRespuestas(r) {
    if (!r) return '';
    r = Object.assign({ respuestas: [], total: 0 }, r);
    const total = Number(r.total) || r.respuestas.length;
    const ultima = (r.respuestas.slice().sort((a, b) => String(b.creada || '').localeCompare(String(a.creada || '')))[0] || {}).creada;
    return '<div class="hb-card"><h3>💬 Respuestas de ella</h3>' +
      '<div class="ad-summary"><span class="ad-sum-num">' + total + '</span><p class="hb-small">' + (total ? (total === 1 ? 'respuesta guardada' : 'respuestas guardadas') + (ultima ? ' · la última: ' + esc(fmtTs(ultima)) : '') : 'Aún no te ha respondido. Cuando lo haga, aparece aquí y te llega por correo.') + '</p></div>' +
      '<button class="hb-btn" type="button" data-rsp-open="1">Ver respuestas</button></div>';
  }
  function origenResp(x) {
    if (x.tipo === 'carta') return '💌 Carta del ' + fmtDate(x.ref);
    if (x.tipo === 'adviento') return '🎄 Adviento · ventana ' + esc(String(x.ref || ''));
    return '💬 Respuesta';
  }
  function abrirRespuestas() {
    const r = (adData && adData.resp) || { respuestas: [], total: 0 };
    const all = (r.respuestas || []).slice().sort((a, b) => String(b.creada || '').localeCompare(String(a.creada || '')));
    const total = Number(r.total) || all.length;
    let tipo = 'todas', quick = 'todo';
    modal('<h3>💬 Respuestas de ella</h3><p class="hb-small">Busca por texto o emoji y filtra por fechas. Se muestran de la más reciente a la más antigua.</p>' +
      '<div class="hb-filters"><label>Buscar<input class="hb-in" id="rp-q" type="search" placeholder="Texto o emoji" autocomplete="off"></label><label>Desde<input class="hb-in" id="rp-from" type="date"></label><label>Hasta<input class="hb-in" id="rp-to" type="date"></label></div>' +
      '<div class="ad-chips" id="rp-quick"><button class="ad-chip2 on" type="button" data-q="todo">Todo</button><button class="ad-chip2" type="button" data-q="hoy">Hoy</button><button class="ad-chip2" type="button" data-q="7">Últimos 7 días</button><button class="ad-chip2" type="button" data-q="mes">Este mes</button></div>' +
      '<div class="ad-chips" id="rp-tipo"><button class="ad-chip2 on" type="button" data-t="todas">Todas</button><button class="ad-chip2" type="button" data-t="carta">💌 Cartas</button><button class="ad-chip2" type="button" data-t="adviento">🎄 Adviento</button></div>' +
      '<p class="ad-count" id="rp-count"></p><div class="ad-res-list" id="rp-list"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="rp-clear" type="button">Limpiar filtros</button><button class="hb-btn" id="rp-x" type="button">Cerrar</button></div>', 'wide');
    const q = $('rp-q'), from = $('rp-from'), to = $('rp-to'), list = $('rp-list'), count = $('rp-count');
    const paint = () => {
      const nq = normTxt(q.value.trim()), f = from.value, t = to.value;
      const out = all.filter((x) => {
        if (tipo !== 'todas' && x.tipo !== tipo) return false;
        const d = String(x.creada || '').slice(0, 10);
        if (f && (!d || d < f)) return false;
        if (t && (!d || d > t)) return false;
        if (nq && !normTxt((x.emoji || '') + ' ' + (x.texto || '') + ' ' + origenResp(x)).includes(nq)) return false;
        return true;
      });
      count.textContent = 'Mostrando ' + out.length + ' de ' + all.length + (total > all.length ? ' · hay ' + total + ' en total (se cargan las últimas ' + all.length + ')' : '');
      list.innerHTML = out.length ? out.map((x) => '<div class="hb-item"><b>' + esc((x.emoji || '') + ' ' + (x.texto || '')) + '</b><small>' + origenResp(x) + ' · ' + esc(fmtTs(x.creada)) + '</small></div>').join('') : '<div class="ad-empty">No hay respuestas con esos filtros.</div>';
    };
    const applyQuick = (k) => {
      quick = k;
      const hoy = todayStr();
      if (k === 'todo') { from.value = ''; to.value = ''; }
      else if (k === 'hoy') { from.value = hoy; to.value = hoy; }
      else if (k === '7') { from.value = addDaysISO(hoy, -6); to.value = hoy; }
      else if (k === 'mes') { from.value = hoy.slice(0, 8) + '01'; to.value = hoy; }
      document.querySelectorAll('#rp-quick .ad-chip2').forEach((b) => b.classList.toggle('on', b.dataset.q === k));
      paint();
    };
    q.oninput = paint;
    from.onchange = to.onchange = () => { quick = ''; document.querySelectorAll('#rp-quick .ad-chip2').forEach((b) => b.classList.remove('on')); paint(); };
    $('rp-quick').onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) applyQuick(b.dataset.q); };
    $('rp-tipo').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tipo = b.dataset.t; document.querySelectorAll('#rp-tipo .ad-chip2').forEach((x) => x.classList.toggle('on', x === b)); paint(); };
    $('rp-clear').onclick = () => { q.value = ''; tipo = 'todas'; document.querySelectorAll('#rp-tipo .ad-chip2').forEach((x) => x.classList.toggle('on', x.dataset.t === 'todas')); applyQuick('todo'); };
    $('rp-x').onclick = closeModal;
    paint();
  }
  function abrirCartasSinAbrir() {
    const L = adData && adData.lec;
    if (!L) { toast('No se pudo leer el calendario de cartas. Reintenta.'); return; }
    const all = L.cartas.filter((c) => !c.futura && c.escrita && !c.bloqueada && !c.leida).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
    let quick = 'todo';
    modal('<h3>👀 Cartas sin abrir</h3><p class="hb-small">Todas las cartas disponibles que ella todavía no ha abierto. Toca una para verla.</p>' +
      '<div class="hb-filters"><label>Buscar<input class="hb-in" id="cs-q" type="search" placeholder="Título o fecha" autocomplete="off"></label><label>Desde<input class="hb-in" id="cs-from" type="date"></label><label>Hasta<input class="hb-in" id="cs-to" type="date"></label></div>' +
      '<div class="ad-chips" id="cs-quick"><button class="ad-chip2 on" type="button" data-q="todo">Todo</button><button class="ad-chip2" type="button" data-q="hoy">Hoy</button><button class="ad-chip2" type="button" data-q="7">Últimos 7 días</button><button class="ad-chip2" type="button" data-q="mes">Este mes</button></div>' +
      '<p class="ad-count" id="cs-count"></p><div class="ad-res-list" id="cs-list"></div>' +
      '<div class="row"><button class="hb-btn ghost" id="cs-clear" type="button">Limpiar filtros</button><button class="hb-btn" id="cs-x" type="button">Cerrar</button></div>', 'wide');
    const q = $('cs-q'), from = $('cs-from'), to = $('cs-to'), list = $('cs-list'), count = $('cs-count');
    const paint = () => {
      const nq = normTxt(q.value.trim()), f = from.value, t = to.value;
      const out = all.filter((c) => {
        const d = String(c.fecha || '');
        if (f && d < f) return false;
        if (t && d > t) return false;
        if (nq && !normTxt((c.titulo || '') + ' ' + fmtDate(d) + ' ' + d).includes(nq)) return false;
        return true;
      });
      count.textContent = 'Mostrando ' + out.length + ' de ' + all.length + (all.length === 1 ? ' carta sin abrir' : ' cartas sin abrir');
      list.innerHTML = out.length ? out.map((c) => '<button class="hb-item" type="button" data-pv="' + c.fecha + '">' + fmtDate(c.fecha) + '<small>' + esc(c.titulo || 'Sin título') + '</small></button>').join('') : '<div class="ad-empty">No hay cartas sin abrir con esos filtros.</div>';
      list.querySelectorAll('[data-pv]').forEach((b) => b.onclick = () => previewCarta(b.dataset.pv));
    };
    const applyQuick = (k) => {
      quick = k;
      const hoy = todayStr();
      if (k === 'todo') { from.value = ''; to.value = ''; }
      else if (k === 'hoy') { from.value = hoy; to.value = hoy; }
      else if (k === '7') { from.value = addDaysISO(hoy, -6); to.value = hoy; }
      else if (k === 'mes') { from.value = hoy.slice(0, 8) + '01'; to.value = hoy; }
      document.querySelectorAll('#cs-quick .ad-chip2').forEach((b) => b.classList.toggle('on', b.dataset.q === k));
      paint();
    };
    q.oninput = paint;
    from.onchange = to.onchange = () => { quick = ''; document.querySelectorAll('#cs-quick .ad-chip2').forEach((b) => b.classList.remove('on')); paint(); };
    $('cs-quick').onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) applyQuick(b.dataset.q); };
    $('cs-clear').onclick = () => { q.value = ''; applyQuick('todo'); };
    $('cs-x').onclick = closeModal;
    paint();
  }
  function adBackup(h) {
    const c = document.createElement('div'); c.className = 'hb-card';
    c.innerHTML = '<h3>💾 Copia de seguridad</h3><p class="hb-small">Descarga todo (cartas, fechas, metas, fotos, adviento…) en un archivo. Si algo se rompe o cambias de cuenta, lo restauras aquí.</p><div class="ad-quick"><button class="hb-btn" id="bk-d" type="button">⬇ Descargar copia</button><button class="hb-btn ghost" id="bk-r" type="button">⬆ Restaurar desde archivo</button></div><input type="file" id="bk-f" accept=".json,application/json" hidden><div class="err" id="bk-e"></div>';
    h.appendChild(c);
    $('bk-d').onclick = async () => {
      const j = await adminPost('backup_exportar', {}); if (!j.ok) { if (j.error !== 'cancel') $('bk-e').textContent = errTxt(j); return; }
      const blob = new Blob([JSON.stringify(j)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'nuestro-rincon-copia-' + (hoyCartas() || 'hoy') + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      window.FX && FX.ok(); toast('Copia descargada (' + j.filas + ' filas)');
    };
    $('bk-r').onclick = () => $('bk-f').click();
    $('bk-f').onchange = async () => {
      const f = $('bk-f').files[0]; if (!f) return; let d; try { d = JSON.parse(await f.text()); } catch (e) { $('bk-e').textContent = 'Ese archivo no es una copia válida.'; return; }
      if (!d || !d.hojas) { $('bk-e').textContent = 'Ese archivo no es una copia válida.'; return; }
      const rep = confirm('¿Reemplazar lo que hay en las hojas de la copia?\n\nAceptar = REEMPLAZAR (pisa los datos actuales)\nCancelar = solo rellenar las hojas que estén vacías');
      const j = await adminPost('backup_restaurar', { hojas: d.hojas, modo: rep ? 'reemplazar' : 'vacias' });
      if (j.ok) { window.FX && FX.ok(); toast('Restauradas: ' + (j.restauradas.length ? j.restauradas.join(', ') : 'ninguna') + (j.saltadas && j.saltadas.length ? ' · omitidas (ya tenían datos): ' + j.saltadas.join(', ') : '')); await load(); } else if (j.error !== 'cancel') $('bk-e').textContent = errTxt(j);
    };
  }
  /* --- Página "Nuestro año" (resumen del 31/12) --- */
  async function vResumen() {
    const w = W(), t0 = todayStr(), y0 = t0.slice(0, 4), y = P.get('anio') || (Number(y0) - 1 >= 2026 ? (t0.slice(5) === '12-31' ? y0 : String(Number(y0) - 1)) : y0);
    w.innerHTML = '<div class="hb-card"><p class="hb-small">Cargando nuestro año…</p></div>';
    const j = await api('GET', { action: 'resumen_anual', anio: y }).catch(() => null);
    if (cur !== 'resumen') return;
    if (!j || j.ok !== true) { w.innerHTML = '<div class="hb-card"><p>No se pudo cargar. Revisa tu conexión.</p></div>'; return; }
    if (j.pronto) { w.innerHTML = '<div class="hb-card"><h3>✨ Nuestro año ' + esc(y) + '</h3><p>Este resumen se abre el <b>31 de diciembre</b>. Por ahora, sigue coleccionando momentos conmigo. 💖</p></div>'; return; }
    const MES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const big = (n, t) => '<div class="rs-big"><b>' + n + '</b><span>' + t + '</span></div>';
    w.innerHTML = '<div class="hb-card rs-hero"><h3>✨ Nuestro año ' + esc(j.anio) + '</h3><p>Gracias por cada día, mi amor.</p></div><div class="rs-grid">' +
      (j.dias_juntos != null ? big(j.dias_juntos, 'días juntos') : '') + big(j.cartas_abiertas + ' / ' + j.cartas_total, 'cartas abiertas') + big(j.fotos, 'fotos guardadas') + big(j.lugares_total, 'lugares visitados') + big(j.metas_cumplidas.length, 'metas cumplidas') + big(j.respuestas, 'respuestas tuyas') + '</div>' +
      (j.mes_fotos ? '<div class="hb-card"><p>📸 El mes con más recuerdos fue <b>' + MES[Number(j.mes_fotos)] + '</b>.</p></div>' : '') +
      (j.cartas_favoritas.length ? '<div class="hb-card"><h3>♥ Tus cartas favoritas</h3>' + j.cartas_favoritas.map((c) => '<div class="hb-item" style="cursor:default">' + fmtDate(c.fecha) + '<small>' + esc(c.titulo) + '</small></div>').join('') + '</div>' : '') +
      '<div id="rs-lug"></div><div id="rs-fin"></div>' +
      (j.metas_cumplidas.length ? '<div class="hb-card"><h3>🎯 Metas cumplidas</h3>' + j.metas_cumplidas.map((m) => '<p>✔ ' + esc(m) + '</p>').join('') + '</div>' : '') +
      '<div class="hb-card"><p style="text-align:center">Te amo, bebé. Vamos por otro año juntos. 💖</p></div>';
    rsLugares(String(j.anio));
    rsFin(String(j.anio));
    window.FX && FX.ok();
  }

  /* v17 · música ambiente opcional (cartas y fotos) + saludo de bienvenida */
  const AMB_PAGES = ['cartas', 'fotos'];
  function ambienteInit() {
    if (PAGE === 'home' && !window.__saludo) {
      window.__saludo = 1; let ok = false; try { ok = sessionStorage.getItem('hub_saludo') === '1'; } catch (e) {}
      if (!ok) { const once = () => { window.removeEventListener('pointerdown', once, true); try { sessionStorage.setItem('hub_saludo', '1'); } catch (e) {} setTimeout(() => window.FX && FX.saludo && FX.saludo(Number(todayStr().slice(5, 7))), 250); }; window.addEventListener('pointerdown', once, true); }
    }
    if (AMB_PAGES.indexOf(PAGE) < 0 || !prefs().ambiente || prefs().sonido === false || RM) return;
    if ($('hb-amb')) return;
    const b = document.createElement('button'); b.id = 'hb-amb'; b.type = 'button'; b.setAttribute('aria-label', 'Música ambiente'); b.textContent = '🎵'; document.body.appendChild(b);
    const sync = () => { b.classList.toggle('on', FinMus.on); b.textContent = FinMus.on ? '🎶' : '🎵'; };
    b.onclick = (e) => { e.stopPropagation(); if (FinMus.on) FinMus.stop(); else FinMus.start('', 0.32); sync(); };
    const go = (e) => { window.removeEventListener('pointerdown', go, true); if (e.target === b) return; if (!FinMus.on) { FinMus.start('', 0.32); sync(); } };
    window.addEventListener('pointerdown', go, true);
  }

  /* ================= v17 · 🧪 SIMULACIÓN: control de entorno del panel admin ================= */
  function simVista(f, h) {
    return withSim(f, h, () => {
      const t = todayStr(), m = Number(t.slice(5, 7)) - 1, dow = new Date(t + 'T12:00:00').getDay(), L = [];
      const dn = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][dow];
      const dv = prefs().dis === undefined || prefs().dis === 'auto' || prefs().dis === '' ? disSemana() : disActual();
      const night = h != null && (Number(h) >= 21 || Number(h) < 5);
      const fiesta = ['navidad', 'sanvalentin', 'doce'].indexOf(temaAuto()) >= 0;
      L.push(['📅', 'Fecha', dn + ' ' + fmtDate(t) + (h != null ? ' · ' + h + ':00 h' : '')]);
      L.push(['🖼️', 'Diseño de la semana', dv ? dv + ' · ' + DIS[dv - 1][0] : 'Original']);
      L.push(['🎨', 'Tema por fecha', temaAuto() + (fiesta ? ' (tema de fiesta: su paleta gana al diseño)' : ' (se ve la paleta del diseño)') + (night && disSemana() <= 1 ? ' → de noche: medianoche' : '')]);
      L.push(['🗓️', 'Mes', MESES_D[m][1] + ' ' + MESES_D[m][0] + ' — ' + MESES_D[m][3]]);
      L.push(['🎄', 'Calendario de adviento', advVisible(t) ? 'visible para ella' + (t <= advY(t) + '-12-24' ? ' · ventana ' + Number(t.slice(8)) : ' · ya abrió todas') : 'oculto (vuelve el 1 de diciembre de ' + (t > advY(t) + '-12-31' ? Number(advY(t)) + 1 : advY(t)) + ')']);
      L.push(['✨', 'Nuestro año', (t.slice(5) === '12-31' || P_ANIO()) ? 'disponible (resumen de ' + resY() + ')' : 'aún no (se abre el 31 de diciembre)']);
      const c = dispCartas().find((x) => x.fecha === hoyCartas());
      L.push(['💌', 'Carta del día', c ? (c.titulo || 'Para ti') : 'no está en la lista de cartas ya liberadas por el servidor']);
      const n = upcoming(40).filter((a) => a.dias <= 14).slice(0, 4);
      L.push(['📌', 'Próximas fechas (14 días)', n.length ? n.map((a) => a.titulo + ' ' + cuando(a.dias)).join(' · ') : 'ninguna']);
      const p = nextAnniv(1)[0]; if (p) L.push(['💍', 'Siguiente aniversario', p.label + ' juntos · ' + fmtDate(p.k) + ' · ' + cuando(p.dias)]);
      L.push(['🌙', 'Modo noche', night ? 'sí (de 9 pm a 5 am)' : 'no']);
      return L.map((r) => '<div class="sim-row"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b><em>' + esc(r[2]) + '</em></div>').join('');
    });
  }
  function adSim(h) {
    const real = (() => { const d = new Date(Date.now() + TZ_OFF); return ymd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); })();
    const cur0 = SIM ? SIM.f : real, hr0 = SIM && SIM.h != null ? Number(SIM.h) : 12;
    const nx = nextAnniv(1)[0], anio = Number(real.slice(0, 4));
    const chips = [['Hoy real', real], ['1 dic', (real > anio + '-12-01' ? anio + 1 : anio) + '-12-01'], ['12 dic', (real > anio + '-12-12' ? anio + 1 : anio) + '-12-12'], ['24 dic', (real > anio + '-12-24' ? anio + 1 : anio) + '-12-24'], ['31 dic', (real > anio + '-12-31' ? anio + 1 : anio) + '-12-31'], ['1 ene', (anio + 1) + '-01-01'], ['14 feb', (real > anio + '-02-14' ? anio + 1 : anio) + '-02-14'], ['Lunes siguiente', ymd(...(() => { const d = new Date(real + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (8 - d.getUTCDay()) % 7 || 7); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]; })())], ['1.º del mes siguiente', (() => { const d = new Date(real + 'T12:00:00Z'); return ymd(d.getUTCFullYear() + (d.getUTCMonth() === 11 ? 1 : 0), (d.getUTCMonth() + 1) % 12, 1); })()]];
    if (nx) chips.push(['Aniversario', nx.k]);
    const mkSel = (id, arr, v) => '<select class="hb-in" id="' + id + '">' + arr.map((x) => '<option value="' + x[0] + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>';
    h.innerHTML = '<div class="hb-card"><h3>🧪 Simulación</h3><p class="hb-small">Cambia la fecha y la hora que ve <b>la web en este dispositivo</b> para ver cómo se verá: diseño de la semana, tema, adviento, aviso de mes, Nuestro año… Caduca sola a las 6 horas. <b>Ella no se ve afectada</b>. El servidor sigue usando la fecha real, así que las cartas que aún no se liberan no aparecerán.</p>' +
      (SIM ? '<div class="sim-on">🟣 Simulando ahora: <b>' + esc(fmtDate(SIM.f)) + '</b> · ' + (SIM.h == null ? 12 : SIM.h) + ':00 h</div>' : '') +
      '<div class="sim-chips">' + chips.map((c, i) => '<button type="button" class="hb-chip sim-chip" data-f="' + c[1] + '">' + esc(c[0]) + '</button>').join('') + '</div>' +
      '<label>Fecha<input class="hb-in" id="sim-f" type="date" value="' + esc(cur0) + '"></label>' +
      '<label>Hora del día' + mkSel('sim-h', [[8, 'Mañana · 8 am'], [12, 'Mediodía · 12 pm'], [16, 'Tarde · 4 pm'], [22, 'Noche · 10 pm'], [3, 'Madrugada · 3 am']], hr0) + '</label>' +
      '<div class="sim-vista" id="sim-v"></div>' +
      '<div class="row"><button class="hb-btn" id="sim-go" type="button">▶ Aplicar y ver la web así</button>' + (SIM ? '<button class="hb-btn ghost" id="sim-off" type="button">⏹ Salir de la simulación</button>' : '') + '</div></div>' +
      '<div class="hb-card"><h3>🎬 Repetir cosas</h3><p class="hb-small">Para volver a ver lo que solo sale una vez.</p><div class="ad-quick">' +
      '<button class="hb-btn ghost" id="sim-intro" type="button">▶ Intro (calendario + animación)</button>' +
      '<button class="hb-btn ghost" id="sim-mes" type="button">🗓️ Aviso de mes nuevo</button>' +
      '<button class="hb-btn ghost" id="sim-sem" type="button">📆 Aviso de semana nueva</button>' +
      '<button class="hb-btn ghost" id="sim-nb" type="button">🔴 Reiniciar insignias</button>' +
      '<button class="hb-btn ghost" id="sim-fin" type="button">💌 Carta de fin de año</button></div></div>' +
      '<div class="hb-card"><h3>🖼️ Forzar un diseño</h3><p class="hb-small">Solo en este dispositivo (igual que en Apariencia).</p>' + mkSel('sim-d', [['auto', 'Cambia cada semana (automático)'], [0, 'Original']].concat(DIS.map((x, i) => [i + 1, (i + 1) + ' · ' + x[0]])), prefs().dis === undefined ? 'auto' : prefs().dis) + '</div>' +
      '<div class="hb-card"><h3>🔊 Probar sonidos</h3><div class="sim-snd">' + [['tap', 'Toque'], ['ok', 'Listo'], ['open', 'Abrir'], ['heart', 'Corazón'], ['ventana', 'Ventana adviento'], ['capsula', 'Cápsula'], ['sobre', 'Sobre'], ['saludo', 'Saludo'], ['err', 'Error']].map((x) => '<button type="button" class="hb-chip sim-s" data-s="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></div>';
    const vista = () => { $('sim-v').innerHTML = simVista($('sim-f').value || real, Number($('sim-h').value)); };
    vista(); $('sim-f').onchange = vista; $('sim-h').onchange = vista;
    h.querySelectorAll('.sim-chip').forEach((b) => b.onclick = () => { $('sim-f').value = b.dataset.f; vista(); });
    $('sim-go').onclick = () => { const f = $('sim-f').value; if (!isDate(f)) { toast('Elige una fecha'); return; } if (f === real && Number($('sim-h').value) === 12) { try { localStorage.removeItem('hub_sim'); } catch (e) {} } else { try { localStorage.setItem('hub_sim', JSON.stringify({ f, h: Number($('sim-h').value), t: Date.now() })); } catch (e) {} } location.href = 'index.html'; };
    if ($('sim-off')) $('sim-off').onclick = () => { try { localStorage.removeItem('hub_sim'); } catch (e) {} location.reload(); };
    $('sim-intro').onclick = () => { location.href = 'index.html?intro=1'; };
    $('sim-mes').onclick = () => { const t = todayStr(), y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7)); lsS('mes_visto', m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0')); try { sessionStorage.setItem('hub_visto', '1'); localStorage.setItem('hub_visto', '1'); } catch (e) {} location.href = 'index.html'; };
    $('sim-sem').onclick = () => { lsS('sem_visto', '2000-01-03'); lsS('mes_visto', todayStr().slice(0, 7)); location.href = 'index.html'; };
    $('sim-nb').onclick = () => { try { Object.keys(localStorage).filter((k) => /^hub_(cnt_|adv_vis|rs_vis_)/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) {} toast('Insignias reiniciadas 🔴'); };
    $('sim-fin').onclick = () => { location.href = 'resumen.html'; };
    $('sim-d').onchange = (e) => { setPref('dis', e.target.value); toast('Diseño aplicado'); vista(); };
    h.querySelectorAll('.sim-s').forEach((b) => b.onclick = () => { const f = window.FX && FX[b.dataset.s]; if (f) f(b.dataset.s === 'saludo' ? Number(todayStr().slice(5, 7)) : undefined); });
  }
  function simBanner() {
    if (!SIM || $('hb-sim')) return;
    const b = document.createElement('div'); b.id = 'hb-sim';
    b.innerHTML = '🧪 Simulando <b>' + esc(fmtDate(SIM.f)) + '</b> · ' + (SIM.h == null ? 12 : SIM.h) + ':00 h <button type="button" id="hb-sim-x">Salir</button>';
    document.body.appendChild(b); document.body.classList.add('con-sim');
    $('hb-sim-x').onclick = () => { try { localStorage.removeItem('hub_sim'); } catch (e) {} location.reload(); };
  }

  /* ================= v17 · Fase 1 y 2: insignias en menús, "Hoy", enlaces cruzados, meses y semanas ================= */
  const lsG = (k) => { try { return localStorage.getItem('hub_' + k); } catch (e) { return null; } };
  const lsS = (k, v) => { try { localStorage.setItem('hub_' + k, String(v)); } catch (e) {} };
  const MESES_D = [['Enero', '❄️', '#8ecae6', 'Un año nuevo, juntos'], ['Febrero', '💘', '#ff6b9d', 'El mes del amor'], ['Marzo', '🌷', '#b388eb', 'Todo empieza a florecer'], ['Abril', '🌧️', '#7fb7be', 'Lluvia y abrazos'], ['Mayo', '🌼', '#ffd166', 'Flores y días largos'], ['Junio', '☀️', '#ffb347', 'Llega el verano'], ['Julio', '🏖️', '#4cc9f0', 'Días de sol'], ['Agosto', '🌻', '#f4a261', 'Girasoles y calor'], ['Septiembre', '🍂', '#e07a5f', 'Se acerca la temporada linda'], ['Octubre', '🎃', '#f77f00', 'Noches de manta y café'], ['Noviembre', '🕯️', '#c08497', 'Ya huele a Navidad'], ['Diciembre', '🎄', '#e63946', 'El mes más lindo']];
  function aplicarMes(h) { const m = Number(todayStr().slice(5, 7)) - 1, d = MESES_D[m]; h.dataset.mes = String(m + 1).padStart(2, '0'); h.style.setProperty('--mes', d[2]); h.style.setProperty('--mes-e', '"' + d[1] + '"'); }
  const DIA_FRASE = ['Domingo de calma, de mantita y de ti', 'Lunes: arrancamos la semana juntos', 'Martes de ánimo para los dos', 'Mitad de semana, ya falta menos', 'Jueves: casi, casi', 'Viernes de ganas de verte', 'Sábado para nosotros'];
  function semanaTxt() {
    const t = todayStr(), dow = new Date(t + 'T12:00:00').getDay(); let s = DIA_FRASE[dow];
    if (isDate(D.fecha_inicio)) { const d = daysBetween(D.fecha_inicio, t); if (d >= 0) s += ' · semana ' + (Math.floor(d / 7) + 1) + ' juntos'; }
    return esc(s);
  }
  function semanaCard() {
    const n = upcoming(30).filter((a) => a.dias <= 6);
    if (!n.length) return '';
    return '<div class="hb-card sem-card"><h3>🗓️ Esta semana</h3>' + n.map((a) => '<p><b>' + esc(a.titulo) + '</b> · ' + cuando(a.dias) + '</p>').join('') + '</div>';
  }
  /* insignias: qué hay de nuevo en cada sección (se comparten entre pestañas con localStorage) */
  function cntBase(k, actual) { const v = lsG('cnt_' + k); if (v === null) { lsS('cnt_' + k, actual); return actual; } return Number(v) || 0; }
  function resY() { const t0 = todayStr(), y0 = t0.slice(0, 4); return t0.slice(5) === '12-31' ? y0 : String(Number(y0) - 1); }
  function badges() {
    const b = {}, t = todayStr();
    try {
      const hoy = hoyCartas();
      if (dispCartas().some((x) => x.fecha === hoy)) { let v = false; try { v = localStorage.getItem('carta_vista_' + hoy) === '1'; } catch (e) {} if (!v) b.cartas = 1; }
      if (FN().adviento && advVisible(t) && t <= advY(t) + '-12-24' && lsG('adv_vis') !== t) b.adviento = 1;
      const nf = photos().length, bf = cntBase('fotos', nf); if (nf > bf) b.fotos = nf - bf;
      const nl = D.lugares.length, bl = cntBase('lugares', nl); if (nl > bl) b.lugares = nl - bl;
      const nc = (D.capsulas || []).filter((c) => daysTo(c.abre) <= 0).length, bc = cntBase('capsulas', nc); if (nc > bc) b.capsulas = nc - bc;
      if (P_ANIO() || t.slice(5) === '12-31') { if (lsG('rs_vis_' + resY()) !== '1' && (t.slice(5, 7) === '01' || t.slice(5) === '12-31')) b.resumen = 1; }
    } catch (e) {}
    return b;
  }
  const nbCache = { t: 0, v: {} };
  function nbGet() { const n = Date.now(); if (n - nbCache.t > 400) { nbCache.v = badges(); nbCache.t = n; try { lsS('nb', JSON.stringify({ d: todayStr(), v: nbCache.v })); } catch (e) {} } return nbCache.v; }
  function nbHtml(id) { const n = nbGet()[id]; return n ? '<em class="nb' + (n > 1 ? '' : ' dot') + '" aria-label="Novedad">' + (n > 1 ? n : '') + '</em>' : ''; }
  function nbOtros(excl) { const v = nbGet(); return Object.keys(v).some((k) => excl.indexOf(k) < 0 && v[k]); }
  function marcarVisita(p) {
    const t = todayStr();
    if (p === 'fotos') lsS('cnt_fotos', photos().length);
    else if (p === 'lugares') lsS('cnt_lugares', D.lugares.length);
    else if (p === 'capsulas') lsS('cnt_capsulas', (D.capsulas || []).filter((c) => daysTo(c.abre) <= 0).length);
    else if (p === 'adviento') lsS('adv_vis', t);
    else if (p === 'resumen') lsS('rs_vis_' + resY(), '1');
    else return;
    refrescaInsignias();
  }
  function refrescaInsignias() { nbCache.t = 0; try { if ($('hb-nav')) buildNav(); if ($('hb-tabbar')) buildTabbar(); } catch (e) {} }
  window.addEventListener('storage', (e) => { if (e.key && (e.key.indexOf('hub_') === 0 || e.key.indexOf('carta_vista_') === 0)) { refrescaInsignias(); if (PAGE === 'home' && !$('hb-modal').classList.contains('on')) { try { rerender(); } catch (x) {} } } });
  /* tira "Hoy" con accesos directos */
  function hoyStrip() {
    const t = todayStr(), ch = [], b = nbGet();
    const add = (go, ico, txt, nb) => ch.push('<button type="button" class="hoy-chip" data-go="' + go + '"><span aria-hidden="true">' + ico + '</span>' + esc(txt) + (nb ? '<em class="nb dot"></em>' : '') + '</button>');
    const tc = dispCartas().find((x) => x.fecha === hoyCartas()); if (tc) add('cartas', '💌', 'Carta de hoy', b.cartas);
    if (FN().adviento && advVisible(t) && t <= advY(t) + '-12-24') add('adviento', '🎄', 'Ventana ' + Number(t.slice(8)), b.adviento);
    const nx = upcoming(1)[0]; if (nx && nx.dias <= 14) add('fechas', '📅', nx.titulo + ' ' + cuando(nx.dias), 0);
    if ((D.capsulas || []).some((c) => daysTo(c.abre) <= 0)) add('capsulas', '📮', 'Cápsula lista', b.capsulas);
    if (b.fotos) add('fotos', '🖼️', b.fotos + ' foto' + (b.fotos > 1 ? 's' : '') + ' nueva' + (b.fotos > 1 ? 's' : ''), 1);
    if (b.resumen) add('resumen', '✨', 'Nuestro año', 1);
    return ch.length ? '<div class="hoy-strip" aria-label="Lo que hay hoy">' + ch.join('') + '</div>' : '';
  }
  /* cambio de mes y de semana: saludo + resumen de lo que pasó */
  function mesCambio() {
    if (PAGE !== 'home') return;
    let yaVisto = false; try { yaVisto = localStorage.getItem('hub_visto') === '1'; } catch (e) {}
    if (!yaVisto || $('hb-modal').classList.contains('on') || $('hb-letter').classList.contains('on') || ($('intro-cal') && !$('intro-cal').classList.contains('gone'))) return;
    const t = todayStr(), ym = t.slice(0, 7), m = Number(t.slice(5, 7)) - 1, d = MESES_D[m];
    if (lsG('mes_visto') !== ym) {
      const prev = lsG('mes_visto'); lsS('mes_visto', ym);
      if (prev) {
        const y = Number(t.slice(0, 4)), pm = m === 0 ? 12 : m, py = m === 0 ? y - 1 : y, pk = py + '-' + String(pm).padStart(2, '0'), pn = MESES_D[pm - 1][0].toLowerCase();
        const fotos = photos().filter((p) => String(p.fecha || '').slice(0, 7) === pk).length;
        let cartas = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('carta_vista_' + pk) === 0) cartas++; } } catch (e) {}
        const lug = new Set(); D.lugares.forEach((l) => (l.fechas || []).forEach((f) => { if (String(f).slice(0, 7) === pk) lug.add(l.id); }));
        const prox = upcoming(40).filter((a) => a.k.slice(0, 7) === ym).slice(0, 4);
        const li = [];
        if (fotos) li.push('🖼️ <b>' + fotos + '</b> foto' + (fotos > 1 ? 's' : '') + ' de ' + pn);
        if (cartas) li.push('💌 <b>' + cartas + '</b> carta' + (cartas > 1 ? 's' : '') + ' leída' + (cartas > 1 ? 's' : '') + ' en ' + pn);
        if (lug.size) li.push('📍 <b>' + lug.size + '</b> lugar' + (lug.size > 1 ? 'es' : '') + ' visitado' + (lug.size > 1 ? 's' : ''));
        modal('<div class="mes-hero" style="--mes:' + d[2] + '"><div class="mes-e">' + d[1] + '</div><h3>Bienvenida a ' + d[0].toLowerCase() + '</h3><p>' + esc(d[3]) + (m === 0 ? ' (y empieza un año nuevo)' : '') + '</p></div>' + (li.length ? '<p class="hb-small">Así nos fue en ' + pn + ':</p><ul class="mes-li">' + li.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '') + (prox.length ? '<p class="hb-small">Lo que viene en ' + d[0].toLowerCase() + ':</p><ul class="mes-li">' + prox.map((a) => '<li>📅 <b>' + esc(a.titulo) + '</b> · ' + fmtDate(a.k) + '</li>').join('') + '</ul>' : '') + '<div class="row"><button class="hb-btn" id="mes-ok" type="button">Entrar a ' + d[0].toLowerCase() + ' 💖</button></div>', 'mes-box');
        $('mes-ok').onclick = () => { closeModal(); window.FX && FX.ok(); };
        window.FX && FX.open && FX.open();
        return;
      }
    }
    const dow = new Date(t + 'T12:00:00').getDay(), lunes = new Date(new Date(t + 'T12:00:00').getTime() - ((dow + 6) % 7) * 86400000).toISOString().slice(0, 10);
    if (lsG('sem_visto') !== lunes) { const prev = lsG('sem_visto'); lsS('sem_visto', lunes); if (prev) { const n = upcoming(30).filter((a) => a.dias <= 6).length; toast('🗓️ Semana nueva · diseño «' + DIS[disSemana() - 1][0] + '»' + (n ? ' · ' + n + (n > 1 ? ' fechas' : ' fecha') + ' por venir' : ' · a disfrutarla juntos') + ' 💖'); } }
  }

  /* ================= v16.9 · Nuestro año: lugares con sus fotos + carta de fin de año ================= */
  function rsLugares(y) {
    const host = $('rs-lug'); if (!host) return;
    const del = photos().filter((p) => String(p.fecha || '').slice(0, 4) === y);
    const por = {}, sin = [];
    del.forEach((p) => { const l = p.lugar_id && lugarById(p.lugar_id); if (l) (por[l.id] = por[l.id] || { l, fs: [] }).fs.push(p); else sin.push(p); });
    const grupos = Object.keys(por).map((k) => por[k]).sort((a, b) => b.fs.length - a.fs.length);
    const lista = []; const bloques = [];
    const bloque = (titulo, sub, fs) => { const ini = lista.length; fs.forEach((p) => lista.push(p)); return '<div class="rs-lugar"><h4>' + titulo + '</h4>' + (sub ? '<p class="hb-small">' + sub + '</p>' : '') + '<div class="rs-fotos">' + fs.map((p, i) => '<button class="hb-ph" type="button" data-i="' + (ini + i) + '" aria-label="Foto ' + esc(p.archivo) + '"><img loading="lazy" decoding="async" alt="" src="' + thumbSrc(p) + '"></button>').join('') + '</div></div>'; };
    grupos.forEach((g) => { const fe = (g.l.fechas || []).filter((f) => String(f).slice(0, 4) === y).map(fmtDate).join(' · '); bloques.push(bloque('📍 ' + esc(g.l.nombre), (fe ? esc(fe) : '') + (g.l.nota ? (fe ? ' — ' : '') + esc(g.l.nota) : ''), g.fs)); });
    if (sin.length) bloques.push(bloque('✨ Otros momentos', 'Fotos de este año sin un lugar asignado.', sin));
    host.innerHTML = '<div class="hb-card"><h3>📍 Lugares y fotos de ' + esc(y) + '</h3>' + (bloques.length ? '<p class="hb-small">' + del.length + ' fotos de este año, ordenadas por el lugar de donde vienen.</p>' + bloques.join('') : '<p>Todavía no hay fotos con fecha de ' + esc(y) + '.</p>') + '</div>';
    host.querySelectorAll('.hb-ph').forEach((b) => { b.querySelector('img').addEventListener('error', () => b.classList.add('bad')); b.addEventListener('click', () => openViewer(lista, Number(b.dataset.i))); });
  }
  /* Música original (sintetizada, sin derechos): pad suave + campanitas de caja de música, lenta, tipo fin de año/Navidad tranquila. */
  const FinMus = (() => {
    let ac = null, master = null, timer = null, au = null, on = false, step = 0, t0 = 0;
    const NOTAS = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880 };
    const ACORDES = [['C4', 'E4', 'G4'], ['A4', 'C5', 'E5'], ['F4', 'A4', 'C5'], ['G4', 'B4', 'D5']].map((a) => a.map((n) => NOTAS[n] / 2));
    const MEL = ['E5', 'G5', 'E5', 'D5', 'C5', 'D5', 'E5', null, 'A4', 'C5', 'E5', 'D5', 'C5', 'A4', 'G4', null, 'A4', 'C5', 'A4', 'G4', 'F4', 'G4', 'A4', null, 'B4', 'D5', 'G5', 'E5', 'D5', 'B4', 'C5', null];
    function pad(f, t, d) { [0, 3].forEach((det) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 1.4); g.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.1); }); }
    function bell(f, t) { [[1, 0.11], [2.76, 0.03], [5.4, 0.012]].forEach((p) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * p[0]; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p[1], t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4); o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.5); }); }
    function tick() {
      if (!on || !ac) return; const beat = 0.62;
      while (t0 < ac.currentTime + 1.2) {
        const k = step % 32; if (k % 8 === 0) { const ch = ACORDES[(k / 8) | 0]; ch.forEach((f) => pad(f, t0, beat * 8.4)); pad(ch[0] / 2, t0, beat * 8.4); }
        const m = MEL[k]; if (m) bell(NOTAS[m], t0 + (k % 2 ? 0.02 : 0)); step++; t0 += beat;
      }
    }
    return {
      get on() { return on; },
      start(url, vol) {
        if (on) return; on = true;
        if (url) { try { au = new Audio(url); au.loop = true; au.volume = 0; au.play().catch(() => {}); let v = 0; const tope = vol ? vol * 0.7 : 0.7; const iv = setInterval(() => { v = Math.min(tope, v + 0.05); if (au) au.volume = v; if (v >= tope || !au) clearInterval(iv); }, 200); return; } catch (e) {} }
        try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = ac || new AC(); if (ac.state === 'suspended') ac.resume(); master = ac.createGain(); master.gain.setValueAtTime(0.0001, ac.currentTime); master.gain.linearRampToValueAtTime(vol || 0.9, ac.currentTime + 3); master.connect(ac.destination); step = 0; t0 = ac.currentTime + 0.2; tick(); timer = setInterval(tick, 400); } catch (e) {}
      },
      stop() {
        if (!on) return; on = false; clearInterval(timer); timer = null;
        if (au) { const a = au; au = null; let v = a.volume; const iv = setInterval(() => { v -= 0.08; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 120); }
        if (ac && master) { const m = master; master = null; try { m.gain.cancelScheduledValues(ac.currentTime); m.gain.setValueAtTime(m.gain.value, ac.currentTime); m.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 1.5); } catch (e) {} setTimeout(() => { try { m.disconnect(); } catch (e) {} }, 1800); }
      }
    };
  })();
  async function rsFin(y) {
    const host = $('rs-fin'); if (!host) return;
    let c = null;
    try { c = admin ? await adminPost('fin_leer', { anio: y }) : await api('GET', { action: 'carta_fin', anio: y }); } catch (e) {}
    if (cur !== 'resumen' || !host.isConnected) return;
    const edit = admin ? '<button class="hb-btn ghost" id="fin-ed" type="button">✎ Editar carta de fin de año</button>' : '';
    if (!c || c.ok !== true) { host.innerHTML = ''; return; }
    const lista = admin ? !c.vacia : !c.pronto;
    const aviso = admin ? (c.vacia ? 'Aún no has escrito la carta. Pégala con ✎ Editar.' : c.bloqueado ? 'Bloqueada a mano: ella no la ve.' : 'Ella la verá el ' + fmtDate(c.fecha) + '.') : '';
    if (!lista) {
      host.innerHTML = '<div class="hb-card" style="text-align:center"><h3>💌 Carta de fin de año</h3><p>' + (c.fecha && !c.sin_texto ? 'Se abre el <b>' + esc(fmtDate(c.fecha)) + '</b>.' : 'Muy pronto… 💖') + '</p>' + (aviso ? '<p class="hb-small">' + esc(aviso) + '</p>' : '') + edit + '</div>';
    } else {
      host.innerHTML = '<div class="hb-card" style="text-align:center"><h3>💌 Carta de fin de año</h3><p>Tengo algo que decirte antes de que termine el año…</p><button class="hb-btn" id="fin-ver" type="button">💌 Abrir la carta</button>' + (aviso ? '<p class="hb-small">' + esc(aviso) + '</p>' : '') + (edit ? '<p>' + edit + '</p>' : '') + '</div>';
      $('fin-ver').addEventListener('click', () => finAbrir(c));
    }
    const eb = $('fin-ed'); if (eb) eb.addEventListener('click', () => finEditar(y, c));
  }
  function finEditar(y, c) {
    const m = modal('<h3>✎ Carta de fin de año ' + esc(y) + '</h3><label>Se abre el día<input class="hb-in" id="fe-f" type="date" value="' + esc(c.fecha || y + '-12-31') + '"></label><label>Título<input class="hb-in" id="fe-t" maxlength="120" value="' + esc(c.titulo || 'Carta de fin de año') + '"></label><label>Carta (deja una línea en blanco entre párrafos)<textarea class="hb-in" id="fe-x" rows="12" maxlength="12000" style="width:100%">' + esc(c.texto || '') + '</textarea></label><label>Música propia (enlace https a un .mp3, opcional; vacío = música suave incluida)<input class="hb-in" id="fe-m" type="url" value="' + esc(c.musica || '') + '"></label><label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="fe-b"' + (c.bloqueado ? ' checked' : '') + '> Bloqueada (ella no la ve)</label><div class="err" id="fe-e"></div><div class="row"><button class="hb-btn ghost" id="fe-c" type="button">Cancelar</button><button class="hb-btn" id="fe-g" type="button">Guardar</button></div>');
    $('fe-c').addEventListener('click', closeModal);
    $('fe-g').addEventListener('click', async () => {
      const b = $('fe-g'); b.disabled = true;
      const r = await adminPost('fin_guardar', { anio: y, fecha: $('fe-f').value, titulo: $('fe-t').value, texto: $('fe-x').value, musica: $('fe-m').value.trim(), bloqueado: $('fe-b').checked }).catch(() => null);
      if (r && r.ok === true) { closeModal(); toast('Carta guardada 💌'); rsFin(y); } else { b.disabled = false; $('fe-e').textContent = r && r.error === 'url' ? 'El enlace de música no es válido (debe empezar con https://).' : r && r.error === 'fecha' ? 'Fecha no válida.' : 'No se pudo guardar. Intenta otra vez.'; }
    });
  }
  function finAbrir(c) {
    const ov = document.createElement('div'); ov.className = 'fin-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Carta de fin de año');
    ov.innerHTML = '<button class="fin-x" type="button" aria-label="Cerrar">✕</button><button class="fin-mu" type="button" aria-label="Música">🔊</button><div class="fin-env" id="fin-env" role="button" tabindex="0" aria-label="Abrir el sobre"><div class="fin-back"></div><div class="fin-paper"></div><div class="fin-front"></div><div class="fin-flap"></div><div class="fin-seal">💖</div></div><p class="fin-hint" id="fin-hint">Toca el sobre</p><div class="fin-sheet" id="fin-sheet" hidden><h2></h2><div class="fin-txt" id="fin-txt"></div><button class="hb-btn ghost fin-all" id="fin-all" type="button">Mostrar todo</button></div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    let tms = [], abierta = false;
    const cerrar = () => { tms.forEach((x) => { if (typeof x === 'number') clearTimeout(x); }); FinMus.stop(); ov.remove(); document.body.style.overflow = ''; };
    ov.querySelector('.fin-x').addEventListener('click', cerrar);
    const mu = ov.querySelector('.fin-mu'); mu.addEventListener('click', () => { if (FinMus.on) { FinMus.stop(); mu.textContent = '🔇'; } else { FinMus.start(c.musica); mu.textContent = '🔊'; } });
    const abrir = () => {
      if (abierta) return; abierta = true; FinMus.stop(); setTimeout(() => FinMus.start(c.musica), 1700); window.FX && FX.open && FX.open();
      const env = $('fin-env'); env.classList.add('open'); $('fin-hint').remove();
      tms.push(setTimeout(() => env.classList.add('out'), RM ? 0 : 900));
      tms.push(setTimeout(() => {
        env.style.display = 'none'; const sh = $('fin-sheet'); sh.hidden = false; sh.querySelector('h2').textContent = c.titulo || 'Carta de fin de año';
        const ps = String(c.texto || '').replace(/\r/g, '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean), tx = $('fin-txt');
        const els = ps.map((p) => { const e = document.createElement('p'); e.className = 'fin-p on'; e.innerHTML = '<span class="ft"></span><span class="fr" style="visibility:hidden"></span>'; tx.appendChild(e); return { e, t: e.querySelector('.ft'), r: e.querySelector('.fr'), s: p }; });
        els.forEach((o) => { o.r.textContent = o.s; });
        const all = els.map((o) => o.s).join('');
        const todo = () => { clearInterval(iv); els.forEach((o) => { o.t.textContent = o.s; o.r.textContent = ''; }); const b = $('fin-all'); if (b) b.remove(); };
        let iv = null;
        $('fin-all').addEventListener('click', todo);
        if (RM) { todo(); return; }
        let pi = 0, ci = 0;
        iv = setInterval(() => {
          const o = els[pi]; if (!o) { clearInterval(iv); const b = $('fin-all'); if (b) b.remove(); return; }
          ci = Math.min(o.s.length, ci + 2); o.t.textContent = o.s.slice(0, ci); o.r.textContent = o.s.slice(ci);
          if (ci >= o.s.length) { pi++; ci = 0; }
        }, 22);
        tms.push({ _iv: 1 });
      }, RM ? 0 : 2200));
    };
    $('fin-env').addEventListener('click', abrir); $('fin-env').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
    document.addEventListener('keydown', function esc1(e) { if (!ov.isConnected) { document.removeEventListener('keydown', esc1); return; } if (e.key === 'Escape') { cerrar(); document.removeEventListener('keydown', esc1); } });
  }

  /* ================= v15.6 · Instalar la app y notificaciones al celular (ntfy) ================= */
  let instEv = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instEv = e; });
  const esApp = () => { try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  async function instalarApp() {
    if (esApp()) { toast('Ya estás usando la app instalada 💖'); return; }
    if (instEv) { try { instEv.prompt(); const r = await instEv.userChoice; if (r && r.outcome === 'accepted') toast('¡Instalada! Búscala en tu pantalla de inicio.'); } catch (e) {} instEv = null; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    modal('<h3>📲 Instalar la app</h3><p class="hb-small">' + (ios ? 'En iPhone: abre este sitio en <b>Safari</b>, toca el botón <b>Compartir</b> (cuadro con flecha) y elige <b>“Añadir a pantalla de inicio”</b>.' : 'En Android (Chrome): toca los <b>tres puntos ⋮</b> y elige <b>“Instalar aplicación”</b> o <b>“Añadir a pantalla de inicio”</b>. En computadora: el icono de instalar aparece al final de la barra de direcciones.') + '</p><div class="row"><button class="hb-btn" id="in-x" type="button">Entendido</button></div>');
    $('in-x').onclick = closeModal;
  }
  const LINK_ANDROID = 'https://play.google.com/store/apps/details?id=io.heckel.ntfy', LINK_IOS = 'https://apps.apple.com/app/ntfy/id1625396347';
  /* ================= v17 · Módulos (hub-avisos.js, hub-disp.js, hub-estado.js) ================= */
  const CTX = {
    $: (i) => $(i), esc: (t) => esc(t), modal: (h, cls) => modal(h, cls), closeModal: () => closeModal(), toast: (t, a) => toast(t, a),
    api: (...a) => api(...a), adminPost: (...a) => adminPost(...a), errTxt: (j) => errTxt(j), swH: (...a) => swH(...a),
    D: () => D, saveLocal: () => saveLocal(), FN: () => FN(), load: () => load(), buildNav: () => buildNav(), adBody: () => adBody(),
    instalarApp: () => instalarApp(), esApp: () => esApp(), adminCorreos: () => adminCorreos(), irTab: (t) => irTab(t),
    devLocal: () => devLocal(), devGuardar: (v) => devGuardar(v), devCanjear: (c1) => devCanjear(c1), devAplicar: () => devAplicar(), adminOff: () => adminOff(), nombreDisp: () => nombreDisp(),
    get GRUPOS_L() { return GRUPOS_L; }
  };
  const HBX = window.HBX || {}, noMod = () => ({});
  const AVS = (HBX.avisos || noMod)(CTX), DSP = (HBX.disp || noMod)(CTX), EST = (HBX.estado || noMod)(CTX);
  const avisosPanel = AVS.avisosPanel || (() => toast('No se pudo cargar los avisos. Recarga la página.'));
  const adAvisos = AVS.adAvisos || ((h) => { h.innerHTML = '<p class="hb-small">No se pudo cargar. Recarga la página.</p>'; });
  const adEstado = EST.adEstado || ((h) => { h.innerHTML = '<p class="hb-small">No se pudo cargar. Recarga la página.</p>'; });
  const dispositivos = DSP.dispositivos || ((h) => { h.innerHTML = ''; });

  /* ---------------- Ayuda y arranque ---------------- */
  function showHelp() { const h = $('hb-help'); h.classList.add('on'); h.setAttribute('aria-hidden', 'false'); $('hb-help-ok').focus(); }
  function hideHelp() { const h = $('hb-help'); h.classList.remove('on'); h.setAttribute('aria-hidden', 'true'); try { localStorage.setItem('hub_visto', '1'); } catch (e) {} }

  /* Accesibilidad de diálogos y menú: foco atrapado, foco devuelto y Escape. */
  const DIALOGOS = ['hb-modal', 'hb-help', 'hb-letter', 'hb-viewer'];
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  let lastOutsideFocus = null, dialogsOpen = false;
  const dialogOpen = () => DIALOGOS.map($).find((el) => el && el.classList.contains('on')) || null;
  const focusables = (el) => Array.from(el.querySelectorAll(FOCUSABLE)).filter((x) => x.getClientRects().length && !x.hidden && x.getAttribute('aria-hidden') !== 'true');
  function focusFirst(el) { const f = focusables(el)[0]; if (f) f.focus(); }
  function syncDialogs() {
    const open = dialogOpen();
    if (open) {
      dialogsOpen = true;
      if (!open.contains(document.activeElement)) setTimeout(() => { if (open.classList.contains('on') && !open.contains(document.activeElement)) focusFirst(open); }, 0);
    } else if (dialogsOpen) {
      dialogsOpen = false;
      if (lastOutsideFocus && lastOutsideFocus.isConnected) { try { lastOutsideFocus.focus(); } catch (e) {} }
    }
  }
  function initA11y() {
    document.addEventListener('focusin', (e) => {
      if (!e.target.closest || !e.target.closest('#hb-modal,#hb-help,#hb-letter,#hb-viewer,.hb-nav')) lastOutsideFocus = e.target;
    }, true);
    DIALOGOS.forEach((id) => { const el = $(id); if (el) new MutationObserver(syncDialogs).observe(el, { attributes: true, attributeFilter: ['class'] }); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const open = dialogOpen();
      const nav = $('hb-nav');
      const navTrap = !open && nav && nav.classList.contains('on') && !(navDesktop && navDesktop.matches);
      const box = open || (navTrap ? nav : null);
      if (!box) return;
      const f = focusables(box);
      if (!f.length) { e.preventDefault(); box.focus(); return; }
      const first = f[0], last = f[f.length - 1], active = document.activeElement;
      if (e.shiftKey && (active === first || !box.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !box.contains(active))) { e.preventDefault(); first.focus(); }
    }, true);
  }

  const HUB_HTML = `<a class="skip-link" href="#hb-view">Saltar al contenido</a>
  <div id="hub" class="on">
    <div class="hb-head">
      <button class="hb-ib" id="hb-burger" type="button" aria-label="Menú" aria-expanded="false" aria-controls="hb-nav">☰</button>
      <div class="hb-head-copy"><span class="hb-head-kicker">Nuestro rincón</span><h2 id="hb-title">Inicio</h2></div>
      <a class="hb-ib" id="hb-close" href="index.html" aria-label="Inicio">🏠</a>
    </div>
    <nav class="hb-nav" id="hb-nav" aria-label="Secciones"></nav>
    <div class="hb-scrim" id="hb-scrim"></div>
    <main id="hb-view" tabindex="-1"></main>
  </div>
  <div id="hb-viewer" role="dialog" aria-modal="true" aria-label="Foto" aria-hidden="true"></div>
  <div id="hb-letter" role="dialog" aria-modal="true" aria-label="Carta" aria-hidden="true"></div>
  <div id="hb-modal" role="dialog" aria-modal="true" aria-hidden="true"></div>
  <div id="hb-help" role="dialog" aria-modal="true" aria-label="Ayuda" aria-hidden="true"><div class="hbox">
    <h3>Bienvenida, mi amor</h3>
    <ul>
      <li>☰ <b>El menú</b> (arriba a la izquierda) te lleva a cada sección: lugares, fotos, fechas y cartas.</li>
      <li>🎁 <b>El regalo y el calendario</b> están en su propia página (el botón de arriba a la derecha).</li>
      <li>📍 En <b>Lugares</b> verás dónde hemos estado, en calendario o en mapa.</li>
      <li>🖼️ En <b>Fotos</b> toca una para verla grande y marca con ♥ tus favoritas.</li>
      <li>📅 En <b>Fechas</b> pon tu correo para que te avisemos de cada fecha especial.</li>
    </ul>
    <button class="hb-btn" id="hb-help-ok" type="button">Entendido ❤️</button>
  </div></div>
  <div id="site-block" role="alert" aria-hidden="true">
    <button id="sb-icon" type="button" aria-label="Aviso">⚠️</button>
    <h1 id="sb-title">SITIO EN MANTENIMIENTO</h1>
    <p id="sb-sub">SISTEMA BLOQUEADO, POR FAVOR NO UTILIZAR.</p>
    <p id="sb-msg">Hola preciosa, estoy reparando o añadiendo cosas al sitio; está listo en un momento. TE AMO ❤️</p>
  </div>
  <div id="sb-pass"><form class="box" id="sb-form" autocomplete="off">
    <p id="sb-q">Contraseña</p>
    <input id="sb-key" type="password" inputmode="numeric" autocomplete="off" />
    <div id="sb-err"></div>
    <div class="row"><button type="button" id="sb-no">Cancelar</button><button type="submit" id="sb-ok">Aceptar</button></div>
  </form></div>
  <div id="r12-toast" role="status" aria-live="polite"></div>`;

  function init() {
    document.body.insertAdjacentHTML('beforeend', HUB_HTML);
    applyLook(); buildNav(); buildTabbar(); initA11y(); syncNavA11y();
    const right = $('hb-close');
    if (PAGE === 'home') { right.href = 'regalo.html'; right.textContent = '🎁'; right.setAttribute('aria-label', 'Regalo y calendario'); }
    else { right.href = 'index.html'; right.textContent = '🏠'; right.setAttribute('aria-label', 'Inicio'); }
    document.body.classList.toggle('hb-admin', admin);
    new MutationObserver(queueHydrate).observe($('hub'), { childList: true, subtree: true });
    new MutationObserver(queueHydrate).observe($('hb-viewer'), { childList: true, subtree: true });
    $('hb-burger').addEventListener('click', () => toggleNav(!$('hb-nav').classList.contains('on')));
    $('hb-scrim').addEventListener('click', () => toggleNav(false));
    $('hb-nav').addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a')) toggleNav(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('hb-nav').classList.contains('on') && !$('hb-modal').classList.contains('on')) toggleNav(false); });
    $('hb-help-ok').addEventListener('click', hideHelp);
    $('hb-modal').addEventListener('click', (e) => { if (e.target === $('hb-modal')) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if ($('hb-modal').classList.contains('on')) closeModal(); else if ($('hb-letter').classList.contains('on')) closeCarta(); else if ($('hb-viewer').classList.contains('on')) closeViewer(); else if ($('hb-help').classList.contains('on')) hideHelp(); else if ($('hb-nav').classList.contains('on')) toggleNav(false); }
      else if ($('hb-viewer').classList.contains('on')) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }
    });
    devAplicar();
    render();
    { let hc = false; try { hc = !!localStorage.getItem(LS); } catch (e) {} if (!hc && PAGE !== 'admin') { const vv = view(); if (vv) vv.innerHTML = '<div class="hb-wrap"><div class="hb-skel hero"></div><div class="hb-skel row"></div><div class="hb-skel card"></div><div class="hb-skel card"></div></div>'; } }
    initSiteBlock();
    const first = Promise.all([load(), loadCartas(), loadLista()]);
    let hayCache = false; try { hayCache = !!localStorage.getItem(LS); } catch (e) {}
    const introOn = PAGE === 'home' && $('intro-cal') && !$('intro-cal').classList.contains('gone');
    if (!hayCache && !introOn && window.HBusy) window.HBusy.run('Cargando nuestro rincón…', () => first);
    first.then(() => {   // en reposo: se guardan en el teléfono las últimas cartas para abrirlas al instante
      (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => {
        try {
          const ult = dispCartas().slice(-3).map((x) => x.fecha), cc = cartaCache();
          ult.filter((f) => !cc[f]).forEach((f) => api('GET', { action: 'carta_dia', fecha: f }).then((j) => { if (j && j.ok === true && j.texto) { const c2 = cartaCache(); c2[f] = { titulo: j.titulo, texto: j.texto }; localStorage.setItem('hub_cartas', JSON.stringify(c2)); } }).catch(() => {}));
        } catch (e) {}
      });
    });
    first.then(() => { devAplicar(); devVincularUrl(); applyLook(); buildNav(); if (!pick && !$('hb-modal').classList.contains('on') && !$('hb-letter').classList.contains('on') && !$('hb-viewer').classList.contains('on')) rerender(); buildTabbar(); setTimeout(mesCambio, 2400); ambienteInit(); simBanner(); });
    if (PAGE === 'home') {   // la ayuda de primera vez sale cuando termina la animación de entrada
      let seen = false; try { seen = localStorage.getItem('hub_visto') === '1'; } catch (e) {}
      if (!seen) {
        const intro = $('intro-cal');
        if (!intro || intro.classList.contains('gone')) showHelp();
        else { const mo = new MutationObserver(() => { if (intro.classList.contains('gone')) { mo.disconnect(); setTimeout(showHelp, 300); } }); mo.observe(intro, { attributes: true, attributeFilter: ['class'] }); }
      }
    }
  }
  init();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
})();
