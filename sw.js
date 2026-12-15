/* Service worker: solo guarda archivos propios del sitio (páginas, estilos, íconos, fotos).
   NUNCA toca peticiones a otros dominios (Apps Script): el estado STOP SITE, las cartas
   y los datos siempre vienen frescos del servidor. */
const CACHE = 'rincon-v23';
const SHELL = ['./', 'index.html', 'regalo.html', 'admin.html', 'migracion.html', 'firebase-access.js', 'firebase-config.js', 'adviento.html', 'resumen.html', 'lugares.html', 'fotos.html', 'fechas.html', 'cartas.html', 'linea.html', 'favoritos.html', 'pendientes.html', 'metas.html', 'capsulas.html', 'musica.html', 'retro.html', 'tokens.css', 'hub.css', 'intro.css', 'regalo.css', 'regalo-extras.css', 'hub.js', 'regalo-escena.js', 'regalo-calendario.js', 'regalo-extras.js', 'fx.js', 'hub-avisos.js', 'hub-disp.js', 'hub-estado.js', 'variedad.js', 'busy.js', 'intro.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;       // todo lo externo va directo a la red
  if (r.mode === 'navigate' || /\.(html|js|css)$|lista\.json$/.test(u.pathname)) {            // HTML: red primero, caché si no hay conexión
    e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); return res; }).catch(() => caches.match(r).then((m) => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; })));
});

/* v16 · Avisos push (Firebase Cloud Messaging). El servidor manda un mensaje de datos {titulo, mensaje, url}; aquí lo mostramos. */
self.addEventListener('push', (e) => {
  let j = {}; try { j = e.data ? e.data.json() : {}; } catch (x) { try { j = { data: { mensaje: e.data.text() } }; } catch (y) {} }
  const d = (j && (j.data || j.notification)) || j || {};
  const titulo = String(d.titulo || d.title || 'Nuestro Rincón'), cuerpo = String(d.mensaje || d.body || '');
  const url = String(d.url || d.click_action || '');
  e.waitUntil(self.registration.showNotification(titulo, { body: cuerpo, icon: 'icon-192.png', badge: 'icon-192.png', data: { url } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const raw = (e.notification.data && e.notification.data.url) || '';
  let url; try { url = new URL(raw || './', self.registration.scope).href; } catch (x) { url = self.registration.scope; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const mio = list.find((c) => c.url.indexOf(self.registration.scope) === 0);
    if (mio) { return mio.focus().then((c) => (c && 'navigate' in c ? c.navigate(url) : null)).catch(() => self.clients.openWindow(url)); }
    return self.clients.openWindow(url);
  }));
});
