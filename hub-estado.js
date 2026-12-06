/* Nuestro Rincón · ESTADO de un vistazo (v17). Módulo de hub.js: pestaña «Estado» del panel de administración. */
(function () {
  const X = (window.HBX = window.HBX || {});
  X.estado = function (c) {
    const { $, esc, toast, api, adminPost, errTxt } = c;
    const NIV = { ok: ['✅', 'ok'], aviso: ['⚠️', 'aviso'], error: ['❌', 'error'], info: ['ℹ️', 'info'] };
    const horaTxt = (h) => (h % 12 || 12) + ':00 ' + (h < 12 ? 'a. m.' : 'p. m.');
    const hace = (iso) => { const t = Date.parse(iso || ''); if (!t) return 'nunca'; const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : 'hace ' + d + ' días'; };
    const tile = (ic, t, s, go) => '<button class="ad-tile" type="button"' + (go ? ' data-go="' + go + '"' : '') + '><span>' + ic + '</span><b>' + t + '</b><small>' + s + '</small></button>';
    async function adEstado(host) {
      host.innerHTML = '<p class="hb-small">Revisando todo…</p>';
      const t0 = performance.now(); const ping = await api('GET', { action: 'estado' }).catch(() => null); const ms = Math.round(performance.now() - t0);
      const E = await adminPost('estado_panel', {}); if (!host.isConnected) return;
      if (!E.ok) { host.innerHTML = '<div class="hb-card"><p class="hb-small">' + esc(E.error === 'cancel' ? 'Necesito la contraseña para mostrar esto.' : errTxt(E) || 'No se pudo leer el estado.') + '</p><button class="hb-btn" id="es-r2" type="button">Reintentar</button></div>'; $('es-r2').onclick = () => adEstado(host); return; }
      const S = c.FN().estado ? await adminPost('sistema_estado', {}) : null; if (!host.isConnected) return;
      const P = E.push || { dispositivos: { yo: 0, ella: 0 } }, ahora = new Date(), enHora = ahora.getHours() < E.hora, sig = (enHora ? 'Hoy ' : 'Mañana ') + horaTxt(E.hora);
      const srvOk = !!(ping && ping.ok === true);
      host.innerHTML = '<div class="ad-grid">' +
        tile(srvOk ? '🟢' : '🔴', srvOk ? 'Responde' : 'Sin respuesta', 'servidor · ' + (srvOk ? ms + ' ms' : 'revisa tu conexión')) +
        tile(P.listo ? '📱' : '⚠️', P.listo ? 'Lista' : 'Sin configurar', 'avisos a la app · ella ' + (P.dispositivos.ella || 0) + ' · tú ' + (P.dispositivos.yo || 0), 'avisos') +
        tile(E.trigger ? '⏰' : '⚠️', E.trigger ? sig : 'No programado', E.trigger ? 'próximo aviso' : 'el aviso diario no está activo') +
        tile('💾', hace(E.respaldo.ultimo), E.respaldo.auto ? 'última copia · automática cada domingo' : 'última copia · automática apagada', 'ajustes') +
        tile(E.errores24h ? '⚠️' : '✅', E.errores24h ? E.errores24h + ' error(es)' : 'Sin errores', 'últimas 24 horas') +
        tile('✉️', E.cuota === null ? '—' : String(E.cuota), 'correos que puedes enviar hoy') + '</div>' +
        (E.ultimo_error ? '<div class="hb-card"><p class="hb-small">Último error: ' + esc(E.ultimo_error) + '</p></div>' : '') +
        (!E.trigger ? '<div class="hb-card"><p>El aviso diario (correo y app) no está programado en Apps Script.</p><button class="hb-btn" id="es-tr" type="button">⏰ Programar ahora</button></div>' : '') +
        '<div class="hb-card"><h3>📋 Resumen</h3><div class="hb-list">' +
        '<div class="hb-item" style="cursor:default">Versión del servidor<small>' + esc(E.version) + ' · hoy ' + esc(E.hoy) + '</small></div>' +
        '<div class="hb-item" style="cursor:default">Correos guardados<small>tú ' + (E.correos.yo ? '✅' : '⬜') + ' · ella ' + (E.correos.ella ? '✅' : '⬜') + '</small></div>' +
        '<div class="hb-item" style="cursor:default">Dispositivos vinculados<small>' + E.dispositivos_vinculados + '</small></div>' +
        '<div class="hb-item" style="cursor:default">Sitio<small>' + (E.sitio_bloqueado ? '🔴 bloqueado' : '🟢 activo') + '</small></div></div></div>' +
        ((E.proximos || []).length ? '<div class="hb-card"><h3>📅 Próximos avisos</h3><div class="hb-list">' + E.proximos.map((p) => '<div class="hb-item" style="cursor:default">' + esc(p.titulo) + '<small>' + esc(p.fecha) + ' · ' + (p.dias === 0 ? 'hoy' : p.dias === 1 ? 'mañana' : 'en ' + p.dias + ' días') + '</small></div>').join('') + '</div></div>' : '') +
        (S && S.ok ? '<div class="hb-card"><h3>🩺 Revisión del sistema</h3><div class="hb-list">' + (S.checks || []).map((k) => { const n = NIV[k.n] || NIV.info; return '<div class="hb-item st-' + n[1] + '" style="cursor:default">' + n[0] + ' ' + esc(k.t) + '<small>' + esc(k.d) + '</small></div>'; }).join('') + '</div>' + ((S.datos || []).length && c.FN().validar ? '<button class="hb-btn" id="es-rep" type="button">🔧 Reparar datos</button>' : '') + '</div>' : '') +
        '<div class="ad-quick"><button class="hb-btn ghost" id="es-u" type="button">🔄 Actualizar</button><button class="hb-btn ghost" id="es-bk" type="button">💾 Enviarme una copia ahora</button></div><div class="err" id="es-e"></div>';
      $('es-u').onclick = () => adEstado(host);
      host.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => c.irTab(b.dataset.go)));
      if ($('es-tr')) $('es-tr').onclick = async () => { const j = await adminPost('recordatorios_activar', {}); if (j.ok) { toast('⏰ Aviso diario programado'); adEstado(host); } else if (j.error !== 'cancel' && !j._avisado) $('es-e').textContent = errTxt(j); };
      if ($('es-rep')) $('es-rep').onclick = async () => { const r = await adminPost('sistema_reparar', {}); if (r.ok) { toast('Reparado: ' + (r.reparados || 0) + ' dato(s)'); await c.load(); adEstado(host); } else if (r.error !== 'cancel' && !r._avisado) $('es-e').textContent = errTxt(r); };
      $('es-bk').onclick = async () => { const j = await adminPost('backup_enviar', {}); if (j.ok) { toast('💾 Copia enviada a tu correo (' + j.kb + ' KB)'); adEstado(host); } else if (j.error !== 'cancel' && !j._avisado) $('es-e').textContent = j.error === 'sin-correos' ? 'Falta guardar tu correo (Personas → Administrar correos).' : (j.detalle || errTxt(j)); };
    }
    return { adEstado };
  };
})();
