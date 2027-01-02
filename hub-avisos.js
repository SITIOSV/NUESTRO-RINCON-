/* Nuestro Rincón · AVISOS (v17). Módulo de hub.js: qué avisa, a qué hora y por dónde (app de Firebase y/o correo). */
(function () {
  const X = (window.HBX = window.HBX || {});
  X.avisos = function (c) {
    const { $, esc, modal, closeModal, toast, api, adminPost, errTxt, swH } = c;
    const FB_URL = 'https://www.gstatic.com/firebasejs/10.12.2/';
    let fbP = null;
    const cargaScript = (src) => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = () => mal(new Error('carga')); document.head.appendChild(s); });
    const cargarFirebase = () => fbP || (fbP = cargaScript(FB_URL + 'firebase-app-compat.js').then(() => cargaScript(FB_URL + 'firebase-messaging-compat.js')).catch((e) => { fbP = null; throw e; }));
    const pushSoporte = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const pushLocal = () => { try { return JSON.parse(localStorage.getItem('hb_push') || 'null'); } catch (e) { return null; } };
    const pushGuardaLocal = (v) => { try { v ? localStorage.setItem('hb_push', JSON.stringify(v)) : localStorage.removeItem('hb_push'); } catch (e) {} };
    const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

    async function pushActivar(rol) {
      const P = c.D().push; if (!P) return { ok: false, motivo: 'config' };
      if (!pushSoporte()) return { ok: false, motivo: 'soporte' };
      const perm = await Notification.requestPermission(); if (perm !== 'granted') return { ok: false, motivo: 'permiso' };
      try {
        await cargarFirebase();
        if (!firebase.apps.length) firebase.initializeApp(P.web);
        const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('sw.js'));
        await navigator.serviceWorker.ready;
        const token = await firebase.messaging().getToken({ vapidKey: P.vapid, serviceWorkerRegistration: reg });
        if (!token) return { ok: false, motivo: 'token' };
        const j = await api('POST', null, { action: 'push_registrar', token, rol: rol === 'yo' ? 'yo' : 'ella', agente: c.nombreDisp() }, { busy: 'Activando avisos…' });
        if (!j || j.ok !== true) return { ok: false, motivo: j && j.error === 'no_configurado' ? 'config' : 'servidor' };
        pushGuardaLocal({ token, rol: j.rol || rol }); window.FX && FX.ok(); return { ok: true };
      } catch (e) { return { ok: false, motivo: 'error', detalle: String((e && e.message) || e).slice(0, 120) }; }
    }
    async function pushDesactivar() {
      const l = pushLocal();
      try { if (window.firebase && firebase.apps.length) await firebase.messaging().deleteToken(); } catch (e) {}
      if (l && l.token) await api('POST', null, { action: 'push_quitar', token: l.token }, { busy: false }).catch(() => null);
      pushGuardaLocal(null);
    }
    const MOTIVO = { config: 'Los avisos todavía no están configurados.', soporte: ios() ? 'En iPhone los avisos solo funcionan con la app instalada en la pantalla de inicio (Safari → Compartir → Añadir a pantalla de inicio) y con iOS 16.4 o superior. Ábrela desde ese ícono y vuelve a intentar.' : 'Este navegador no permite avisos. Prueba con Chrome, o instala la app.', permiso: 'Los avisos están bloqueados. Actívalos en los ajustes del navegador (candado junto a la dirección → Notificaciones → Permitir) y vuelve a intentar.', token: 'No se pudo obtener el permiso de Firebase. Intenta de nuevo.', servidor: 'El servidor no pudo guardar este celular. Intenta de nuevo en un momento.', error: 'No se pudo activar' };

    /* ---- Ventana para cada persona: activar los avisos en SU celular ---- */
    function pushPanel() {
      const l = pushLocal(), dv = c.devLocal(), on = !!(l && l.token) && ('Notification' in window ? Notification.permission !== 'denied' : false), rolSel = (l && l.rol) || (dv && dv.rol) || 'ella';
      modal('<h3>🔔 Avisos en este celular</h3><p class="hb-small">Te aviso cuando haya carta nueva, ventana de adviento o fecha especial, aunque tengas el celular bloqueado, directo a esta app. 💖</p>' +
        '<p class="hb-small"><b>' + (on ? '✅ Los avisos están activados en este celular (' + (l.rol === 'yo' ? 'tuyo' : 'de ella') + ').' : 'Todavía no están activados en este celular.') + '</b></p>' +
        (on || dv ? '' : '<p class="hb-small">¿De quién es este celular?</p><div class="ad-quick"><button type="button" class="hb-btn' + (rolSel === 'ella' ? '' : ' ghost') + '" id="pp-r1">💖 De ella</button><button type="button" class="hb-btn' + (rolSel === 'yo' ? '' : ' ghost') + '" id="pp-r2">🙋 Mío</button></div>') +
        (c.esApp() || !ios() ? '' : '<p class="hb-small">⚠️ En iPhone primero instala la app en la pantalla de inicio y ábrela desde ahí.</p>') +
        '<div class="ad-quick">' + (on ? '<button class="hb-btn ghost" id="pp-off" type="button">🔕 Desactivar aquí</button>' : '<button class="hb-btn" id="pp-on" type="button">🔔 Activar avisos</button>') + '<button class="hb-btn ghost" id="pp-in" type="button">📲 Instalar la app</button></div><div class="err" id="pp-e"></div><div class="row"><button class="hb-btn" id="pp-x" type="button">Cerrar</button></div>');
      let rol = dv ? dv.rol : rolSel; const sel = (r) => { rol = r; if ($('pp-r1')) { $('pp-r1').classList.toggle('ghost', r !== 'ella'); $('pp-r2').classList.toggle('ghost', r !== 'yo'); } };
      if ($('pp-r1')) { $('pp-r1').onclick = () => sel('ella'); $('pp-r2').onclick = () => sel('yo'); }
      $('pp-x').onclick = closeModal; $('pp-in').onclick = () => { closeModal(); c.instalarApp(); };
      if ($('pp-on')) $('pp-on').onclick = async () => { $('pp-e').textContent = ''; const r = await pushActivar(rol); if (r.ok) { toast('¡Listo! Avisos activados 💖'); pushPanel(); } else $('pp-e').textContent = (MOTIVO[r.motivo] || 'No se pudo activar') + (r.detalle ? ' (' + r.detalle + ')' : ''); };
      if ($('pp-off')) $('pp-off').onclick = async () => { await pushDesactivar(); toast('Avisos desactivados en este celular'); pushPanel(); };
    }
    function avisosPanel() {
      if (c.D().push) return pushPanel();
      modal('<h3>🔔 Avisos en este celular</h3><p class="hb-small">Todavía no están activados. Cuando lo estén, aquí podrás encenderlos en un toque. 💖</p><div class="row"><button class="hb-btn" id="pp-x" type="button">Cerrar</button></div>'); $('pp-x').onclick = closeModal;
    }

    /* ---- Panel de administración: pestaña «Avisos» ---- */
    const TIPOS = { carta: ['💌', 'Carta del día', 'A ella, a la hora elegida'], adviento: ['🎄', 'Ventana de adviento', 'A ella, del 1 al 24 de diciembre'], fechas: ['📅', 'Fechas y aniversarios', 'Según «avisar a» de cada fecha'], respuesta: ['💬', 'Cuando ella te responde', 'A ti'], anual: ['✨', 'Nuestro año (31/12)', 'A los dos'] };
    const horaTxt = (h) => (h % 12 || 12) + ':00 ' + (h < 12 ? 'a. m.' : 'p. m.');
    async function adAvisos(host) {
      host.innerHTML = '<p class="hb-small">Cargando…</p>';
      const N = await adminPost('notif_leer', {}); if (!host.isConnected) return;
      if (!N.ok) { host.innerHTML = '<div class="hb-card"><p class="hb-small">' + esc(N.error === 'cancel' ? 'Necesito la contraseña para mostrar esto.' : errTxt(N) || 'No se pudo leer.') + '</p><button class="hb-btn" id="av-r" type="button">Reintentar</button></div>'; $('av-r').onclick = () => adAvisos(host); return; }
      const cfgSet = async (data) => { const j = await adminPost('config_guardar', data); if (j.ok) { Object.assign(c.D(), data); c.saveLocal(); window.FX && FX.ok(); dr(); } return j; };
      const save = async (data) => { const j = await adminPost('notif_guardar', data); if (j.ok) { Object.assign(N, j); window.FX && FX.ok(); dr(); } else if (j.error !== 'cancel') $('av-e') && ($('av-e').textContent = errTxt(j)); return j; };
      const dr = () => {
        const P = N.push || { dispositivos: { yo: 0, ella: 0 } }, cfg = c.D(), ok = (b) => (b ? '✅' : '⬜');
        host.innerHTML =
          '<div class="hb-card"><h3>🔔 Avisos</h3><p class="hb-small">Elige <b>qué</b> te avisa y <b>por dónde</b>. Todo llega a la misma hora.</p>' +
          '<label>Hora de los avisos (El Salvador)<select class="hb-in" id="av-h">' + Array.from({ length: 24 }, (_, h) => '<option value="' + h + '"' + (N.hora === h ? ' selected' : '') + '>' + horaTxt(h) + '</option>').join('') + '</select></label>' +
          '<div class="av-head"><span></span><span>📱 App</span><span>✉️ Correo</span></div>' +
          Object.keys(TIPOS).map((k) => '<div class="av-row"><div class="av-n">' + TIPOS[k][0] + ' ' + TIPOS[k][1] + '<small>' + TIPOS[k][2] + '</small></div>' +
            '<button type="button" class="av-ch' + (N.app[k] ? ' on' : '') + '" data-t="' + k + '" data-c="app" role="switch" aria-checked="' + !!N.app[k] + '" aria-label="' + TIPOS[k][1] + ' por la app">' + (N.app[k] ? 'SÍ' : 'NO') + '</button>' +
            '<button type="button" class="av-ch' + (N.correo[k] ? ' on' : '') + '" data-t="' + k + '" data-c="correo" role="switch" aria-checked="' + !!N.correo[k] + '" aria-label="' + TIPOS[k][1] + ' por correo">' + (N.correo[k] ? 'SÍ' : 'NO') + '</button></div>').join('') +
          (!P.listo ? '<p class="hb-small">📱 La app todavía no está lista: configúrala en la tarjeta de Firebase, más abajo.</p>' : '') +
          (!N.correos.yo && !N.correos.ella ? '<p class="hb-small">✉️ No hay correos guardados: guárdalos en <b>Personas → Administrar correos</b>.</p>' : '') +
          '<div class="err" id="av-e"></div></div>' +
          '<div class="hb-card"><h3>✉️ Detalles del correo</h3>' +
          '<label>La carta por correo va a<select class="hb-in" id="av-ca">' + [['ella', 'Ella'], ['yo', 'Yo'], ['ambos', 'Los dos']].map((o) => '<option value="' + o[0] + '"' + (N.carta_correo_a === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
          '<label>Estilo de los correos<select class="hb-in" id="av-ct">' + [['oscuro', 'Oscuro'], ['claro', 'Claro'], ['auto', 'Automático']].map((o) => '<option value="' + o[0] + '"' + ((cfg.correo_tema || 'oscuro') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
          swH('av-an', !!cfg.aniversarios_correo, '🎂 Incluir aniversarios mensuales', cfg.aniversarios_correo ? 'SÍ: «1 mes juntos», «2 meses juntos»…' : 'NO: solo las fechas que tú guardes') +
          '<div class="ad-quick"><button class="hb-btn ghost" id="av-pc" type="button">✉ Enviarme la carta de hoy</button><button class="hb-btn ghost" id="av-co" type="button">📬 Administrar correos</button></div></div>' +
          '<div class="hb-card" id="av-fb"></div><div class="hb-card" id="av-fr"></div>' +
          '<div class="hb-card"><details><summary class="hb-small" style="cursor:pointer"><b>✍️ Mensajes personalizados de la app</b></summary><p class="hb-small">Puedes usar {titulo}, {dia}, {cuando} y {fecha}. Déjalo vacío para usar el de siempre.</p>' +
          '<label>Carta del día<input class="hb-in" id="av-tc" maxlength="200" placeholder="' + esc(N.defecto.carta) + '" value="' + esc(N.txt_carta) + '"></label><label>Adviento<input class="hb-in" id="av-ta" maxlength="200" placeholder="' + esc(N.defecto.adviento) + '" value="' + esc(N.txt_adviento) + '"></label><label>Fechas<input class="hb-in" id="av-tf" maxlength="200" placeholder="' + esc(N.defecto.fechas) + '" value="' + esc(N.txt_fechas) + '"></label>' +
          '<div class="ad-quick"><button class="hb-btn" id="av-tg" type="button">Guardar mensajes</button></div></details></div>';
        $('av-h').onchange = () => save({ hora: Number($('av-h').value) });
        host.querySelectorAll('.av-ch').forEach((b) => b.addEventListener('click', () => { const t = b.dataset.t, canal = b.dataset.c; save({ [canal]: { [t]: !N[canal][t] } }); }));
        $('av-ca').onchange = () => save({ carta_correo_a: $('av-ca').value }); $('av-ct').onchange = () => cfgSet({ correo_tema: $('av-ct').value });
        $('av-an').onclick = () => cfgSet({ aniversarios_correo: !cfg.aniversarios_correo });
        $('av-tg').onclick = () => save({ txt_carta: $('av-tc').value.trim(), txt_adviento: $('av-ta').value.trim(), txt_fechas: $('av-tf').value.trim() });
        $('av-co').onclick = () => c.adminCorreos();
        $('av-pc').onclick = async () => { const j = await adminPost('carta_correo_prueba', { rol: 'yo' }); if (j.ok) toast('✉ Prueba enviada. Revisa tu bandeja.'); else if (j.error !== 'cancel') $('av-e').textContent = j.error === 'sin-correos' ? 'Falta guardar tu correo (Administrar correos).' : j.error === 'vacia' ? 'No hay carta escrita para hoy.' : errTxt(j); };
        adFirebase($('av-fb'), N, dr); adFirebaseRapido($('av-fr'));
      };
      dr();
    }
    /* Tarjeta «Firebase rápido»: ¿funciona? + botón para migrar / sincronizar las cartas */
    async function sondaFirebase() {   // lo que ve la web pública: reglas publicadas, índice y carta de hoy
      const C = window.NR_FIREBASE_CONFIG, r = { cfg: !!(C && C.projectId && C.apiKey && !/TU_/.test(C.apiKey)), indice: 0, carta: 0 };
      if (!r.cfg) return r;
      const base = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(C.projectId) + '/databases/(default)/documents/', k = '?key=' + encodeURIComponent(C.apiKey);
      const hoy = new Date(Date.now() - 6 * 3600 * 1000).toISOString().slice(0, 10);
      const get = (p) => fetch(base + p + k, { cache: 'no-store', credentials: 'omit' }).then((x) => x.status).catch(() => -1);
      r.indice = await get('indice/cartas'); r.carta = await get('cartas/' + hoy); r.hoy = hoy;
      return r;
    }
    async function adFirebaseRapido(card) {
      if (!card) return;
      const cab = '<h3>☁️ Firebase: cartas rápidas y «visto»</h3>';
      card.innerHTML = cab + '<p class="hb-small">Revisando Firebase…</p>';
      const [F, W] = await Promise.all([adminPost('fb_estado', {}), sondaFirebase()]); if (!card.isConnected) return;
      if (!F.ok) { card.innerHTML = cab + '<p class="hb-small">' + esc(F.error === 'cancel' ? 'Necesito la contraseña para mostrar esto.' : errTxt(F) || 'No se pudo leer.') + '</p><div class="ad-quick"><button class="hb-btn" id="fr-r" type="button">Reintentar</button></div>'; $('fr-r').onclick = () => adFirebaseRapido(card); return; }
      const est = F.firestore.estado, ic = (b) => (b ? '✅' : '⬜');
      const MSG = { ok: 'Conectado', sin_cuenta: 'Falta la cuenta de servicio (tarjeta de arriba)', sin_base: 'Falta crear la base de datos: Firebase → Firestore Database → Crear base de datos', sin_permiso: 'Google no dejó entrar: revisa que la API de Firestore esté habilitada', error: 'No se pudo conectar' };
      const alDia = est === 'ok' && F.copiadas === F.esperadas && F.indice && F.indice.dia === F.hoy && F.hub && F.hub.dia === F.hoy && F.adv && F.adv.dia === F.hoy;
      const web = W.cfg && W.indice === 200 && (W.carta === 200 || W.carta === 404);
      const titulo = alDia && web ? '✅ Firebase funciona y está al día' : est === 'ok' ? '⚠️ Conectado, pero falta copiar las cartas o publicar las reglas' : '❌ ' + (MSG[est] || MSG.error);
      const cuando = F.sync && F.sync.t ? F.sync.t.slice(0, 16).replace('T', ' ') : 'nunca';
      card.innerHTML = cab + '<p><b>' + titulo + '</b></p><div class="hb-list">' +
        '<div class="hb-item" style="cursor:default">' + ic(est === 'ok') + ' Conexión de Apps Script con Firestore<small>' + esc(MSG[est] || '') + (F.firestore.detalle ? ' · ' + esc(F.firestore.detalle) : '') + (F.proyecto ? ' · proyecto ' + esc(F.proyecto) : '') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">' + ic(est === 'ok' && F.copiadas === F.esperadas) + ' Cartas copiadas<small>' + (F.copiadas === null ? '—' : F.copiadas) + ' en Firebase · ' + F.esperadas + ' en la hoja (sin las bloqueadas)</small></div>' +
        '<div class="hb-item" style="cursor:default">' + ic(F.indice && F.indice.dia === F.hoy) + ' Índice de hoy<small>' + (F.indice ? 'actualizado el ' + esc(F.indice.dia) + ' · ' + F.indice.disponibles + ' disponibles' : 'sin crear todavía') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">' + ic(F.hub && F.hub.dia === F.hoy) + ' Datos del sitio (lugares, fotos, fechas, metas…)<small>' + (F.hub ? 'copiados ' + esc(String(F.hub.t || F.hub.dia).slice(0, 16).replace('T', ' ')) + ' · ' + F.hub.kb + ' KB' : 'sin copiar todavía: pulsa «Migrar»') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">' + ic(F.adv && F.adv.dia === F.hoy) + ' Calendario de adviento<small>' + (F.adv ? 'actualizado el ' + esc(F.adv.dia) : 'sin copiar todavía: pulsa «Migrar»') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">' + ic(web) + ' Lectura desde la web (reglas)<small>' + (!W.cfg ? 'falta firebase-config.js' : W.indice === 200 ? 'la web puede leer el índice' + (W.carta === 200 ? ' y la carta de hoy' : W.carta === 404 ? ' (la carta de hoy aún no está copiada)' : '') : W.indice === 403 ? 'las reglas no están publicadas (Firestore → Reglas → pega firestore.rules → Publicar)' : W.indice === 404 ? 'todavía no hay índice: pulsa «Migrar»' : 'sin respuesta (' + W.indice + ')') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">' + ic(F.trigger) + ' Copia automática diaria<small>' + (F.trigger ? 'se actualiza sola a las 12:05 a. m.' : 'no programada: pulsa «Migrar»') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">👀 Vistas guardadas en Firebase<small>' + (F.vistas || 0) + ' · última copia de cartas: ' + esc(cuando) + '</small></div></div>' +
        '<div class="ad-quick"><button class="hb-btn" id="fr-m" type="button">☁️ Migrar / sincronizar ahora</button><button class="hb-btn ghost" id="fr-r" type="button">🔄 Revisar</button></div><div class="err" id="fr-e"></div>';
      $('fr-r').onclick = () => adFirebaseRapido(card);
      $('fr-m').onclick = async () => {
        $('fr-e').textContent = ''; const j = await adminPost('fb_sync', {});
        if (j.ok) { window.FX && FX.ok(); toast('☁️ Listo: cartas, datos del sitio y adviento copiados'); adFirebaseRapido(card); }
        else if (j.error !== 'cancel' && !j._avisado) $('fr-e').textContent = j.detalle || errTxt(j);
      };
    }
    /* Tarjeta de Firebase: estado, configuración y pruebas */
    function adFirebase(card, N, alCambiar) {
      const P = N.push || { dispositivos: { yo: 0, ella: 0 } }, ok = (b) => (b ? '✅' : '⬜');
      card.innerHTML = '<h3>📱 App instalada (Firebase)</h3><p class="hb-small">Los avisos llegan directo a la app instalada, con el celular bloqueado. Gratis. Estado: <b>' + (P.listo ? 'listo ✅' : 'falta configurar') + '</b>.</p>' +
        '<div class="hb-item" style="cursor:default">' + ok(P.web) + ' Configuración web · ' + ok(P.vapid) + ' Clave Web Push · ' + ok(P.sa) + ' Cuenta de servicio<small>' + (P.proyecto ? 'Proyecto: ' + esc(P.proyecto) : 'Sin proyecto todavía') + ' · Celulares activados: ella ' + (P.dispositivos.ella || 0) + ', tú ' + (P.dispositivos.yo || 0) + '</small></div>' +
        '<div class="ad-quick"><button class="hb-btn" id="fb-me" type="button">🔔 Activar en ESTE celular</button><button class="hb-btn ghost" id="fb-pe" type="button">Probar en el de ella</button><button class="hb-btn ghost" id="fb-py" type="button">Probar en el mío</button></div><div class="err" id="fb-e"></div>' +
        '<details' + (P.listo ? '' : ' open') + '><summary class="hb-small" style="cursor:pointer;margin:.5rem 0"><b>⚙️ Configurar Firebase</b> (pide la contraseña principal)</summary>' +
        '<p class="hb-small">1) Firebase → Configuración del proyecto → <b>Tus apps</b> → app web → copia el bloque <code>firebaseConfig</code> y pégalo aquí.</p><label>Configuración web<textarea class="hb-in" id="fb-w" rows="4" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, projectId: &quot;…&quot;, … }"></textarea></label>' +
        '<p class="hb-small">2) Cloud Messaging → <b>Certificados push web</b> → «Generar par de claves» y pega la clave pública.</p><label>Clave Web Push (VAPID)<input class="hb-in" id="fb-v" autocomplete="off" placeholder="B…"></label>' +
        '<p class="hb-small">3) Cuentas de servicio → «Generar nueva clave privada» y pega TODO el contenido del archivo .json. Se guarda solo en Apps Script, nunca en la hoja.</p><label>Cuenta de servicio (JSON)<textarea class="hb-in" id="fb-s" rows="4" autocomplete="off" placeholder="{ &quot;type&quot;: &quot;service_account&quot;, … }"></textarea></label>' +
        '<div class="ad-quick"><button class="hb-btn" id="fb-g" type="button">Guardar configuración</button>' + (P.web || P.sa ? '<button class="hb-btn ghost" id="fb-b" type="button">Borrar configuración</button>' : '') + '</div></details>';
      const err = (m) => { $('fb-e').textContent = m || ''; };
      const refrescaHub = async () => { const h = await api('GET', { action: 'hub' }).catch(() => null); if (h && h.ok) { c.D().push = h.push || null; c.saveLocal(); } };
      $('fb-g').onclick = async () => {
        const d = { web: $('fb-w').value, vapid: $('fb-v').value, sa: $('fb-s').value }; if (!d.web.trim() && !d.vapid.trim() && !d.sa.trim()) { err('Pega al menos uno de los tres datos.'); return; }
        err(''); const j = await adminPost('push_guardar', d);
        if (j.ok) { Object.assign(N, { push: j.push }); window.FX && FX.ok(); toast('Configuración guardada ✓'); await refrescaHub(); alCambiar(); } else if (j.error !== 'cancel' && !j._avisado) err(j.detalle || errTxt(j));
      };
      if ($('fb-b')) $('fb-b').onclick = async () => { if (!confirm('Se borra la configuración de Firebase y los celulares ya no recibirán avisos de la app. ¿Seguir?')) return; const j = await adminPost('push_borrar', {}); if (j.ok) { Object.assign(N, { push: j.push }); c.D().push = null; c.saveLocal(); alCambiar(); } else if (j.error !== 'cancel' && !j._avisado) err(j.detalle || errTxt(j)); };
      $('fb-me').onclick = async () => { err(''); if (!c.D().push) await refrescaHub(); if (!c.D().push) { err('Primero guarda la configuración de Firebase.'); return; } pushPanel(); };
      const prueba = async (rol) => { err(''); const j = await adminPost('notif_prueba', { rol }); if (j.ok) toast('Enviada a ' + j.enviados + ' celular(es) 💌'); else if (j.error !== 'cancel' && !j._avisado) err(j.error === 'envio' ? (j.detalle || 'No se pudo enviar.') : errTxt(j)); };
      $('fb-pe').onclick = () => prueba('ella'); $('fb-py').onclick = () => prueba('yo');
    }
    return { pushActivar, pushDesactivar, pushPanel, avisosPanel, adAvisos, pushLocal };
  };
})();
