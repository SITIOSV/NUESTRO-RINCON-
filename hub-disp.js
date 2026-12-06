/* Nuestro Rincón · DISPOSITIVOS y permisos de ella (v17). Módulo de hub.js. */
(function () {
  const X = (window.HBX = window.HBX || {});
  X.disp = function (c) {
    const { $, esc, toast, adminPost, errTxt, swH } = c;
    const GR_ELLA = ['fotos', 'contenido', 'cartas', 'adviento', 'sitio'];
    // Textos pensados para ella (los de GRUPOS_L describen lo que puede hacer el admin).
    const PM_INFO = {
      fotos: ['Ver fotos', 'Álbum y fotos del rincón.'],
      contenido: ['Ver contenido', 'Lugares, fechas, metas y canciones.'],
      cartas: ['Responder cartas', 'Leer las cartas del día y dejarte una respuesta.'],
      adviento: ['Abrir el adviento', 'Ventanas del 1 al 24.'],
      sitio: ['Entrar al sitio', 'El resto del rincón.']
    };
    /** Pinta las tarjetas «Dispositivos» y «¿Qué puede hacer ella?» dentro de h. */
    function dispositivos(h, err) {
      const cfg = c.D(), dv = c.devLocal(), ellaP = cfg.ella_permisos || [], G = c.GRUPOS_L;
      h.innerHTML = '<div class="hb-card"><h3>📱 Dispositivos</h3><p class="hb-small">Este dispositivo: <b>' + (dv ? (dv.rol === 'yo' ? '🙋 es tuyo (administrador, sin contraseña)' : '💖 es el de ella') : 'sin definir') + '</b>. Así el sitio sabe quién es quién y no te pide la contraseña a cada rato.</p>' +
        '<div class="ad-quick"><button class="hb-btn' + (dv && dv.rol === 'yo' ? '' : ' ghost') + '" id="dv-yo" type="button">🙋 Este es MI dispositivo</button><button class="hb-btn' + (dv && dv.rol === 'ella' ? '' : ' ghost') + '" id="dv-ella" type="button">💖 Este es el de ella</button>' + (dv ? '<button class="hb-btn ghost" id="dv-no" type="button">Quitar vínculo aquí</button>' : '') + '</div>' +
        '<div class="ad-quick"><button class="hb-btn ghost" id="dv-lk-ella" type="button">🔗 Vincular el celular de ella</button><button class="hb-btn ghost" id="dv-lk-yo" type="button">🔗 Vincular otro mío</button><button class="hb-btn ghost" id="dv-ls" type="button">📋 Ver vinculados</button></div><div id="dv-out"></div>' +
        '<p class="hb-small">El vínculo actual seguirá funcionando hasta completar la migración.</p><div class="ad-quick"><a class="hb-btn" href="migracion.html" style="text-decoration:none;text-align:center">🔥 Migrar a Firebase</a></div></div>' +
        '<div class="hb-card"><h3>💖 ¿Qué puede hacer ella en su celular?</h3><p class="hb-small">Solo vale para el celular vinculado como «de ella». Lo apagado no lo puede hacer; si no enciendes nada, ve el sitio normal.</p>' +
        '<div class="ad-summary"><span class="ad-sum-num" id="perm-n">' + ellaP.length + '</span><p class="hb-small" id="perm-sum">de ' + GR_ELLA.length + ' permisos activos' + (ellaP.length ? '' : ' · ve el sitio normal') + '.</p></div>' +
        '<button class="hb-btn" type="button" id="perm-open">Configurar permisos</button></div>';
      const permSummary = (n) => 'de ' + GR_ELLA.length + ' permisos activos' + (n ? '' : ' · ve el sitio normal') + '.';
      function abrirPermisos() {
        let ellaP = (c.D().ella_permisos || []).slice();
        c.modal('<h3>💖 ¿Qué puede hacer ella?</h3><p class="hb-small">Toca un permiso para encenderlo o apagarlo. Se guarda al instante y solo aplica al celular vinculado como «de ella».</p><div class="hb-list" id="pm-list"></div><div class="err" id="pm-err"></div><div class="row"><button class="hb-btn ghost" id="pm-x" type="button">Cerrar</button></div>', 'wide');
        const list = $('pm-list'), G = c.GRUPOS_L;
        const paint = () => {
          list.innerHTML = GR_ELLA.map((g) => {
            const on = ellaP.includes(g), info = PM_INFO[g] || G[g] || [g, ''];
            return '<button type="button" class="hb-item pm-item' + (on ? ' on' : '') + '" data-e="' + g + '" role="switch" aria-checked="' + on + '"><span class="pm-txt"><b>' + info[0] + '</b><small>' + info[1] + '</small></span><span class="pm-toggle" aria-hidden="true"></span><span class="pm-word">' + (on ? 'SÍ' : 'NO') + '</span></button>';
          }).join('');
        };
        const syncSummary = () => {
          const n = $('perm-n'), sm = $('perm-sum');
          if (n) n.textContent = ellaP.length;
          if (sm) sm.textContent = permSummary(ellaP.length);
        };
        paint();
        list.onclick = async (e) => {
          const b = e.target.closest('[data-e]');
          if (!b || b.getAttribute('aria-busy') === 'true') return;
          const g = b.dataset.e, on = ellaP.includes(g);
          const nx = on ? ellaP.filter((x) => x !== g) : ellaP.concat([g]);
          b.setAttribute('aria-busy', 'true');
          const j = await c.adminPost('acceso_set', { ella_permisos: nx });
          b.removeAttribute('aria-busy');
          if (j.ok) {
            ellaP = (j.ella_permisos || nx).slice();
            c.D().ella_permisos = ellaP;
            c.saveLocal();
            paint();
            syncSummary();
            window.FX && FX.ok();
          } else {
            const box = $('pm-err'); if (box) box.textContent = c.errTxt(j) || 'No se pudo guardar.';
          }
        };
        $('pm-x').onclick = c.closeModal;
      }
      $('perm-open').onclick = () => abrirPermisos();
      const fijar = async (rol) => {
        const j = await adminPost('disp_vincular', { rol, nombre: c.nombreDisp() }); if (!j.ok) return err(j);
        const r = await c.devCanjear(j.codigo); if (!r.ok) { err({ error: r.error }); return; }
        window.FX && FX.ok(); toast(rol === 'ella' ? '💖 Este dispositivo quedó como el de ella' : '🙋 Este dispositivo quedó como tuyo: ya no pide contraseña'); await c.load().catch(() => {}); c.devAplicar(); c.buildNav(); c.adBody();
      };
      $('dv-yo').onclick = () => fijar('yo'); $('dv-ella').onclick = () => fijar('ella');
      if ($('dv-no')) $('dv-no').onclick = () => { if (!confirm('Este dispositivo dejará de ser reconocido y volverá a pedir la contraseña. ¿Seguir?')) return; c.devGuardar(null); c.adminOff(); toast('Vínculo quitado en este dispositivo'); c.adBody(); };
      const otro = async (rol) => {
        const j = await adminPost('disp_vincular', { rol, nombre: '' }); if (!j.ok) return err(j);
        const url = location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html?vincular=' + j.codigo;
        $('dv-out').innerHTML = '<div class="hb-item" style="cursor:default"><b>Código: ' + j.codigo + '</b><small>Vale 15 minutos y una sola vez. Ábrelo en el ' + (rol === 'ella' ? 'celular de ella' : 'otro dispositivo tuyo') + ':</small><small style="word-break:break-all">' + esc(url) + '</small></div><div class="ad-quick"><button class="hb-btn" id="dv-cp" type="button">📋 Copiar enlace</button>' + (navigator.share ? '<button class="hb-btn ghost" id="dv-sh" type="button">📤 Compartir</button>' : '') + '</div>';
        $('dv-cp').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Enlace copiado ✓'); } catch (e) { toast('Copia el enlace a mano'); } };
        if ($('dv-sh')) $('dv-sh').onclick = () => navigator.share({ title: 'Nuestro Rincón', text: 'Abre este enlace para vincular tu celular 💖', url }).catch(() => {});
      };
      $('dv-lk-ella').onclick = () => otro('ella'); $('dv-lk-yo').onclick = () => otro('yo');
      $('dv-ls').onclick = async () => {
        const j = await adminPost('disp_listar', {}); if (!j.ok) return err(j);
        const fm = (t) => (t ? new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' }) : '—');
        $('dv-out').innerHTML = j.dispositivos.length ? '<div class="hb-list">' + j.dispositivos.map((d) => '<div class="hb-item" style="cursor:default">' + (d.rol === 'ella' ? '💖 Ella' : '🙋 Tú') + ' · ' + esc(d.nombre || 'Dispositivo') + '<small>Vinculado ' + fm(d.creado) + ' · último uso ' + fm(d.ultimo) + '</small><button class="hb-btn ghost" data-r="' + d.id + '" type="button">Quitar</button></div>').join('') + '</div>' : '<p class="hb-small">No hay dispositivos vinculados.</p>';
        $('dv-out').querySelectorAll('[data-r]').forEach((b) => (b.onclick = async () => { if (!confirm('¿Quitar este dispositivo?')) return; const r = await adminPost('disp_revocar', { id: b.dataset.r }); if (r.ok) { toast('Dispositivo quitado'); $('dv-ls').click(); } else err(r); }));
      };
    }
    return { dispositivos };
  };
})();
