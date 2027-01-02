/**
 * ============================================================================
 *  BACKEND DE LA SORPRESA 12/12  ·  Google Apps Script + Google Sheets
 * ============================================================================
 *  - Script LIGADO a la hoja de cálculo (Extensiones → Apps Script).
 *  - Se publica como Aplicación web (ver GUIA_12-12.md).
 *  - La página pública SOLO puede:   GET ?action=estado   → ¿está habilitado?
 *                                    GET ?action=carta    → la carta (solo si está habilitado)
 *  - Cambiar el estado exige POST con la clave de administrador, que se valida AQUÍ,
 *    en el servidor. La clave vive en "Propiedades de la secuencia de comandos"
 *    (ADMIN_KEY): nunca en el HTML, nunca en el JavaScript público.
 *  - La carta se guarda en la hoja CARTA_12 y NO viaja en el HTML: mientras el 12
 *    esté bloqueado, nadie puede leerla manipulando el navegador.
 * ============================================================================
 */

// ----------------------------- Nombres y ajustes -----------------------------
var HOJA_CONFIG = 'CONFIGURACION';
var HOJA_EVENTOS = 'EVENTOS';
var HOJA_CARTA = 'CARTA_12';
var HOJA_REGISTRO = 'REGISTRO';
var HOJA_LUGARES = 'LUGARES';        // id | nombre | lat | lng | fechas | nota
var HOJA_FOTOS = 'FOTOS';            // archivo | lugar_id | fecha | categorias | nota | miniatura (id de Drive)
var HOJA_CATEGORIAS = 'CATEGORIAS';  // nombre
var HOJA_FAVORITOS = 'FAVORITOS';    // tipo | id | fecha
var MAX_FAVORITOS = 800;
var HOJA_FECHAS = 'FECHAS';          // id | titulo | fecha | nota | repite | avisar | dias_antes
var HOJA_CORREOS = 'CORREOS';        // rol (yo|ella) | correo
var HOJA_CARTAS = 'CARTAS';          // fecha | titulo | texto
var HOJA_PEND = 'PENDIENTES';        // id | tipo | texto | drive_id | lugar_id | fecha | categoria | creado | estado
var CARTAS_INICIO = '2026-12-13';   // primera carta diaria (las cartas de 2027 siguen hasta CARTAS_FIN)
var CARTAS_FIN = '2027-12-31';
var CARTAS_MIN = '2026-01-01';        // límites de seguridad al guardar/importar una carta
var CARTAS_MAX = '2030-12-31';
var MAX_UPLOAD = 900000;             // tamaño máximo del POST de una foto (base64)
var MAX_FOTO_BYTES = 700000;         // tamaño máximo de la foto ya decodificada
var MAX_PENDIENTES = 40;
var ZONA = 'America/El_Salvador';

var CACHE_ESTADO_SEG = 5;        // el estado público se cachea unos segundos (protege la cuota)
var MAX_FALLOS = 5;              // intentos de clave erróneos permitidos...
var VENTANA_FALLOS_SEG = 900;    // ...dentro de esta ventana; luego se bloquea el panel ese tiempo
var MAX_BODY = 9000;             // tamaño máximo aceptado en un POST

var MENSAJE_BLOQUEO_DEFECTO = 'Espera un poquito... todavía falta algo. ❤️';

// Texto de la sorpresa (solo se usa para rellenar la hoja CARTA_12 la primera vez;
// después puedes editarlo directamente en la hoja).
var CARTA_DEFECTO = {
  titulo: 'Quizá...',
  parrafos: [
    'Quizá desde que comenzamos a hablar, la conexión entre nosotros no tardó en llegar. Quizá ninguno de los dos imaginaba hasta dónde nos llevaría aquella primera conversación.',
    'No voy a olvidar el primer día que nos vimos, tampoco nuestro primer beso, ni aquellos largos días y noches en los que podíamos pasar horas hablando sin cansarnos. Son recuerdos que guardo con muchísimo cariño y que, si pudiera, volvería a vivir una y mil veces.',
    'Sé que todavía puedes sentir incertidumbre, y es completamente normal. No pretendo que tengas todas las respuestas ni que dejes de tener miedo. Sé que construir una vida juntos es algo grande y que requiere tiempo, paciencia, comprensión y, sobre todo, amor.',
    'Pero hay algo de lo que estoy seguro: no me imagino a ninguna otra mujer a mi lado que no seas tú.',
    'No quiero prometerte que todos nuestros días serán perfectos, porque sé que habrá dificultades, desacuerdos y momentos en los que las cosas no serán sencillas. Pero sí quiero prometerte que mi intención es elegirte incluso en esos días, escucharte, comprenderte, respetarte y seguir construyendo contigo.',
    'Quiero ser esa persona con la que puedas compartir tus alegrías, tus tristezas, tus sueños y hasta tus pequeños momentos cotidianos. Quiero conocer cada versión de ti, acompañarte en tus metas, celebrar tus logros y sostener tu mano cuando sientas que el mundo pesa demasiado.',
    'No quiero que seas solamente parte de mis mejores recuerdos; quiero que seas parte de mis próximos capítulos. Quiero que algún día podamos mirar atrás y recordar cómo comenzó todo, cuánto hemos crecido y todo lo que logramos construir juntos.',
    'No sé qué nos tenga preparado el futuro, pero sé lo que deseo para él: que sigamos caminando juntos, que nunca perdamos las ganas de enamorarnos el uno del otro y que, con el paso de los años, sigamos encontrando razones para elegirnos.',
    'Porque si algo tengo claro es que no solamente quiero compartir contigo un noviazgo, quiero construir una vida a tu lado.',
    'Gracias por esta bendición y por permitirme ser tu novio. ❤️'
  ],
  cierre: 'Ahora sí... creo que ya puedo cambiar mi estado de GitHub a comprometido: en una relación. JAJAJA. ❤️'
};

// =============================== PUNTOS DE ENTRADA ===============================

/** Consultas públicas (solo lectura). */
function doGet(e) {
  try {
    var accion = e && e.parameter && e.parameter.action ? String(e.parameter.action) : '';
    if (accion === 'estado') return json_(estadoPublico_());
    if (accion === 'carta') return json_(cartaPublica_());
    if (accion === 'hub') return json_(hubPublico_());
    if (accion === 'cartas_dias') return json_(cartasDias_());
    if (accion === 'carta_dia') return json_(cartaDia_(String(e.parameter.fecha || '')));
    if (accion === 'adviento') return json_(adviento_(false));
    if (accion === 'carta_fin') return json_(cartaFin_(String(e.parameter.anio || ''), false));
    if (accion === 'resumen_anual') return json_(resumenAnual_(String(e.parameter.anio || '')));
    if (accion === 'adviento_dia') return json_(adventoDia_(e.parameter.dia, false));
    if (accion === 'ir') return irAlSitio_();
    if (accion === 'capsula_abrir') return json_(capsulaAbrir_(String(e.parameter.id || '')));
    if (accion === 'aniv_carta') return json_(anivCarta_(e.parameter.n));
    if (accion === 'foto_drive') return json_(fotoDrive_(String(e.parameter.id || ''), false));
    return json_({ ok: false, error: 'accion' });
  } catch (err) {
    console.error('doGet: ' + err);
    return json_({ ok: false, error: 'interno' });
  }
}

/** Operaciones administrativas (requieren clave validada en el servidor). */
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
    if (!raw || raw.length > MAX_UPLOAD) return json_({ ok: false, error: 'formato' });
    var datos;
    try { datos = JSON.parse(raw); } catch (x) { return json_({ ok: false, error: 'formato' }); }
    if (!datos || typeof datos !== 'object') return json_({ ok: false, error: 'formato' });

    var accion = String(datos.action || '');
    if (raw.length > MAX_BODY && accion !== 'pend_foto' && accion !== 'foto_subir') return json_({ ok: false, error: 'formato' });
    if (accion === 'stop_site' || accion === 'start_site') return json_(cambiarSitio_(accion, String(datos.clave || '')));
    if (accion === 'admin_entrar' || accion === 'bloqueo_set') return json_(soporte_(accion, datos));
    var hubRes = hubPost_(accion, datos);
    if (hubRes) return json_(hubRes);
    if (accion !== 'habilitar' && accion !== 'bloquear') return json_({ ok: false, error: 'accion' });
    return json_(cambiarEstado_(accion, String(datos.clave || '')));
  } catch (err) {
    console.error('doPost: ' + err);
    return json_({ ok: false, error: 'interno' });
  }
}

// ================================ LÓGICA PÚBLICA ================================

function estadoPublico_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('estado_v1');
  if (hit) { try { return JSON.parse(hit); } catch (x) { /* se recalcula */ } }
  var cfg = leerConfig_();
  var out = {
    ok: true,
    habilitado_12: esVerdadero_(cfg.habilitado_12),
    sitio_bloqueado: esVerdadero_(cfg.sitio_bloqueado),
    paginas_bloqueadas: listaPaginas_(cfg.paginas_bloqueadas),
    mensaje_bloqueo: String(cfg.mensaje_bloqueo || MENSAJE_BLOQUEO_DEFECTO),
    actualizado: String(cfg.ultima_actualizacion || '')
  };
  cache.put('estado_v1', JSON.stringify(out), CACHE_ESTADO_SEG);
  return out;
}

/** La carta SOLO se entrega si el 12 está habilitado (se lee siempre de la hoja, sin caché). */
function cartaPublica_() {
  var cfg = leerConfig_();
  if (!esVerdadero_(cfg.habilitado_12)) return { ok: true, habilitado_12: false };
  var filas = hoja_(HOJA_CARTA).getDataRange().getValues();
  var titulo = '', cierre = '', parrafos = [], orden = [];
  for (var i = 1; i < filas.length; i++) {
    var tipo = String(filas[i][1]).trim().toLowerCase();
    var texto = String(filas[i][2]);
    if (!texto) continue;
    if (tipo === 'titulo') titulo = texto;
    else if (tipo === 'cierre') cierre = texto;
    else if (tipo === 'parrafo') orden.push({ n: Number(filas[i][0]) || (i * 1000), t: texto });
  }
  orden.sort(function (a, b) { return a.n - b.n; });
  parrafos = orden.map(function (o) { return o.t; });
  return { ok: true, habilitado_12: true, titulo: titulo, parrafos: parrafos, cierre: cierre };
}

// ============================ OPERACIÓN ADMINISTRATIVA ============================

function cambiarEstado_(accion, clave) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupado' };
  try {
    var no = autorizarAdmin_(accion, clave);     // acepta SITE_KEY (3457 por defecto), ADMIN_KEY o la clave de ella
    if (no) return no;
    return aplicarSorpresa_(accion === 'habilitar');
  } finally {
    lock.releaseLock();
  }
}
/** Habilita o bloquea la sorpresa del 12 (única cosa que se bloquea/desbloquea a mano; las cartas diarias salen solas por fecha). */
function aplicarSorpresa_(habilitar) {
  var ahora = marca_();
  escribirConfig_('habilitado_12', habilitar ? 'TRUE' : 'FALSE');
  escribirConfig_('ultima_actualizacion', ahora);
  escribirConfig_('fecha_activacion', habilitar ? ahora : '');
  actualizarEvento_(habilitar ? 'HABILITADO' : 'BLOQUEADO', ahora);
  CacheService.getScriptCache().remove('estado_v1');
  registrar_(habilitar ? 'habilitar' : 'bloquear', 'OK (' + ROL_ + ')');
  return { ok: true, habilitado_12: habilitar, actualizado: ahora };
}

// ============================ BLOQUEO GENERAL DEL SITIO ============================
/**
 * "Stop site" / reactivar. Se valida en el servidor con la clave SITE_KEY
 * (Propiedades de la secuencia de comandos). Si no existe, se usa '3457'.
 * Comparte el límite de intentos fallidos con el resto del panel.
 */
function cambiarSitio_(accion, clave) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupado' };
  try {
    var cache = CacheService.getScriptCache();
    var esperada = PropertiesService.getScriptProperties().getProperty('SITE_KEY') || '3457';

    var fallos = Number(cache.get('fallos') || 0);
    if (fallos >= MAX_FALLOS) { registrar_(accion, 'RECHAZADO: bloqueo temporal'); return { ok: false, error: 'bloqueado' }; }

    if (!clave || !iguales_(clave, esperada)) {
      cache.put('fallos', String(fallos + 1), VENTANA_FALLOS_SEG);
      registrar_(accion, 'RECHAZADO: clave incorrecta (' + (fallos + 1) + '/' + MAX_FALLOS + ')');
      Utilities.sleep(700);
      return { ok: false, error: 'clave' };
    }
    cache.remove('fallos');

    var parar = accion === 'stop_site';
    var ahora = marca_();
    escribirConfig_('sitio_bloqueado', parar ? 'TRUE' : 'FALSE');
    escribirConfig_('ultima_actualizacion', ahora);
    cache.remove('estado_v1');
    registrar_(accion, 'OK');
    return { ok: true, sitio_bloqueado: parar, paginas_bloqueadas: listaPaginas_(leerConfig_().paginas_bloqueadas), habilitado_12: esVerdadero_(leerConfig_().habilitado_12), actualizado: ahora };
  } finally {
    lock.releaseLock();
  }
}

// ================================== UTILIDADES ==================================

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function esVerdadero_(v) { return String(v).trim().toUpperCase() === 'TRUE'; }
function marca_() { return Utilities.formatDate(new Date(), ZONA, "yyyy-MM-dd'T'HH:mm:ssXXX"); }

function digest_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8); }
/** Comparación en tiempo constante (sobre los hashes SHA-256). */
function iguales_(a, b) {
  var da = digest_(a), db = digest_(b), d = 0;
  for (var i = 0; i < da.length; i++) d |= (da[i] ^ db[i]);
  return d === 0;
}

function libro_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');   // solo si el script NO está ligado a la hoja
  if (!id) throw new Error('No hay hoja de cálculo asociada (define SHEET_ID).');
  return SpreadsheetApp.openById(id);
}
function hoja_(nombre) {
  var sh = libro_().getSheetByName(nombre);
  if (!sh) throw new Error('Falta la hoja ' + nombre + ' (ejecuta inicializar()).');
  return sh;
}

/** Sheets convierte "2026-05-03" en fecha real si la celda no es de texto: aquí se devuelve siempre como AAAA-MM-DD. */
function valorCfg_(x) {
  if (Object.prototype.toString.call(x) === '[object Date]' && !isNaN(x.getTime())) {
    return Utilities.formatDate(x, libro_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  }
  return x;
}
function leerConfig_() {
  var v = hoja_(HOJA_CONFIG).getDataRange().getValues(), o = {};
  for (var i = 1; i < v.length; i++) { var k = String(v[i][0]).trim(); if (k) o[k] = valorCfg_(v[i][1]); }
  return o;
}
function escribirConfig_(clave, valor) {
  var sh = hoja_(HOJA_CONFIG), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === clave) { sh.getRange(i + 1, 2).setNumberFormat('@').setValue(valor); return; }   // texto: no convertir a fecha
  }
  var nf = sh.getLastRow() + 1;
  sh.getRange(nf, 2).setNumberFormat('@');
  sh.getRange(nf, 1, 1, 2).setValues([[clave, valor]]);
}
function actualizarEvento_(estado, ahora) {
  var sh = hoja_(HOJA_EVENTOS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][1]).trim() === '12/12') { sh.getRange(i + 1, 3).setValue(estado); sh.getRange(i + 1, 5).setValue(ahora); return; }
  }
  sh.appendRow([v.length, '12/12', estado, 'Sorpresa especial', ahora]);
}
/** Bitácora de operaciones administrativas (nunca guarda la clave). */
function registrar_(accion, resultado) {
  try { hoja_(HOJA_REGISTRO).appendRow([marca_(), accion, resultado]); } catch (x) { console.error('registro: ' + x); }
}

// ============================ CONFIGURACIÓN INICIAL ============================
/**
 * Ejecuta esta función UNA vez desde el editor (▶ Ejecutar → inicializar).
 * Crea las hojas y las rellena. Es seguro repetirla: no pisa datos que ya existan,
 * y NUNCA cambia el valor de habilitado_12.
 */
function inicializar() {
  var ss = libro_();
  function obtener(nombre) { return ss.getSheetByName(nombre) || ss.insertSheet(nombre); }

  var cfg = obtener(HOJA_CONFIG);
  if (cfg.getLastRow() === 0) cfg.appendRow(['Parámetro', 'Valor']);
  cfg.getRange('B:B').setNumberFormat('@');            // texto plano: evita que Sheets convierta fechas/TRUE
  var existentes = leerConfig_();
  var base = [
    ['fecha_especial', '12/12'],
    ['habilitado_12', 'FALSE'],
    ['sitio_bloqueado', 'FALSE'],
    ['paginas_bloqueadas', ''],
    ['mensaje_bloqueo', MENSAJE_BLOQUEO_DEFECTO],
    ['ultima_actualizacion', ''],
    ['fecha_activacion', '']
  ];
  base.forEach(function (par) { if (!(par[0] in existentes)) cfg.appendRow(par); });
  cfg.setFrozenRows(1);

  var ev = obtener(HOJA_EVENTOS);
  if (ev.getLastRow() === 0) { ev.appendRow(['ID', 'Fecha', 'Estado', 'Descripción', 'Actualizado']); ev.appendRow([1, '12/12', 'BLOQUEADO', 'Sorpresa especial', '']); }
  ev.setFrozenRows(1);

  var carta = obtener(HOJA_CARTA);
  if (carta.getLastRow() === 0) {
    carta.appendRow(['Orden', 'Tipo', 'Texto']);
    carta.appendRow([0, 'titulo', CARTA_DEFECTO.titulo]);
    CARTA_DEFECTO.parrafos.forEach(function (p, i) { carta.appendRow([i + 1, 'parrafo', p]); });
    carta.appendRow([99, 'cierre', CARTA_DEFECTO.cierre]);
  }
  carta.setFrozenRows(1);

  // ---- Hojas del hub (lugares, fotos, categorías, favoritos) ----
  var lug = obtener(HOJA_LUGARES);
  if (lug.getLastRow() === 0) lug.appendRow(['id', 'nombre', 'lat', 'lng', 'fechas', 'nota']);
  lug.getRange('A:F').setNumberFormat('@'); lug.setFrozenRows(1);
  var fot = obtener(HOJA_FOTOS);
  if (fot.getLastRow() === 0) fot.appendRow(['archivo', 'lugar_id', 'fecha', 'categorias', 'nota']);
  if (String(fot.getRange(1, 6).getValue()) !== 'miniatura') fot.getRange(1, 6).setValue('miniatura');
  fot.getRange('A:F').setNumberFormat('@'); fot.setFrozenRows(1);
  var cat = obtener(HOJA_CATEGORIAS);
  if (cat.getLastRow() === 0) { cat.appendRow(['nombre']); CATEGORIAS_DEFECTO.forEach(function (c) { cat.appendRow([c]); }); }
  cat.setFrozenRows(1);
  var fav = obtener(HOJA_FAVORITOS);
  if (fav.getLastRow() === 0) fav.appendRow(['tipo', 'id', 'fecha']);
  fav.getRange('A:C').setNumberFormat('@'); fav.setFrozenRows(1);
  var cfg2 = leerConfig_();
  if (!('fecha_inicio' in cfg2)) cfg.appendRow(['fecha_inicio', '']);   // formato AAAA-MM-DD · aniversario de novios
  if (!('fecha_conocernos' in cfg2)) cfg.appendRow(['fecha_conocernos', '']);   // formato AAAA-MM-DD · el día que nos conocimos

  // ---- Fase 2: fechas, correos, cartas 2027, pendientes ----
  var fe = obtener(HOJA_FECHAS);
  if (fe.getLastRow() === 0) fe.appendRow(['id', 'titulo', 'fecha', 'nota', 'repite', 'avisar', 'dias_antes']);
  fe.getRange('A:G').setNumberFormat('@'); fe.setFrozenRows(1);
  var co = obtener(HOJA_CORREOS);
  if (co.getLastRow() === 0) { co.appendRow(['rol', 'correo']); co.appendRow(['yo', '']); co.appendRow(['ella', '']); }
  co.getRange('A:B').setNumberFormat('@'); co.setFrozenRows(1);
  var ca = obtener(HOJA_CARTAS);
  if (ca.getLastRow() === 0) {
    ca.appendRow(['fecha', 'titulo', 'texto']);
    ca.getRange('A:C').setNumberFormat('@');
    var filasC = [], t0 = Date.UTC(2027, 0, 1);
    for (var q = 0; q < 365; q++) filasC.push([Utilities.formatDate(new Date(t0 + q * 86400000), 'UTC', 'yyyy-MM-dd'), '', '']);
    ca.getRange(2, 1, filasC.length, 3).setValues(filasC);
  }
  ca.setFrozenRows(1);
  var pe = obtener(HOJA_PEND);
  if (pe.getLastRow() === 0) pe.appendRow(['id', 'tipo', 'texto', 'drive_id', 'lugar_id', 'fecha', 'categoria', 'creado', 'estado']);
  pe.getRange('A:I').setNumberFormat('@'); pe.setFrozenRows(1);
  var cfg3 = leerConfig_();
  if (!('aniversarios_correo' in cfg3)) cfg.appendRow(['aniversarios_correo', 'TRUE']);
  if (!('dias_antes' in cfg3)) cfg.appendRow(['dias_antes', '1']);

  var reg = obtener(HOJA_REGISTRO);
  if (reg.getLastRow() === 0) reg.appendRow(['Fecha y hora', 'Acción', 'Resultado']);
  reg.setFrozenRows(1);

  verificarConfiguracion();
}

/** Revisa que todo esté listo (no imprime la clave). */
function verificarConfiguracion() {
  var tieneClave = !!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  var cfg = leerConfig_();
  console.log('ADMIN_KEY configurada: ' + (tieneClave ? 'SÍ' : 'NO  ← añádela en Configuración del proyecto → Propiedades de la secuencia de comandos'));
  console.log('habilitado_12 = ' + cfg.habilitado_12);
  console.log('Hojas: ' + libro_().getSheets().map(function (s) { return s.getName(); }).join(', '));
}


// ============================ HUB: LUGARES · FOTOS · FAVORITOS ============================
var CATEGORIAS_DEFECTO = ['besos', 'abrazos', 'mimos', 'sonrisas', 'momentos'];

function filas_(nombre) {
  var sh = hoja_(nombre);
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getDisplayValues();
}
/** Convierte a número una coordenada que puede venir como número, "13.49" o "13,49" (hoja con configuración regional en español). */
function coord_(v, max) {
  var n;
  if (typeof v === 'number') n = v;
  else {
    var t = String(v == null ? '' : v).trim().replace(/\s/g, '');
    if (t === '') return NaN;
    if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');          // 13,49 -> 13.49
    else t = t.replace(/,/g, '');                                  // 1,234.5 -> 1234.5
    n = Number(t);
  }
  if (!isFinite(n)) return NaN;
  // Sheets en español puede quitar el punto decimal (13.507507 -> 13507507): se repone dividiendo hasta entrar en rango.
  if (max) { var g = 0; while (Math.abs(n) > max && g++ < 12) n = n / 10; }
  return Math.round(n * 1e7) / 1e7;
}
/** Filas de LUGARES con latitud y longitud leídas como valores reales. */
function filasLugares_() {
  var sh = hoja_(HOJA_LUGARES);
  if (sh.getLastRow() < 2) return [];
  var n = sh.getLastRow() - 1, cols = sh.getLastColumn();
  var vis = sh.getRange(2, 1, n, cols).getDisplayValues(), raw = sh.getRange(2, 3, n, 2).getValues();
  for (var i = 0; i < n; i++) { vis[i][2] = coord_(raw[i][0], 90); vis[i][3] = coord_(raw[i][1], 180); }
  return vis;
}
function texto_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }
function fechaOk_(f) { return /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(new Date(f + 'T00:00:00Z').getTime()); }
function archivoOk_(a) { return /^[\w\-. ()]{1,80}$/.test(a) && a.indexOf('..') < 0; }

/** Todo lo que la sección pública necesita en una sola lectura (se cachea unos segundos). */
function hubPublico_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('hub_v1');
  if (hit) { try { return JSON.parse(hit); } catch (x) { /* se recalcula */ } }
  var cfg = leerConfig_();
  var out = {
    ok: true,
    fecha_inicio: String(cfg.fecha_inicio || ''),
    fecha_conocernos: String(cfg.fecha_conocernos || ''),
    version: VERSION_SITIO,
    categorias: filas_(HOJA_CATEGORIAS).map(function (r) { return r[0]; }).filter(String),
    lugares: filasLugares_().filter(function (r) { return r[0]; }).map(function (r) {
      return { id: r[0], nombre: r[1], estado: r[6] === 'por_visitar' ? 'por_visitar' : 'visitado', lat: r[2], lng: r[3], fechas: String(r[4]).split(',').map(function (x) { return x.trim(); }).filter(String), nota: r[5] };
    }),
    fotos: filas_(HOJA_FOTOS).filter(function (r) { return r[0]; }).map(function (r) {
      return { archivo: r[0], lugar_id: r[1], fecha: r[2], categorias: String(r[3]).split(',').map(function (x) { return x.trim(); }).filter(String), nota: r[4], miniatura: r[5] || '' };
    }),
    favoritos: filas_(HOJA_FAVORITOS).filter(function (r) { return r[0] === 'foto'; }).map(function (r) { return r[1]; }),
    favoritos_cartas: filas_(HOJA_FAVORITOS).filter(function (r) { return r[0] === 'carta'; }).map(function (r) { return r[1]; }),
    fechas: filas_(HOJA_FECHAS).filter(function (r) { return r[0]; }).map(function (r) {
      return { id: r[0], titulo: r[1], fecha: r[2], nota: r[3], repite: esVerdadero_(r[4]), avisar: r[5], dias_antes: Number(r[6]) || 1 };
    }),
    notas: filas_(HOJA_PEND).filter(function (r) { return r[1] === 'nota' && r[8] === 'aprobado'; }).map(function (r) {
      return { id: r[0], texto: r[2], lugar_id: r[4], fecha: r[5] };
    }),
    aniversarios_correo: esVerdadero_(cfg.aniversarios_correo),
    correo_enlace: esVerdadero_(cfg.correo_enlace),
    habilitado_12: esVerdadero_(cfg.habilitado_12),
    admin_libre: esVerdadero_(cfg.admin_libre),
    libre_permisos: libreGrupos_(),
    ella_permisos: ellaGrupos_(),
    notif_ella: notifPublico_(cfg),
    push: pushPublico_(cfg),
    linea_aniv: cfg.linea_aniv === undefined || cfg.linea_aniv === '' ? true : esVerdadero_(cfg.linea_aniv),
    fn: funciones_(cfg),
    tema: ['auto', 'clasico', 'navidad', 'sanvalentin', 'doce', 'rosa', 'lavanda', 'medianoche', 'atardecer', 'esmeralda', 'oceano'].indexOf(String(cfg.tema)) >= 0 ? String(cfg.tema) : 'auto',
    correo_tema: String(cfg.correo_tema || 'oscuro'),
    carta_correo_a: String(cfg.carta_correo_a || 'ella'),
    metas: metasPublicas_(),
    capsulas: capsulasPublicas_(),
    canciones: cancionesPublicas_(),
    correo_ella_edita: cfg.correo_ella_edita === undefined ? true : esVerdadero_(cfg.correo_ella_edita),
    dias_antes: Number(cfg.dias_antes) || 1
  };
  try { cache.put('hub_v1', JSON.stringify(out), 20); } catch (x) { /* demasiado grande: sin caché */ }
  return out;
}

/** Valida la clave de administrador (ADMIN_KEY o SITE_KEY, por defecto 3457) con el mismo límite de intentos. */
var ROL_ = 'yo';
var SOLO_DUENO_ = { ella_admin_leer: 1, ella_admin_set: 1 };
/** Acciones que SIEMPRE piden la clave real (3457 / ADMIN_KEY), aunque el modo libre esté activo. */
/** Grupos de funciones que el modo libre puede habilitar o no (se eligen en Panel admin > Ajustes > Acceso de administrador). */
var GRUPOS_LIBRE_ = {
  cartas: ['carta_guardar', 'carta_leer', 'cartas_importar', 'lecturas_listar', 'carta_bloqueo', 'respuestas_listar', 'carta_correo_prueba', 'manana_ver'],
  adviento: ['adviento_listar', 'adviento_leer', 'adviento_guardar'],
  sitio: ['sorpresa_set', 'sistema_estado', 'sistema_reparar', 'habilitar', 'deshabilitar', 'bloqueo_set'],
  fotos: ['foto_guardar', 'foto_drive_admin', 'foto_subir', 'foto_borrar'],
  contenido: ['lugar_guardar', 'lugar_borrar', 'categoria_agregar', 'fecha_guardar', 'fecha_borrar', 'pend_listar', 'pend_aprobar', 'pend_rechazar', 'mapa_resolver', 'meta_guardar', 'meta_borrar', 'capsula_borrar', 'cancion_guardar', 'cancion_borrar', 'aniv_guardar'],
  correos: ['correos_guardar', 'correos_leer', 'correo_prueba', 'recordatorios_activar', 'notif_leer', 'notif_guardar', 'notif_prueba', 'notif_regenerar'],
  ajustes: ['config_guardar'],
  respaldo: ['backup_exportar', 'backup_restaurar']
};
var LIBRE_DEFECTO_ = ['cartas', 'adviento', 'sitio', 'contenido', 'fotos'];
function libreGrupos_() {
  var v = leerConfig_().libre_permisos;
  if (v === undefined || v === null || v === '') return LIBRE_DEFECTO_.slice();
  var g = String(v) === '-' ? [] : String(v).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return GRUPOS_LIBRE_[x]; });
  if (g.indexOf('contenido') >= 0 && g.indexOf('fotos') < 0 && String(leerConfig_().perm_v16) !== '1') g.push('fotos');   // antes «contenido» incluía las fotos
  return g;
}
/** Permisos del celular vinculado como «de ella» (nunca ajustes, correos ni copias). */
var ELLA_GRUPOS_OK_ = ['cartas', 'adviento', 'sitio', 'contenido', 'fotos'];
function ellaGrupos_() {
  var v = String(leerConfig_().ella_permisos || ''); if (!v || v === '-') return [];
  return v.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return ELLA_GRUPOS_OK_.indexOf(x) >= 0; });
}
function ellaPermiteCon_(accion) { var g = ellaGrupos_(); for (var i = 0; i < g.length; i++) if (GRUPOS_LIBRE_[g[i]].indexOf(accion) >= 0) return true; return false; }

// ---------------- v16.1: dispositivos de confianza (sin contraseña a cada rato) ----------------
/* Cada dispositivo vinculado guarda en su navegador un "token" largo; aquí solo queda su huella (SHA-256). Se puede revocar. */
var DISP_PREF_ = 'DEV_', DISP_MAX_ = 12;
function sha256hex_(t) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function dispLeer_(id) { try { var v = PropertiesService.getScriptProperties().getProperty(DISP_PREF_ + id); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function dispVerificar_(tok) {
  var m = /^([0-9a-f]{10})\.([0-9a-f]{32,64})$/.exec(String(tok || '')); if (!m) return null;
  var d = dispLeer_(m[1]); if (!d || !iguales_(String(d.h), sha256hex_(m[2]))) return null;
  var ahora = Date.now(); if (!d.u || ahora - d.u > 3600000) { d.u = ahora; try { PropertiesService.getScriptProperties().setProperty(DISP_PREF_ + m[1], JSON.stringify(d)); } catch (e) {} }
  return { id: m[1], rol: d.r === 'ella' ? 'ella' : 'yo', nombre: d.n || '' };
}
function dispVincular_(d) {
  var rol = d.rol === 'ella' ? 'ella' : 'yo', AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', cod = '';
  for (var i = 0; i < 8; i++) cod += AB.charAt(Math.floor(Math.random() * AB.length));
  CacheService.getScriptCache().put('vinc_' + cod, JSON.stringify({ r: rol, n: texto_(d.nombre, 40) }), 900);
  registrar_('disp_vincular', 'código para ' + rol);
  return { ok: true, codigo: cod, minutos: 15, rol: rol };
}
/** Público: canjea un código de un solo uso por el token del dispositivo. */
function dispCanjear_(d) {
  if (!limitar_('disp_canjear', 20, 3600)) return { ok: false, error: 'limite' };
  var cod = String(d.codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), cache = CacheService.getScriptCache(), v = cod.length === 8 ? cache.get('vinc_' + cod) : null;
  if (!v) return { ok: false, error: 'codigo' };
  cache.remove('vinc_' + cod);
  var props = PropertiesService.getScriptProperties(), ks = props.getKeys().filter(function (k) { return k.indexOf(DISP_PREF_) === 0; });
  if (ks.length >= DISP_MAX_) return { ok: false, error: 'limite_disp' };
  var j = JSON.parse(v), id = Utilities.getUuid().replace(/-/g, '').slice(0, 10), sec = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperty(DISP_PREF_ + id, JSON.stringify({ h: sha256hex_(sec), r: j.r, n: j.n, c: Date.now(), u: 0 }));
  registrar_('disp_canjear', 'vinculado ' + j.r + ' ' + id);
  return { ok: true, token: id + '.' + sec, rol: j.r };
}
function dispListar_() {
  var all = PropertiesService.getScriptProperties().getProperties(), out = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf(DISP_PREF_) !== 0) return; try { var d = JSON.parse(all[k]); out.push({ id: k.slice(DISP_PREF_.length), rol: d.r === 'ella' ? 'ella' : 'yo', nombre: d.n || '', creado: d.c || 0, ultimo: d.u || 0 }); } catch (e) {} });
  out.sort(function (a, b) { return b.creado - a.creado; });
  return { ok: true, dispositivos: out };
}
function dispRevocar_(d) {
  var id = String(d.id || ''); if (!/^[0-9a-f]{10}$/.test(id)) return { ok: false, error: 'datos' };
  PropertiesService.getScriptProperties().deleteProperty(DISP_PREF_ + id); registrar_('disp_revocar', id); return dispListar_();
}
function libreCon_(accion) { var g = libreGrupos_(); for (var i = 0; i < g.length; i++) if (GRUPOS_LIBRE_[g[i]].indexOf(accion) >= 0) return true; return false; }
var SIEMPRE_CLAVE_ = { acceso_set: 1, ella_admin_leer: 1, ella_admin_set: 1, push_guardar: 1, push_borrar: 1, disp_vincular: 1, disp_listar: 1, disp_revocar: 1, disp_vincular: 1, disp_listar: 1, disp_revocar: 1 };
function autorizarAdmin_(accion, clave) {
  if (clave && String(clave).indexOf('dev:') === 0) {            // dispositivo vinculado: sin contraseña, salvo acciones estrictas
    var dv = dispVerificar_(String(clave).slice(4));
    if (!dv) return { ok: false, error: 'dispositivo' };
    if (SIEMPRE_CLAVE_[accion]) return { ok: false, error: 'clave_requerida' };
    if (dv.rol === 'yo') { ROL_ = 'yo'; return null; }
    if (SOLO_DUENO_[accion]) return { ok: false, error: 'no' };
    if (accion === 'admin_entrar' || ellaPermiteCon_(accion)) { ROL_ = 'ella'; return null; }
    return { ok: false, error: 'sin_permiso' };
  }
  var cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
  var admin = props.getProperty('ADMIN_KEY'), sitio = props.getProperty('SITE_KEY') || '3457', ellaKey = props.getProperty('ELLA_KEY');
  if (!SIEMPRE_CLAVE_[accion]) {
    var libre = false; try { libre = esVerdadero_(leerConfig_().admin_libre); } catch (x) {}
    if (libre) {
      if (accion === 'admin_entrar' || libreCon_(accion)) { ROL_ = 'yo'; return null; }
      if (clave === 'libre') return { ok: false, error: 'clave_requerida' };   // función no habilitada en modo libre: pide la clave real (sin contar como intento fallido)
    }
  }
  var fallos = Number(cache.get('fallos') || 0);
  if (fallos >= MAX_FALLOS) { registrar_(accion, 'RECHAZADO: bloqueo temporal'); return { ok: false, error: 'bloqueado' }; }
  var okDueno = !!clave && ((admin && iguales_(clave, admin)) || iguales_(clave, sitio));
  var okElla = false;
  if (!okDueno && clave && ellaKey) { try { okElla = esVerdadero_(leerConfig_().ella_admin) && iguales_(clave, ellaKey); } catch (x) {} }
  if (!okDueno && !okElla) {
    cache.put('fallos', String(fallos + 1), VENTANA_FALLOS_SEG);
    registrar_(accion, 'RECHAZADO: clave incorrecta (' + (fallos + 1) + '/' + MAX_FALLOS + ')');
    Utilities.sleep(700);
    return { ok: false, error: 'clave' };
  }
  if (okElla && SOLO_DUENO_[accion]) return { ok: false, error: 'no' };
  ROL_ = okDueno ? 'yo' : 'ella';
  cache.remove('fallos');
  return null;
}

/** Acceso de ella al modo administrador (solo lo cambia el dueño). */
function ellaAdminLeer_() {
  return { ok: true, activo: esVerdadero_(leerConfig_().ella_admin), tiene_clave: !!PropertiesService.getScriptProperties().getProperty('ELLA_KEY') };
}
function ellaAdminSet_(d) {
  var props = PropertiesService.getScriptProperties();
  if ('clave_ella' in d && String(d.clave_ella) !== '') {
    var k = String(d.clave_ella);
    if (k.length < 4 || k.length > 40) return { ok: false, error: 'datos' };
    if (k === (props.getProperty('SITE_KEY') || '3457') || k === props.getProperty('ADMIN_KEY')) return { ok: false, error: 'datos' };
    props.setProperty('ELLA_KEY', k);
  }
  if ('activo' in d) {
    if (d.activo && !props.getProperty('ELLA_KEY')) return { ok: false, error: 'sin-clave' };
    escribirConfig_('ella_admin', d.activo ? 'TRUE' : 'FALSE');
  }
  return { ok: true };
}

/** Saca [lat, lng] de un enlace de Google Maps (o null). */
function coordsDeUrl_(u) {
  var t = String(u || ''); try { t = decodeURIComponent(t.replace(/\+/g, ' ')); } catch (e) {}
  var m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(t) || /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(t) || /[?&](?:q|ll|query|destination|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(t);
  if (!m) m = /\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/.exec(t);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
function hostMapasOk_(u) {
  var m = /^https:\/\/([a-z0-9.\-]+)(\/[^\s]*)?$/i.exec(String(u || ''));
  if (!m) return false;
  var h = m[1].toLowerCase(), path = m[2] || '/';
  if (h === 'maps.app.goo.gl') return true;
  if (h === 'goo.gl') return /^\/maps/.test(path);
  if (h === 'maps.google.com') return true;
  return (h === 'www.google.com' || h === 'google.com') && /^\/maps/.test(path);
}
/** Sigue (con límite) las redirecciones de un enlace corto de Google Maps y devuelve las coordenadas. Solo hosts de Google. */
function mapaResolver_(d) {
  var url = String(d.url || '').trim().slice(0, 500);
  if (!hostMapasOk_(url)) return { ok: false, error: 'datos' };
  if (!limitar_('mapa_res', 40, 3600)) return { ok: false, error: 'limite' };
  for (var i = 0; i < 6; i++) {
    var c = coordsDeUrl_(url); if (c) return { ok: true, lat: c[0], lng: c[1] };
    var r; try { r = UrlFetchApp.fetch(url, { followRedirects: false, muteHttpExceptions: true, headers: { 'Accept-Language': 'es', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36' } }); } catch (x) { return { ok: false, error: 'datos' }; }
    var code = r.getResponseCode(), h = r.getHeaders(), loc = h.Location || h.location;
    if (code >= 300 && code < 400 && loc) { url = String(loc); if (!hostMapasOk_(url)) { var c2 = coordsDeUrl_(url); return c2 ? { ok: true, lat: c2[0], lng: c2[1] } : { ok: false, error: 'datos' }; } continue; }
    var c3 = coordsDeUrl_(r.getContentText().slice(0, 60000)); return c3 ? { ok: true, lat: c3[0], lng: c3[1] } : { ok: false, error: 'datos' };
  }
  return { ok: false, error: 'datos' };
}

var ACCIONES_HUB_ADMIN = { estado_panel: 1, backup_enviar: 1, fin_leer: 1, fin_guardar: 1, fb_estado: 1, fb_sync: 1, disp_vincular: 1, disp_listar: 1, disp_revocar: 1, foto_guardar: 1, lugar_guardar: 1, lugar_borrar: 1, categoria_agregar: 1, config_guardar: 1,
  fecha_guardar: 1, fecha_borrar: 1, correos_guardar: 1, correos_leer: 1, correo_prueba: 1, recordatorios_activar: 1,
  carta_guardar: 1, carta_leer: 1, cartas_importar: 1, pend_listar: 1, pend_aprobar: 1, pend_rechazar: 1, foto_drive_admin: 1, foto_subir: 1, foto_borrar: 1, ella_admin_leer: 1, ella_admin_set: 1, mapa_resolver: 1, sorpresa_set: 1,
  meta_guardar: 1, meta_borrar: 1, capsula_borrar: 1, cancion_guardar: 1, cancion_borrar: 1, aniv_guardar: 1, sistema_estado: 1, sistema_reparar: 1, carta_correo_prueba: 1, acceso_set: 1, lecturas_listar: 1, carta_bloqueo: 1, notif_leer: 1, notif_guardar: 1, push_guardar: 1, push_borrar: 1, notif_prueba: 1, notif_regenerar: 1, respuestas_listar: 1, backup_exportar: 1, backup_restaurar: 1, manana_ver: 1, adviento_listar: 1, adviento_leer: 1, adviento_guardar: 1 };
var ACCIONES_HUB_PUBLICAS = { fb_copiar: 1, fav: 1, correo_set: 1, pend_nota: 1, pend_foto: 1, meta_toggle: 1, capsula_crear: 1, carta_leida: 1, responder: 1, push_registrar: 1, push_quitar: 1, disp_canjear: 1 };

/** Devuelve la respuesta si la acción es del hub; null si no lo es. */
function hubPost_(accion, d) {
  if (!ACCIONES_HUB_PUBLICAS[accion] && !ACCIONES_HUB_ADMIN[accion]) return null;
  // Las acciones de solo lectura NO usan el candado (así el panel no se bloquea a sí mismo ni a ella).
  var SOLO_LEER_ = { estado_panel: 1, fin_leer: 1, fb_copiar: 1, fb_estado: 1, disp_listar: 1, carta_leer: 1, lecturas_listar: 1, respuestas_listar: 1, manana_ver: 1, notif_leer: 1, adviento_listar: 1, adviento_leer: 1, backup_exportar: 1, pend_listar: 1, correos_leer: 1, sistema_estado: 1, ella_admin_leer: 1, mapa_resolver: 1 };
  var lock = null;
  if (!SOLO_LEER_[accion]) { lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, error: 'ocupado' }; }
  try {
    if (accion === 'fb_copiar') return fbCopiar_(d);
    if (accion === 'fav') return favorito_(d);
    if (accion === 'correo_set') return correoSet_(d);
    if (accion === 'pend_nota' || accion === 'pend_foto') return pendienteNuevo_(accion, d);
    if (accion === 'meta_toggle') { var rm = metaToggle_(d); if (rm && rm.ok) CacheService.getScriptCache().remove('hub_v1'); return rm; }
    if (accion === 'capsula_crear') { var rc = capsulaCrear_(d); if (rc && rc.ok) { CacheService.getScriptCache().remove('hub_v1'); registrar_(accion, 'OK'); } return rc; }
    if (accion === 'carta_leida') return cartaLeida_(d);
    if (accion === 'responder') return responder_(d);
    if (accion === 'disp_canjear') return dispCanjear_(d);
    if (accion === 'push_registrar') return pushRegistrar_(d);
    if (accion === 'push_quitar') return pushQuitar_(d);
    var no = autorizarAdmin_(accion, String(d.clave || ''));
    if (no) return no;
    var r;
    if (accion === 'acceso_set') r = accesoSet_(d);
    else if (accion === 'carta_bloqueo') r = cartaBloqueo_(d);
    else if (accion === 'notif_leer') r = notifLeer_();
    else if (accion === 'notif_guardar') r = notifGuardar_(d);
    else if (accion === 'notif_prueba') r = notifPrueba_(d);
    else if (accion === 'notif_regenerar') r = notifRegenerar_(d);
    else if (accion === 'disp_vincular') r = dispVincular_(d);
    else if (accion === 'fb_estado') r = fbEstado_();
    else if (accion === 'fb_sync') r = fbSyncAccion_();
    else if (accion === 'disp_listar') r = dispListar_();
    else if (accion === 'disp_revocar') r = dispRevocar_(d);
    else if (accion === 'push_guardar') r = pushGuardar_(d);
    else if (accion === 'push_borrar') r = pushBorrarConfig_();
    else if (accion === 'respuestas_listar') r = respuestasListar_();
    else if (accion === 'backup_exportar') r = backupExportar_();
    else if (accion === 'estado_panel') r = estadoPanel_();
    else if (accion === 'backup_enviar') r = backupEnviar_();
    else if (accion === 'backup_restaurar') r = backupRestaurar_(d);
    else if (accion === 'manana_ver') r = mananaVer_();
    else if (accion === 'adviento_listar') r = adviento_(true);
    else if (accion === 'adviento_leer') r = adventoDia_(d.dia, true);
    else if (accion === 'fin_leer') r = cartaFin_(d.anio, true);
    else if (accion === 'fin_guardar') r = cartaFinGuardar_(d);
    else if (accion === 'adviento_guardar') r = adventoGuardar_(d);
    else if (accion === 'lecturas_listar') r = lecturasListar_();
    else if (accion === 'foto_guardar') r = fotoGuardar_(d);
    else if (accion === 'lugar_guardar') r = lugarGuardar_(d);
    else if (accion === 'lugar_borrar') r = lugarBorrar_(d);
    else if (accion === 'categoria_agregar') r = categoriaAgregar_(d);
    else if (accion === 'fecha_guardar') r = fechaGuardar_(d);
    else if (accion === 'fecha_borrar') r = borrarFila_(HOJA_FECHAS, d.id);
    else if (accion === 'correos_guardar') r = correosGuardar_(d);
    else if (accion === 'correos_leer') r = { ok: true, correos: correos_(), estado: estadoCorreos_() };
    else if (accion === 'correo_prueba') r = correoPrueba_(d);
    else if (accion === 'recordatorios_activar') r = instalarTrigger_();
    else if (accion === 'carta_guardar') r = cartaGuardar_(d);
    else if (accion === 'carta_leer') r = cartaLeer_(d);
    else if (accion === 'cartas_importar') r = cartasImportar_(d);
    else if (accion === 'pend_listar') r = pendListar_();
    else if (accion === 'pend_aprobar') r = pendAprobar_(d);
    else if (accion === 'pend_rechazar') r = pendRechazar_(d);
    else if (accion === 'foto_drive_admin') r = fotoDrive_(String(d.id || ''), true);
    else if (accion === 'foto_subir') r = fotoSubir_(d);
    else if (accion === 'foto_borrar') r = fotoBorrar_(d);
    else if (accion === 'mapa_resolver') r = mapaResolver_(d);
    else if (accion === 'sorpresa_set') r = aplicarSorpresa_(d.habilitada === true);
    else if (accion === 'meta_guardar') r = metaGuardar_(d);
    else if (accion === 'meta_borrar') r = (hojaAuto_(HOJA_METAS, CAB_METAS), borrarFila_(HOJA_METAS, d.id));
    else if (accion === 'capsula_borrar') r = (hojaAuto_(HOJA_CAPSULAS, CAB_CAPS), borrarFila_(HOJA_CAPSULAS, d.id));
    else if (accion === 'cancion_guardar') r = cancionGuardar_(d);
    else if (accion === 'cancion_borrar') r = (hojaAuto_(HOJA_CANCIONES, CAB_CAN), borrarFila_(HOJA_CANCIONES, d.id));
    else if (accion === 'aniv_guardar') r = anivGuardar_(d);
    else if (accion === 'sistema_estado') r = sistemaEstado_();
    else if (accion === 'sistema_reparar') r = sistemaReparar_();
    else if (accion === 'carta_correo_prueba') r = cartaCorreoPrueba_(d);
    else if (accion === 'ella_admin_leer') r = ellaAdminLeer_();
    else if (accion === 'ella_admin_set') r = ellaAdminSet_(d);
    else r = configGuardar_(d);
    if (r && r.ok) { CacheService.getScriptCache().remove('hub_v1'); registrar_(accion, 'OK'); }
    return r;
  } finally { if (lock) lock.releaseLock(); }
}

/** Favoritos: los puede marcar ella sin clave (solo sobre fotos que existan). */
function favorito_(d) {
  var tipo = d.tipo === 'carta' ? 'carta' : 'foto';
  var archivo = texto_(tipo === 'carta' ? d.fecha : d.archivo, 80);
  if (tipo === 'carta' ? !fechaOk_(archivo) : !archivoOk_(archivo)) return { ok: false, error: 'datos' };
  var sh = hoja_(HOJA_FAVORITOS), v = sh.getDataRange().getValues(), fila = -1;
  for (var i = 1; i < v.length; i++) if (v[i][0] === tipo && String(v[i][1]) === archivo) { fila = i + 1; break; }
  if (d.on === false) { if (fila > 0) sh.deleteRow(fila); }
  else if (fila < 0) {
    if (v.length > MAX_FAVORITOS) return { ok: false, error: 'limite' };
    sh.appendRow([tipo, archivo, marca_()]);
  }
  CacheService.getScriptCache().remove('hub_v1');
  return { ok: true };
}

function fotoGuardar_(d) {
  var archivo = texto_(d.archivo, 80);
  if (!archivoOk_(archivo)) return { ok: false, error: 'datos' };
  var fecha = texto_(d.fecha, 10);
  if (fecha && !fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var cats = (Array.isArray(d.categorias) ? d.categorias : []).map(function (c) { return texto_(c, 30).replace(/,/g, ''); }).filter(String).slice(0, 8).join(', ');
  var fila = [archivo, texto_(d.lugar_id, 40), fecha, cats, texto_(d.nota, 300)];
  var sh = hoja_(HOJA_FOTOS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === archivo) { sh.getRange(i + 1, 1, 1, 5).setValues([fila]); return { ok: true }; }
  sh.appendRow(fila);
  return { ok: true };
}

function lugarGuardar_(d) {
  var nombre = texto_(d.nombre, 80);
  var lat = Number(d.lat), lng = Number(d.lng);
  if (!nombre || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { ok: false, error: 'datos' };
  var fechas = (Array.isArray(d.fechas) ? d.fechas : []).map(function (f) { return texto_(f, 10); });
  for (var k = 0; k < fechas.length; k++) if (!fechaOk_(fechas[k])) return { ok: false, error: 'fecha' };
  var sh = hoja_(HOJA_LUGARES), v = sh.getDataRange().getValues();
  var id = texto_(d.id, 40);
  if (id && !/^[\w\-]+$/.test(id)) return { ok: false, error: 'datos' };
  if (!id) id = 'l' + new Date().getTime().toString(36);
  var estado = d.estado === 'por_visitar' ? 'por_visitar' : 'visitado';
  var fila = [id, nombre, String(lat), String(lng), fechas.slice(0, 60).join(', '), texto_(d.nota, 300), estado];
  if (!String(sh.getRange(1, 7).getValue())) sh.getRange(1, 7).setValue('estado');
  sh.getRange(1, 7, Math.max(sh.getMaxRows(), 2), 1).setNumberFormat('@');
  sh.getRange(1, 3, Math.max(sh.getMaxRows(), 2), 2).setNumberFormat('@');   // lat/lng como texto: no se mezclan con el idioma de la hoja
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) { sh.getRange(i + 1, 1, 1, 7).setValues([fila]); return { ok: true, id: id }; }
  sh.getRange(sh.getLastRow() + 1, 1, 1, 7).setValues([fila]);
  return { ok: true, id: id };
}

function lugarBorrar_(d) {
  var id = texto_(d.id, 40);
  var sh = hoja_(HOJA_LUGARES), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) {
    sh.deleteRow(i + 1);
    // las fotos de ese lugar quedan sin lugar (pasan a "sin clasificar")
    var f = hoja_(HOJA_FOTOS), fv = f.getDataRange().getValues();
    for (var j = 1; j < fv.length; j++) if (String(fv[j][1]) === id) f.getRange(j + 1, 2).setValue('');
    return { ok: true };
  }
  return { ok: false, error: 'datos' };
}

function categoriaAgregar_(d) {
  var n = texto_(d.nombre, 30).replace(/,/g, '').toLowerCase();
  if (!n) return { ok: false, error: 'datos' };
  var sh = hoja_(HOJA_CATEGORIAS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).toLowerCase() === n) return { ok: true };
  sh.appendRow([n]);
  return { ok: true };
}

function configGuardar_(d) {
  if ('fecha_inicio' in d) {
    var f = texto_(d.fecha_inicio, 10);
    if (f && !fechaOk_(f)) return { ok: false, error: 'fecha' };
    escribirConfig_('fecha_inicio', f);
  }
  if ('fecha_conocernos' in d) {
    var fc = texto_(d.fecha_conocernos, 10);
    if (fc && !fechaOk_(fc)) return { ok: false, error: 'fecha' };
    escribirConfig_('fecha_conocernos', fc);
  }
  if ('aniversarios_correo' in d) escribirConfig_('aniversarios_correo', d.aniversarios_correo ? 'TRUE' : 'FALSE');
  if ('correo_ella_edita' in d) escribirConfig_('correo_ella_edita', d.correo_ella_edita ? 'TRUE' : 'FALSE');
  if (d.fn && typeof d.fn === 'object') Object.keys(d.fn).forEach(function (k) { if (k in FN_DEFECTO) escribirConfig_('fn_' + k, d.fn[k] ? 'TRUE' : 'FALSE'); });
  if ('tema' in d && ['auto', 'clasico', 'navidad', 'sanvalentin', 'doce', 'rosa', 'lavanda', 'medianoche', 'atardecer', 'esmeralda', 'oceano'].indexOf(d.tema) >= 0) escribirConfig_('tema', d.tema);
  if ('correo_tema' in d && ['oscuro', 'claro', 'auto'].indexOf(d.correo_tema) >= 0) escribirConfig_('correo_tema', d.correo_tema);
  if ('carta_correo_a' in d && ['ella', 'yo', 'ambos'].indexOf(d.carta_correo_a) >= 0) escribirConfig_('carta_correo_a', d.carta_correo_a);
  if ('linea_aniv' in d) escribirConfig_('linea_aniv', d.linea_aniv ? 'TRUE' : 'FALSE');
  if ('correo_enlace' in d) escribirConfig_('correo_enlace', d.correo_enlace ? 'TRUE' : 'FALSE');
  if ('dias_antes' in d) { var n = Math.round(Number(d.dias_antes)); if (!(n >= 0 && n <= 30)) return { ok: false, error: 'datos' }; escribirConfig_('dias_antes', String(n)); }
  return { ok: true };
}


// ============================ FASE 2 ============================

function hoy_() { return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd'); }
function emailOk_(m) { return /^[^\s@]{1,64}@[^\s@]{1,200}\.[^\s@]{2,}$/.test(m) && m.length <= 120; }
function limitar_(clave, max, seg) {
  var c = CacheService.getScriptCache(), n = Number(c.get(clave) || 0);
  if (n >= max) return false;
  c.put(clave, String(n + 1), seg); return true;
}
function borrarFila_(hoja, id) {
  id = texto_(id, 60);
  var sh = hoja_(hoja), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) { sh.deleteRow(i + 1); return { ok: true }; }
  return { ok: false, error: 'datos' };
}

// ---------------- CARTAS DIARIAS (2027): el texto de un día futuro NUNCA sale del servidor ----------------
/** Lista (solo fecha y título) de las cartas ya disponibles: hoy y días anteriores. */
/** Rango de cartas = primera y última fecha que existen en la hoja CARTAS (así, al importar cartas nuevas el calendario se ajusta solo). */
function rangoCartas_() {
  var a = '', b = '';
  filas_(HOJA_CARTAS).forEach(function (r) { var f = String(r[0]).trim(); if (fechaOk_(f)) { if (!a || f < a) a = f; if (!b || f > b) b = f; } });
  return { inicio: a || CARTAS_INICIO, fin: b || CARTAS_FIN };
}
function cartasDias_() {
  sembrarCartas_();
  var hoy = hoy_(), out = [], rg = rangoCartas_(), bl = cartasBloq_(), bls = [];
  filas_(HOJA_CARTAS).forEach(function (r) {
    if (r[0] && r[0] <= hoy && fechaOk_(r[0]) && String(r[2]).trim()) { if (bl[r[0]]) bls.push(r[0]); else out.push({ fecha: r[0], titulo: r[1] }); }
  });
  return { ok: true, hoy: hoy, inicio: rg.inicio, fin: rg.fin, disponibles: out, bloqueadas: bls };
}
function cartaDia_(fecha) {
  if (!fechaOk_(fecha) || fecha < CARTAS_MIN || fecha > CARTAS_MAX) return { ok: false, error: 'fecha' };
  var hoy = hoy_();
  if (fecha > hoy) return { ok: true, bloqueada: true, fecha: fecha, hoy: hoy };
  if (cartasBloq_()[fecha]) return { ok: true, bloqueada: true, manual: true, fecha: fecha, hoy: hoy };
  var f = filas_(HOJA_CARTAS);
  for (var i = 0; i < f.length; i++) if (f[i][0] === fecha) {
    if (!String(f[i][2]).trim()) return { ok: true, vacia: true, fecha: fecha, hoy: hoy };
    return { ok: true, fecha: fecha, hoy: hoy, titulo: f[i][1], texto: f[i][2] };
  }
  return { ok: true, vacia: true, fecha: fecha, hoy: hoy };
}
function cartaGuardar_(d) {
  var fecha = texto_(d.fecha, 10);
  if (!fechaOk_(fecha) || fecha < CARTAS_MIN || fecha > CARTAS_MAX) return { ok: false, error: 'fecha' };
  var titulo = texto_(d.titulo, 120), texto = String(d.texto == null ? '' : d.texto).replace(/\r/g, '').slice(0, 4000);
  var sh = hoja_(HOJA_CARTAS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === fecha) { sh.getRange(i + 1, 1, 1, 3).setValues([[fecha, titulo, texto]]); return { ok: true }; }
  sh.appendRow([fecha, titulo, texto]);
  return { ok: true };
}
/** Importa varias cartas a la vez: d.cartas = [{fecha, titulo, texto}, ...] */
function cartasImportar_(d) {
  var lista = Array.isArray(d.cartas) ? d.cartas.slice(0, 40) : [];
  var sh = hoja_(HOJA_CARTAS), v = sh.getDataRange().getValues(), idx = {}, n = 0;
  for (var i = 1; i < v.length; i++) idx[String(v[i][0])] = i + 1;
  for (var k = 0; k < lista.length; k++) {
    var c = lista[k], fecha = texto_(c.fecha, 10);
    if (!fechaOk_(fecha) || fecha < CARTAS_MIN || fecha > CARTAS_MAX) continue;
    var fila = [fecha, texto_(c.titulo, 120), String(c.texto == null ? '' : c.texto).replace(/\r/g, '').slice(0, 4000)];
    if (idx[fecha]) sh.getRange(idx[fecha], 1, 1, 3).setValues([fila]); else { sh.appendRow(fila); idx[fecha] = sh.getLastRow(); }
    n++;
  }
  return { ok: true, importadas: n };
}

// ---------------- FECHAS IMPORTANTES y CORREOS ----------------
function fechaGuardar_(d) {
  var titulo = texto_(d.titulo, 100), fecha = texto_(d.fecha, 10);
  if (!titulo) return { ok: false, error: 'datos' };
  if (!fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var avisar = ['ambos', 'ella', 'yo', 'nadie'].indexOf(d.avisar) >= 0 ? d.avisar : 'ambos';
  var dias = Math.round(Number(d.dias_antes)); if (!(dias >= 0 && dias <= 30)) dias = 1;
  var id = texto_(d.id, 40); if (id && !/^[\w\-]+$/.test(id)) return { ok: false, error: 'datos' };
  if (!id) id = 'f' + new Date().getTime().toString(36);
  var fila = [id, titulo, fecha, texto_(d.nota, 300), d.repite ? 'TRUE' : 'FALSE', avisar, String(dias)];
  var sh = hoja_(HOJA_FECHAS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) { sh.getRange(i + 1, 1, 1, 7).setValues([fila]); return { ok: true, id: id }; }
  sh.appendRow(fila);
  return { ok: true, id: id };
}
function correos_() {
  var o = { yo: '', ella: '' };
  filas_(HOJA_CORREOS).forEach(function (r) { if (r[0] === 'yo' || r[0] === 'ella') o[r[0]] = String(r[1]).trim(); });
  return o;
}
function guardarCorreo_(rol, correo) {
  var sh = hoja_(HOJA_CORREOS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === rol) { sh.getRange(i + 1, 2).setValue(correo); return; }
  sh.appendRow([rol, correo]);
}
function correosGuardar_(d) {
  var tieneYo = ('yo' in d), tieneElla = ('ella' in d);
  var yo = tieneYo ? texto_(d.yo, 120) : '', ella = tieneElla ? texto_(d.ella, 120) : '';
  if ((yo && !emailOk_(yo)) || (ella && !emailOk_(ella))) return { ok: false, error: 'correo' };
  if (tieneYo) guardarCorreo_('yo', yo);
  if (tieneElla) guardarCorreo_('ella', ella);
  return { ok: true };
}
/** Ella puede poner SU correo sin clave (solo el suyo); recibe un aviso de confirmación. */
function correoSet_(d) {
  var m = texto_(d.correo, 120);
  if (!emailOk_(m)) return { ok: false, error: 'correo' };
  if (!esVerdadero_(leerConfig_().correo_ella_edita !== undefined ? leerConfig_().correo_ella_edita : 'TRUE') && correos_().ella) return { ok: false, error: 'no' };
  if (!limitar_('correo_set', 5, 3600)) return { ok: false, error: 'limite' };
  guardarCorreo_('ella', m);
  try { mandar_(m, 'Listo, mi amor 💌', 'Este correo quedó guardado para recibir los recordatorios de nuestras fechas importantes. Te amo.', { icono: '&#128140;', titulo: '¡Listo, mi amor!', texto: 'Este correo quedó guardado para recibir los recordatorios de nuestras fechas importantes.', boton: 'Ir a nuestro rincón' }); } catch (x) { console.error('correo_set: ' + x); }
  return { ok: true };
}
var SITIO_URL = 'https://sitiosv.github.io/NUESTRO-RINCON-/';
// Enlace de los correos: apunta a Google (script.google.com), que Gmail no bloquea; esa página abre el sitio.
var ENLACE_CORREO = 'https://script.google.com/macros/s/AKfycbzim9NIUvePX36k1ejl9iBMWE8pl_A9PJi4XyF6OlsGNWv8XNpnMDrqFRkb0utQ9dxhPg/exec?action=ir';
function enlaceCorreo_() {
  try { return esVerdadero_(leerConfig_().correo_enlace) ? ENLACE_CORREO : ''; } catch (e) { return ''; }
}
function sitioUrl_() {
  var u = SITIO_URL; try { var cu = leerConfig_().sitio_url; if (cu && /^https:\/\//.test(String(cu))) u = String(cu); } catch (e) {}
  return u;
}
/** Página puente: muestra un botón que abre el sitio real. */
function irAlSitio_() {
  var u = sitioUrl_(); u += (u.indexOf('?') < 0 ? '?' : '&') + 'intro=1';   // al abrir desde el correo se reproduce el calendario (clip, clip…) y el "te amo" del día
  var h = '<!doctype html><html lang="es"><head><base target="_top"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nuestro Rincón</title></head>' +
    '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#3a0f24;font-family:Georgia,serif;text-align:center;color:#fff5e9">' +
    '<div style="padding:24px"><div style="font-size:44px;color:#e8607f">&hearts;</div><h2 style="margin:.4em 0">Nuestro Rincón</h2>' +
    '<a href="' + htmlEsc_(u) + '" target="_top" style="display:inline-block;margin-top:14px;padding:14px 30px;border-radius:999px;background:#d4af37;color:#3a0f24;font-weight:700;text-decoration:none;font-size:17px">Abrir nuestro rincón &#128140;</a></div>' +
    '<script>try{window.top.location.href=' + JSON.stringify(u) + ';}catch(e){}</script></body></html>';
  return HtmlService.createHtmlOutput(h).setTitle('Nuestro Rincón').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function fechaLarga_(k) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || '')); if (!m) return String(k || '');
  var M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  return Number(m[3]) + ' de ' + M[Number(m[2]) - 1] + ' de ' + m[1];
}
function htmlEsc_(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/**
 * Correo con diseño: tarjeta crema sobre fondo vino, corazones, caja con la fecha y botón al sitio.
 * o = { icono, titulo, cuando, fecha, texto, boton }
 */
function correoHtml_(o) {
  var cfgc = {}; try { cfgc = leerConfig_(); } catch (e) {}
  var tema = ['claro', 'oscuro', 'auto'].indexOf(String(cfgc.correo_tema)) >= 0 ? String(cfgc.correo_tema) : 'oscuro';
  var url = enlaceCorreo_(), conEnlace = !!url;
  var VINO = '#3a0f24', CREMA = '#fff5e9', ORO = '#d4af37', ROSA = '#e8607f', TEXTO = '#4a2a38';
  var f = "Georgia,'Times New Roman',serif";
  // oscuro: fondo vino y tarjeta crema · claro/auto: fondo crema suave y tarjeta blanca (auto añade modo oscuro donde el programa de correo lo permite)
  var FONDO = tema === 'oscuro' ? VINO : '#fbeee3', TARJETA = tema === 'oscuro' ? CREMA : '#ffffff', PIE = tema === 'oscuro' ? '#d9b8c4' : '#8a5a6c';
  var izq = o.alinear === 'left', al = izq ? 'left' : 'center';
  var cuadro = (o.cuando || o.fecha)
    ? '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:18px auto 6px"><tr><td class="o-box" style="border:2px dashed ' + ORO + ';border-radius:14px;padding:12px 26px;background:#fffaf2;text-align:center">' +
      (o.cuando ? '<div style="font:700 20px ' + f + ';color:' + ROSA + '">' + htmlEsc_(o.cuando) + '</div>' : '') +
      (o.fecha ? '<div class="o-text" style="font:14px ' + f + ';color:' + TEXTO + ';margin-top:3px">' + htmlEsc_(o.fecha) + '</div>' : '') + '</td></tr></table>'
    : '';
  var parrafos = o.texto ? String(o.texto).replace(/\r/g, '').split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(String) : [];
  var texto = parrafos.length
    ? '<div class="o-text" style="font:17px/1.7 ' + f + ';color:' + TEXTO + ';text-align:' + al + ';margin:16px 4px 0">' +
      parrafos.map(function (p, i) { return '<p style="margin:0 0 14px">' + (izq && i === 0 && p.length > 40 ? '<span style="font:700 34px/0.9 ' + f + ';color:' + ROSA + ';float:left;padding:4px 7px 0 0">' + htmlEsc_(p.charAt(0)) + '</span>' + htmlEsc_(p.slice(1)) : htmlEsc_(p)).replace(/\n/g, '<br>') + '</p>'; }).join('') + '</div>'
    : '';
  var boton = !conEnlace ? '' : '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:22px auto 4px"><tr><td align="center" bgcolor="' + ORO + '" style="border-radius:999px"><a href="' + htmlEsc_(url) + '" target="_blank" style="display:inline-block;padding:14px 30px;font:700 16px ' + f + ';color:' + VINO + ';text-decoration:none;border-radius:999px">' + htmlEsc_(o.boton || 'Abrir nuestro rincón') + ' &#128140;</a></td></tr></table>';
  var estiloOscuro = tema === 'auto'
    ? '<style>@media (prefers-color-scheme: dark){.o-bg{background:#2a0b19 !important}.o-card{background:#3a1626 !important}.o-title{color:#f7e29c !important}.o-text{color:#f3dfe6 !important}.o-foot{color:#d9b8c4 !important}.o-box{background:#4a2033 !important}}</style>'
    : '';
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' + estiloOscuro + '</head><body class="o-bg" style="margin:0;padding:0;background:' + FONDO + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + FONDO + '" class="o-bg" style="background:' + FONDO + '"><tr><td align="center" style="padding:26px 12px">' +
    '<div style="font:22px ' + f + ';color:' + ROSA + ';letter-spacing:10px;margin-bottom:10px">&hearts; &hearts; &hearts;</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="background:' + ORO + ';border-radius:22px;padding:3px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="o-card" bgcolor="' + TARJETA + '" style="background:' + TARJETA + ';border-radius:20px;padding:30px 24px">' +
    '<div style="text-align:center;font:46px/1 ' + f + ';color:' + ROSA + '">' + (o.icono || '&hearts;') + '</div>' +
    '<div class="o-title" style="text-align:center;font:italic 700 26px/1.25 ' + f + ';color:' + VINO + ';margin-top:12px">' + htmlEsc_(o.titulo || 'Nuestro Rincón') + '</div>' +
    '<div style="text-align:center;color:' + ORO + ';font:18px ' + f + ';letter-spacing:6px;margin-top:8px">&mdash; &hearts; &mdash;</div>' +
    cuadro + texto + boton +
    '<div style="text-align:center;font:italic 15px ' + f + ';color:' + ROSA + ';margin-top:18px">Te amo, mi reina &hearts;</div>' +
    '</td></tr></table></td></tr></table>' +
    '<div class="o-foot" style="font:12px ' + f + ';color:' + PIE + ';margin-top:18px;line-height:1.6">Un aviso hecho con mucho cariño desde <b style="color:' + ORO + '">Nuestro Rincón</b></div>' +
    '<div style="font:16px ' + f + ';color:' + ROSA + ';letter-spacing:8px;margin-top:10px">&hearts; &hearts; &hearts;</div>' +
    '</td></tr></table></body></html>';
}

function mandar_(a, asunto, cuerpo, ext) {
  var lk = enlaceCorreo_(), plano = cuerpo + '\n\n' + (lk ? 'Abre nuestro rincón: ' + lk : 'Con amor, Nuestro Rincón');
  var html = ''; try { html = correoHtml_(ext || { titulo: asunto, texto: cuerpo }); } catch (e) { console.error('html correo: ' + e); }
  var errores = [];
  // 1) MailApp con diseño   2) MailApp solo texto (sin nombre ni HTML)   3) GmailApp (respaldo)
  try { var o = { to: a, subject: asunto, body: plano, name: 'Nuestro Rincon' }; if (html) o.htmlBody = html; MailApp.sendEmail(o); return; } catch (e1) { errores.push('MailApp: ' + e1); console.error(errores[errores.length - 1]); }
  try { MailApp.sendEmail(a, asunto, plano); return; } catch (e2) { errores.push('MailApp simple: ' + e2); console.error(errores[errores.length - 1]); }
  try { var g = { name: 'Nuestro Rincon' }; if (html) g.htmlBody = html; GmailApp.sendEmail(a, asunto, plano, g); return; } catch (e3) { errores.push('GmailApp: ' + e3); console.error(errores[errores.length - 1]); }
  throw new Error(errores.join(' | '));
}

/** ext (opcional) = { icono, titulo, cuando, fecha, texto, boton } para el diseño del correo. */
function enviar_(rol, asunto, cuerpo, ext) {
  var c = correos_();
  if (rol === 'ambos') { var n = 0; if (c.yo) { mandar_(c.yo, asunto, cuerpo, ext); n++; } if (c.ella) { mandar_(c.ella, asunto, cuerpo, ext); n++; } return n; }
  if (c[rol]) { mandar_(c[rol], asunto, cuerpo, ext); return 1; }
  return 0;
}
function correoPrueba_(d) {
  var c = correos_(), rol = (d && (d.rol === 'yo' || d.rol === 'ella')) ? d.rol : 'ambos';
  if (rol === 'ambos' ? (!c.yo && !c.ella) : !c[rol]) return { ok: false, error: 'sin-correos' };
  var n = 0;
  try { n = enviar_(rol, '💌 Prueba de recordatorio', 'Si lees esto, los recordatorios por correo funcionan. Te amo ❤️', { icono: '&#9993;', titulo: 'Prueba de recordatorio', texto: 'Si lees esto, los recordatorios por correo funcionan. Así se verán los avisos de nuestras fechas importantes.' }); }
  catch (x) { registrar_('correo_prueba', 'ERROR: ' + x); return { ok: false, error: 'envio', detalle: String(x).slice(0, 300) }; }
  var cuota = null; try { cuota = MailApp.getRemainingDailyQuota(); } catch (q) {}
  return { ok: true, enviados: n, cuota: cuota };
}
function diasEntre_(a, b) { // a, b = 'yyyy-mm-dd'
  var p = a.split('-').map(Number), q = b.split('-').map(Number);
  return Math.round((Date.UTC(q[0], q[1] - 1, q[2]) - Date.UTC(p[0], p[1] - 1, p[2])) / 86400000);
}
function pad2_(n) { return (n < 10 ? '0' : '') + n; }
function diasMes_(y, m) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); }
/** Próxima ocurrencia (>= hoy) de una fecha que se repite cada año. */
function proximaAnual_(fecha, hoy) {
  var p = fecha.split('-').map(Number), y = Number(hoy.slice(0, 4));
  for (var k = 0; k < 2; k++) {
    var yy = y + k, dd = Math.min(p[2], diasMes_(yy, p[1] - 1)), f = yy + '-' + pad2_(p[1]) + '-' + pad2_(dd);
    if (f >= hoy) return f;
  }
  return fecha;
}
function proximoAnivMensual_(inicio, hoy) {
  var p = inicio.split('-').map(Number);
  for (var n = 1; n < 2400; n++) {
    var tm = p[1] - 1 + n, y = p[0] + Math.floor(tm / 12), m = tm % 12;
    var f = y + '-' + pad2_(m + 1) + '-' + pad2_(Math.min(p[2], diasMes_(y, m)));
    if (f >= hoy) return { n: n, fecha: f };
  }
  return null;
}
/** Se ejecuta sola cada día (trigger). Envía el aviso "N días antes" y el del propio día, una sola vez. */
function enviarRecordatorios() {
  var cfg = leerConfig_(), hoy = hoy_(), props = PropertiesService.getScriptProperties();
  var enviados = []; try { enviados = JSON.parse(props.getProperty('ENVIADOS') || '[]'); } catch (x) { enviados = []; }
  var items = itemsRecordatorio_(cfg, hoy);
  var cuenta = 0;
  var mailFechas = cfg.correo_fechas === undefined || cfg.correo_fechas === '' || esVerdadero_(cfg.correo_fechas);
  items.forEach(function (it) {
    if (!mailFechas) return;
    var dias = diasEntre_(hoy, it.fecha);
    if (dias < 0 || (dias !== 0 && dias !== it.antes)) return;
    var clave = it.id + '|' + it.fecha + '|' + dias;
    if (enviados.indexOf(clave) >= 0) return;
    var cuando = dias === 0 ? 'HOY' : dias === 1 ? 'mañana' : 'en ' + dias + ' días';
    var cuerpo = '💌 ' + it.titulo + ' — ' + cuando + ' (' + it.fecha + ')' + (it.nota ? '\n\n' + it.nota : '') + '\n\nCon amor ❤️';
    try { cuenta += enviar_(it.avisar, '💌 Recordatorio: ' + it.titulo + ' (' + cuando + ')', cuerpo, { icono: /juntos/.test(it.titulo) ? '&#127874;' : '&#128140;', titulo: it.titulo, cuando: cuando === 'HOY' ? 'Es HOY' : cuando.charAt(0).toUpperCase() + cuando.slice(1), fecha: fechaLarga_(it.fecha), texto: it.nota || 'No lo olvides, mi amor. Te lo recuerdo con todo mi cariño.', boton: 'Abrir nuestro rincón' }); enviados.push(clave); }
    catch (x) { console.error('recordatorio: ' + x); registrar_('recordatorio', 'ERROR: ' + x); }
  });
  props.setProperty('ENVIADOS', JSON.stringify(enviados.slice(-300)));
  if (cuenta) registrar_('recordatorios', 'enviados: ' + cuenta);
  try { if ((cfg.correo_anual === undefined || cfg.correo_anual === '' || esVerdadero_(cfg.correo_anual)) && hoy.slice(5) === '12-31' && enviados.indexOf('anual|' + hoy) < 0) { enviar_('ambos', '✨ Nuestro año ' + hoy.slice(0, 4), 'Ya está listo el resumen de nuestro año: ' + sitioUrl_() + 'resumen.html\n\nCon amor ❤️', { icono: '&#10024;', titulo: 'Nuestro año ' + hoy.slice(0, 4), cuando: 'hoy', texto: 'Ya está listo el resumen de nuestro año. Ábrelo desde el sitio: Nuestro año.' }); enviados.push('anual|' + hoy); props.setProperty('ENVIADOS', JSON.stringify(enviados.slice(-300))); } } catch (x) { registrar_('anual', 'ERROR: ' + x); }
  try { notificarDiario_(hoy, enviados, props); } catch (x) { registrar_('notif', 'ERROR: ' + x); }
  try { enviarCartaDelDia_(); } catch (x) { console.error('carta del día: ' + x); registrar_('carta_correo', 'ERROR: ' + x); }
  if (fcmSA_()) fbSincronizarTodoSeguro_();
}
/** Lista de avisos (fechas + aniversario mensual) con su próxima fecha. */
function itemsRecordatorio_(cfg, hoy) {
  var items = [], defecto = Number(cfg.dias_antes);
  if (!(defecto >= 0)) defecto = 1;
  filas_(HOJA_FECHAS).forEach(function (r) {
    if (!r[0] || !fechaOk_(r[2]) || r[5] === 'nadie') return;
    var f = esVerdadero_(r[4]) ? proximaAnual_(r[2], hoy) : r[2];
    items.push({ id: r[0], titulo: r[1], fecha: f, nota: r[3], avisar: r[5] || 'ambos', antes: r[6] === '' ? defecto : Number(r[6]) });
  });
  if (esVerdadero_(cfg.aniversarios_correo) && fechaOk_(String(cfg.fecha_inicio))) {
    var a = proximoAnivMensual_(String(cfg.fecha_inicio), hoy);
    if (a) items.push({ id: 'aniv' + a.n, titulo: a.n % 12 === 0 ? (a.n / 12) + (a.n === 12 ? ' año' : ' años') + ' juntos' : a.n + (a.n === 1 ? ' mes' : ' meses') + ' juntos', fecha: a.fecha, nota: '', avisar: 'ambos', antes: defecto });
  }
  return items;
}
/** Estado para el administrador de correos. */
function estadoCorreos_() {
  var hoy = hoy_(), cfg = leerConfig_(), trig = false;
  try { trig = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'enviarRecordatorios'; }); } catch (x) {}
  var prox = itemsRecordatorio_(cfg, hoy).map(function (it) {
    var dias = diasEntre_(hoy, it.fecha);
    return { titulo: it.titulo, fecha: it.fecha, dias: dias, avisar: it.avisar, antes: it.antes, aviso_en: dias - it.antes };
  }).filter(function (it) { return it.dias >= 0; }).sort(function (a, b) { return a.dias - b.dias; }).slice(0, 6);
  var cuota = null; try { cuota = MailApp.getRemainingDailyQuota(); } catch (x) {}
  return { trigger: trig, cuota: cuota, hoy: hoy, proximos: prox };
}

/** Crea (una sola vez) el disparador diario de las 8:00 a. m. */
function instalarTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'enviarRecordatorios') ScriptApp.deleteTrigger(t); });
  var hr = Number(leerConfig_().notif_hora); if (!(hr >= 0 && hr <= 23)) hr = 8;
  ScriptApp.newTrigger('enviarRecordatorios').timeBased().atHour(hr).nearMinute(0).everyDays(1).inTimezone(ZONA).create();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'respaldoSemanal') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('respaldoSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).inTimezone(ZONA).create();
  return { ok: true };
}
/** Ejecútala UNA vez desde el editor para conceder los permisos (correo, Drive y disparadores). */
function autorizar() {
  console.log('Cuota de correos hoy: ' + MailApp.getRemainingDailyQuota());
  console.log('Carpeta de fotos: ' + carpetaFotos_().getName());
  console.log('Disparadores: ' + ScriptApp.getProjectTriggers().length);
  instalarTrigger_();
  console.log('Recordatorio diario (8:00 a. m.) activado.');
}

// ---------------- LO QUE ELLA PUEDE AGREGAR (pendiente hasta que yo apruebe) ----------------
function carpetaFotos_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('CARPETA_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) { /* se crea otra */ } }
  var f = DriveApp.createFolder('Rincon_fotos_privadas');
  props.setProperty('CARPETA_ID', f.getId());
  return f;
}
function pendientesActivos_() {
  return filas_(HOJA_PEND).filter(function (r) { return r[8] === 'pendiente'; }).length;
}
function pendienteNuevo_(accion, d) {
  if (!limitar_('pend', 20, 3600)) return { ok: false, error: 'limite' };
  if (pendientesActivos_() >= MAX_PENDIENTES) return { ok: false, error: 'lleno' };
  var fecha = texto_(d.fecha, 10);
  if (fecha && !fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var lugar = texto_(d.lugar_id, 40), cat = texto_(d.categoria, 30).replace(/,/g, '');
  var id = 'p' + new Date().getTime().toString(36) + Math.floor(Math.random() * 1000).toString(36);
  var texto = texto_(d.texto, 600), driveId = '';
  if (accion === 'pend_nota') {
    if (!texto) return { ok: false, error: 'datos' };
  } else {
    var b64 = String(d.imagen || '').replace(/^data:image\/jpeg;base64,/, '');
    if (!b64 || b64.length > MAX_UPLOAD) return { ok: false, error: 'tamano' };
    var bytes;
    try { bytes = Utilities.base64Decode(b64); } catch (x) { return { ok: false, error: 'datos' }; }
    if (bytes.length > MAX_FOTO_BYTES || bytes.length < 200) return { ok: false, error: 'tamano' };
    // solo JPEG (firma FF D8 FF)
    if ((bytes[0] & 255) !== 255 || (bytes[1] & 255) !== 216 || (bytes[2] & 255) !== 255) return { ok: false, error: 'tipo' };
    var file = carpetaFotos_().createFile(Utilities.newBlob(bytes, 'image/jpeg', id + '.jpg'));
    driveId = file.getId();
  }
  hoja_(HOJA_PEND).appendRow([id, accion === 'pend_nota' ? 'nota' : 'foto', texto, driveId, lugar, fecha, cat, marca_(), 'pendiente']);
  registrar_(accion, 'pendiente ' + id);
  return { ok: true };
}
function pendListar_() {
  var out = filas_(HOJA_PEND).filter(function (r) { return r[8] === 'pendiente'; }).map(function (r) {
    return { id: r[0], tipo: r[1], texto: r[2], drive_id: r[3], lugar_id: r[4], fecha: r[5], categoria: r[6], creado: r[7] };
  });
  return { ok: true, pendientes: out };
}
function pendFila_(id) {
  var sh = hoja_(HOJA_PEND), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) return { sh: sh, fila: i + 1, r: v[i] };
  return null;
}
function pendAprobar_(d) {
  var p = pendFila_(texto_(d.id, 60));
  if (!p || p.r[8] !== 'pendiente') return { ok: false, error: 'datos' };
  var fecha = texto_(d.fecha, 10); if (fecha && !fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var lugar = texto_(d.lugar_id, 40);
  p.sh.getRange(p.fila, 5, 1, 2).setValues([[lugar, fecha]]);
  if (p.r[1] === 'foto') {
    var cats = (Array.isArray(d.categorias) ? d.categorias : []).map(function (c) { return texto_(c, 30).replace(/,/g, ''); }).filter(String).slice(0, 8);
    hoja_(HOJA_FOTOS).appendRow(['drive_' + p.r[3], lugar, fecha, cats.join(', '), texto_(d.nota != null ? d.nota : p.r[2], 300)]);
  }
  p.sh.getRange(p.fila, 9).setValue('aprobado');
  return { ok: true };
}
function pendRechazar_(d) {
  var p = pendFila_(texto_(d.id, 60));
  if (!p || p.r[8] !== 'pendiente') return { ok: false, error: 'datos' };
  if (p.r[1] === 'foto' && p.r[3]) { try { DriveApp.getFileById(String(p.r[3])).setTrashed(true); } catch (x) { console.error('papelera: ' + x); } }
  p.sh.getRange(p.fila, 9).setValue('rechazado');
  return { ok: true };
}
/** Entrega una foto de Drive como data-URI. Público: solo fotos ya aprobadas. Admin: también las pendientes. */
function fotoDrive_(id, esAdmin) {
  if (!/^[\w\-]{10,80}$/.test(id)) return { ok: false, error: 'datos' };
  var permitido = esAdmin;
  if (!permitido) permitido = filas_(HOJA_FOTOS).some(function (r) { return r[0] === 'drive_' + id || r[5] === id; });
  if (!permitido) return { ok: false, error: 'no' };
  try {
    var blob = DriveApp.getFileById(id).getBlob();
    return { ok: true, data: 'data:image/jpeg;base64,' + Utilities.base64Encode(blob.getBytes()) };
  } catch (x) { return { ok: false, error: 'no' }; }
}

/** Lectura de una carta (cualquier día) para el editor del administrador. */
function cartaLeer_(d) {
  var fecha = texto_(d.fecha, 10);
  if (!fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var f = filas_(HOJA_CARTAS);
  for (var i = 0; i < f.length; i++) if (f[i][0] === fecha) return { ok: true, fecha: fecha, titulo: f[i][1], texto: f[i][2] };
  return { ok: true, fecha: fecha, titulo: '', texto: '' };
}


// ---------------- v15: cartas del 29/11 al 12/12/2026 (sembradas), lecturas y modo libre ----------------
var CARTAS_SEMILLA_ = [["2026-11-29", "Para ti, preciosa", "Ya casi termina el mes, y quiero agradecerte por cada momento.\n\nPor las risas, las conversaciones y los abrazos.\n\nCada recuerdo contigo es un tesoro. ❤️\n\nCada momento contigo es un tesoro. ❤️"], ["2026-11-30", "Para mi persona favorita", "Prometí regalarte flores cada mes, y hoy te recuerdo esa promesa.\n\nPorque mereces cosas lindas, y quiero dártelas todas.\n\nTú eres mi flor favorita. ❤️\n\nEres mi flor favorita. ❤️"], ["2026-12-01", "Para ti, mi cielo", "Empieza diciembre y lo primero que quiero es dedicártelo a ti.\n\nQue este mes esté lleno de luces, abrazos y momentos que no se olviden.\n\nContigo, la Navidad ya se siente más cálida. ❤️\n\nContigo todo brilla más. ❤️"], ["2026-12-02", "Para quien me hace feliz", "Te pienso más de lo que imaginas.\n\nEn lo que haces, en cómo estás y en lo mucho que quiero verte feliz.\n\nTu felicidad es la mía. ❤️\n\nTu felicidad es la mía. ❤️"], ["2026-12-03", "Para ti, mi vida", "Gracias por ser tan tú.\n\nCon tus detalles, tus ocurrencias y tu manera tan linda de querer.\n\nNo cambies nunca, mi amor. ❤️\n\nMe encanta cómo eres. ❤️"], ["2026-12-04", "Para mi razón de sonreír", "Si algún día el mundo se siente pesado, ven conmigo.\n\nTe prometo un abrazo, una escucha atenta y todo mi cariño.\n\nNo estás sola, nunca. ❤️\n\nNunca estás sola. ❤️"], ["2026-12-05", "Para ti, con todo mi cariño", "Eres la persona con la que quiero compartir mis mejores noticias.\n\nY también con la que quiero atravesar los días complicados.\n\nContigo, todo es posible. ❤️\n\nContigo todo es posible. ❤️"], ["2026-12-06", "Para alguien especial", "Hoy quiero hacerte una promesa sencilla: seguir enamorándote.\n\nCon detalles, con palabras y con acciones, cada día.\n\nPorque tú lo mereces todo. ❤️\n\nSeguiré enamorándote. ❤️"], ["2026-12-07", "Para ti, preciosa", "Mi corazón tiene un lugar especial y está ocupado por ti.\n\nEse lugar es tuyo, y siempre lo será.\n\nTe quiero muchísimo. ❤️\n\nMi corazón tiene tu nombre. ❤️"], ["2026-12-08", "Para mi persona favorita", "Hay cosas que no se pueden explicar, como lo que siento cuando te veo.\n\nEs calma, es alegría y son ganas de abrazarte fuerte.\n\nEso eres tú para mí. ❤️\n\nEres calma y alegría. ❤️"], ["2026-12-09", "Para ti, mi cielo", "Contigo aprendí que el amor es cuidar, escuchar y estar presente.\n\nY quiero hacerlo bien, siempre para ti.\n\nGracias por enseñarme a querer así. ❤️\n\nContigo aprendí a querer. ❤️"], ["2026-12-10", "Para quien me hace feliz", "Cada día que pasa me emociona más lo que viene.\n\nHay algo muy bonito esperándote al final de este camino de mensajes.\n\nPronto lo sabrás, mi amor. ❤️\n\nLo mejor está por llegar. ❤️"], ["2026-12-11", "Para ti, mi vida", "Mañana es un día muy especial, y no puedo esperar.\n\nQuiero que sepas que cada mensaje que te dejé nació del corazón.\n\nGracias por leerlos todos, mi vida. ❤️\n\nMañana es nuestro día. ❤️"], ["2026-12-12", "Para ti, hoy y siempre", "Estos últimos días hemos pasado mucho tiempo juntos, y quiero hacerte una promesa.\n\nPrometo amarte sobre todas las cosas, buscar siempre las salidas que nos beneficien e intentar ser cada día mejor.\n\nEste regalo es mi promesa de que mi amor jamás será menos con el tiempo que convivamos; nace de lo más profundo de mí para demostrarte cuánto te amo.\n\nGracias por quedarte y por dejarte amar. Eres lo más bonito que me ha pasado, mi vida. ❤️\n\nTe amo, hoy y siempre. ❤️"]];
/** Crea (solo si no existen) las cartas del 29/11 al 12/12 de 2026, las mismas del calendario secreto del regalo. */
function sembrarCartas_() {
  var cache = CacheService.getScriptCache();
  if (cache.get('semilla_v15')) return;
  try {
    var sh = hoja_(HOJA_CARTAS), v = sh.getDataRange().getValues(), ya = {};
    for (var i = 1; i < v.length; i++) ya[String(v[i][0])] = 1;
    CARTAS_SEMILLA_.forEach(function (c) { if (!ya[c[0]]) sh.appendRow([c[0], c[1], c[2]]); });
    cache.put('semilla_v15', '1', 21600);
  } catch (x) { /* se reintenta en la próxima llamada */ }
}

var HOJA_LECT = 'LECTURAS', CAB_LECT = ['fecha', 'primera', 'ultima', 'veces'];
/** Ella abrió una carta (solo cartas ya disponibles). Guarda primera/última lectura y cuántas veces. */
function cartaLeida_(d) {
  var fecha = texto_(d.fecha, 10);
  if (!fechaOk_(fecha) || fecha > hoy_()) return { ok: false, error: 'fecha' };
  if (!limitar_('lect', 300, 3600)) return { ok: false, error: 'limite' };
  var sh = hojaAuto_(HOJA_LECT, CAB_LECT), v = sh.getDataRange().getValues(), ahora = marca_();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === fecha) {
    sh.getRange(i + 1, 3, 1, 2).setValues([[ahora, (Number(v[i][3]) || 0) + 1]]);
    return { ok: true };
  }
  sh.appendRow([fecha, ahora, ahora, 1]);
  CacheService.getScriptCache().remove('hub_v1');
  return { ok: true, primera: true };
}
/** Para el administrador: todas las cartas (también futuras) con su estado de lectura. */
function lecturasListar_() {
  var lect = {}, hoy = hoy_(), bl2 = cartasBloq_();
  hojaAuto_(HOJA_LECT, CAB_LECT);
  filas_(HOJA_LECT).forEach(function (r) { if (r[0]) lect[String(r[0])] = { primera: String(r[1]), ultima: String(r[2]), veces: Number(r[3]) || 0 }; });
  var fbl = fbLecturas_();   // vistas guardadas en Firebase: se suman a las de la hoja
  Object.keys(fbl).forEach(function (k) { var a = lect[k], b = fbl[k]; lect[k] = !a ? b : { primera: a.primera && a.primera < b.primera ? a.primera : b.primera, ultima: a.ultima > b.ultima ? a.ultima : b.ultima, veces: a.veces + b.veces }; });
  sembrarCartas_();
  var cartas = [];
  filas_(HOJA_CARTAS).forEach(function (r) {
    var f = String(r[0]).trim(); if (!fechaOk_(f)) return;
    var l = lect[f];
    cartas.push({ fecha: f, titulo: String(r[1] || ''), escrita: !!String(r[2]).trim(), bloqueada: !!bl2[f], leida: !!l, primera: l ? l.primera : '', ultima: l ? l.ultima : '', veces: l ? l.veces : 0, futura: f > hoy });
  });
  cartas.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
  var rg = rangoCartas_();
  return { ok: true, hoy: hoy, inicio: rg.inicio, fin: rg.fin, cartas: cartas };
}
/** Modo libre: cualquiera con el sitio puede entrar como administrador. Cambiarlo SIEMPRE pide la clave (3457 / ADMIN_KEY). */
function accesoSet_(d) {
  if (typeof d.libre === 'boolean') escribirConfig_('admin_libre', d.libre ? 'TRUE' : 'FALSE');
  if (Array.isArray(d.permisos)) { var ok = d.permisos.filter(function (g) { return GRUPOS_LIBRE_[g]; }); escribirConfig_('libre_permisos', ok.length ? ok.join(',') : '-'); }
  if (Array.isArray(d.ella_permisos)) { var oe = d.ella_permisos.filter(function (g) { return ELLA_GRUPOS_OK_.indexOf(g) >= 0; }); escribirConfig_('ella_permisos', oe.length ? oe.join(',') : '-'); }
  if (Array.isArray(d.permisos)) escribirConfig_('perm_v16', '1');
  escribirConfig_('ultima_actualizacion', marca_());
  registrar_('acceso_set', (d.libre === true ? 'LIBRE' : d.libre === false ? 'CON CLAVE' : 'PERMISOS') + ' ' + libreGrupos_().join(','));
  return { ok: true, admin_libre: esVerdadero_(leerConfig_().admin_libre), libre_permisos: libreGrupos_(), ella_permisos: ellaGrupos_() };
}

// ---------------- v15.1: cartas bloqueadas a mano + calendario de adviento ----------------
/** Fechas de cartas bloqueadas por el administrador (como la del 12/12) hasta que se habiliten. */
function cartasBloq_() {
  var o = {}; String(leerConfig_().cartas_bloq || '').split(',').forEach(function (x) { x = x.trim(); if (fechaOk_(x)) o[x] = 1; });
  return o;
}
function cartaBloqueo_(d) {
  var fechas = Array.isArray(d.fechas) ? d.fechas : [d.fecha], bl = cartasBloq_(), n = 0;
  fechas.slice(0, 60).forEach(function (f) { f = texto_(f, 10); if (!fechaOk_(f) || f < CARTAS_MIN || f > CARTAS_MAX) return; if (d.bloquear === true) bl[f] = 1; else delete bl[f]; n++; });
  if (!n) return { ok: false, error: 'fecha' };
  escribirConfig_('cartas_bloq', Object.keys(bl).sort().join(','));
  CacheService.getScriptCache().remove('hub_v1');
  registrar_('carta_bloqueo', (d.bloquear === true ? 'BLOQUEA ' : 'HABILITA ') + fechas.join(' '));
  return { ok: true, bloqueadas: Object.keys(bl).sort() };
}

var HOJA_ADV = 'ADVIENTO', CAB_ADV = ['dia', 'tipo', 'titulo', 'texto', 'url', 'foto', 'bloqueado', 'anio'];
/** v16.9: el año del calendario es el año en curso (el de 2026 queda archivado en la hoja con anio=2026). */
function advAnio_() { return Number(hoy_().slice(0, 4)); }
var ADV_TIPOS = ['recuerdo', 'voz', 'salida', 'musica', 'plan', 'carta'];
function advHoja_() {
  var sh = hojaAuto_(HOJA_ADV, CAB_ADV), cache = CacheService.getScriptCache();
  if (!cache.get('adv_semilla')) {
    if (sh.getRange(1, 8).getValue() !== 'anio') { sh.getRange(1, 8).setNumberFormat('@').setValue('anio'); var nf = sh.getLastRow(); if (nf > 1) sh.getRange(2, 8, nf - 1, 1).setNumberFormat('@').setValue('2026'); }
    var v = sh.getDataRange().getValues(), hay = false;
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === '12') hay = true;
    if (!hay && advAnio_() === 2026) sh.appendRow(['12', 'salida', '¡Hoy salimos, mi amor! 💃', 'Hoy es nuestro día para salir juntos. Este es solo el recordatorio: alístate bonita, que la salida real es hoy.', '', '', 'FALSE', '2026']);
    cache.put('adv_semilla', '1', 21600);
  }
  return sh;
}
function advFilas_() {
  advHoja_(); var m = {};
  var ya = String(advAnio_());
  filas_(HOJA_ADV).forEach(function (r) { var n = Number(r[0]); if (n >= 1 && n <= 24 && String(r[7] || '2026') === ya) m[n] = { dia: n, tipo: ADV_TIPOS.indexOf(r[1]) >= 0 ? r[1] : 'carta', titulo: r[2], texto: r[3], url: r[4], foto: r[5], bloqueado: esVerdadero_(r[6]) }; });
  return m;
}
function urlOk_(u) { u = String(u || '').trim(); return u === '' || /^https:\/\/[^\s<>"']{3,900}$/.test(u); }
function advDia_(n) { return advAnio_() + '-12-' + (n < 10 ? '0' : '') + n; }
/** Lista de los 24 días. Pública: solo estado (sin contenido). Admin: con título y tipo. */
function adviento_(admin) {
  var m = advFilas_(), hoy = hoy_(), out = [];
  for (var n = 1; n <= 24; n++) {
    var r = m[n], llena = !!(r && (String(r.texto).trim() || String(r.url).trim() || String(r.foto).trim()));
    var o = { dia: n, estado: !llena ? 'pronto' : r.bloqueado ? 'bloqueado' : advDia_(n) > hoy ? 'cerrado' : 'abierto' };
    if (o.estado === 'abierto') { o.tipo = r.tipo; }
    if (admin) { o.tipo = r ? r.tipo : ''; o.titulo = r ? r.titulo : ''; o.llena = llena; o.bloqueado = !!(r && r.bloqueado); }
    out.push(o);
  }
  return { ok: true, hoy: hoy, anio: advAnio_(), dias: out };
}
function adventoDia_(dia, admin) {
  var n = Number(dia); if (!(n >= 1 && n <= 24)) return { ok: false, error: 'datos' };
  var r = advFilas_()[n], hoy = hoy_();
  if (!admin) {
    if (!r || (!String(r.texto).trim() && !String(r.url).trim() && !String(r.foto).trim())) return { ok: true, pronto: true, dia: n };
    if (r.bloqueado) return { ok: true, bloqueado: true, dia: n };
    if (advDia_(n) > hoy) return { ok: true, cerrado: true, dia: n };
  }
  r = r || { tipo: 'carta', titulo: '', texto: '', url: '', foto: '', bloqueado: false };
  return { ok: true, dia: n, tipo: r.tipo, titulo: r.titulo, texto: r.texto, url: r.url, foto: r.foto, bloqueado: r.bloqueado };
}
function adventoGuardar_(d) {
  var n = Number(d.dia); if (!(n >= 1 && n <= 24)) return { ok: false, error: 'datos' };
  var tipo = ADV_TIPOS.indexOf(d.tipo) >= 0 ? d.tipo : 'carta', url = String(d.url || '').trim(), foto = texto_(d.foto, 200);
  if (!urlOk_(url)) return { ok: false, error: 'url' };
  if (foto && !/^[\w.\-À-ſ ]+$/.test(foto) && !/^drive_[\w-]+$/.test(foto)) return { ok: false, error: 'datos' };
  var fila = [String(n), tipo, texto_(d.titulo, 120), String(d.texto == null ? '' : d.texto).replace(/\r/g, '').slice(0, 3000), url, foto, d.bloqueado === true ? 'TRUE' : 'FALSE', String(advAnio_())];
  var sh = advHoja_(), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (Number(v[i][0]) === n && String(v[i][7] || '2026') === String(advAnio_())) { sh.getRange(i + 1, 1, 1, 8).setValues([fila]); return { ok: true }; }
  sh.appendRow(fila); return { ok: true };
}



// ---------------- v18: Estado del panel y copia de seguridad por correo ----------------
/** Todo lo que muestra la pestaña «Estado» del panel admin, en una sola llamada. */
function estadoPanel_() {
  var hoy = hoy_(), cfg = leerConfig_(), ec = estadoCorreos_(), push = pushEstado_(cfg);
  var err = 0, ultimo = '', desde = Date.now() - 864e5;
  try {
    var sh = hoja_(HOJA_REGISTRO), n = sh.getLastRow();
    if (n > 1) {
      var ini = Math.max(2, n - 300 + 1), v = sh.getRange(ini, 1, n - ini + 1, 3).getDisplayValues();
      v.forEach(function (r) { var t = Date.parse(r[0]); if (/error|fall/i.test(String(r[2])) && t >= desde) { err++; ultimo = String(r[1]) + ': ' + String(r[2]).slice(0, 140); } });
    }
  } catch (e) {}
  var auto = false; try { auto = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'respaldoSemanal'; }); } catch (e2) {}
  var hr = Number(cfg.notif_hora); if (!(hr >= 0 && hr <= 23)) hr = 8;
  var vinc = 0; try { vinc = dispListar_().dispositivos.length; } catch (e3) {}
  var co = correos_();
  return { ok: true, version: VERSION_SITIO, hoy: hoy, hora: hr, trigger: ec.trigger, cuota: ec.cuota, proximos: ec.proximos,
    push: { listo: !!push.listo, dispositivos: push.dispositivos || { yo: 0, ella: 0 } },
    respaldo: { ultimo: String(cfg.ultimo_respaldo || ''), auto: auto },
    errores24h: err, ultimo_error: ultimo, correos: { yo: !!co.yo, ella: !!co.ella }, dispositivos_vinculados: vinc,
    sitio_bloqueado: esVerdadero_(cfg.sitio_bloqueado) };
}
/** Manda al correo del administrador un archivo .json con todas las hojas. */
function backupEnviar_() {
  var to = correos_().yo; if (!to) return { ok: false, error: 'correo' };
  var b = backupExportar_(), txt = JSON.stringify(b), kb = Math.round(txt.length / 1024);
  if (kb > 24000) return { ok: false, error: 'grande' };
  var nombre = 'nuestro-rincon-copia-' + hoy_() + '.json';
  try {
    MailApp.sendEmail({ to: to, subject: '💾 Copia de seguridad · Nuestro Rincón · ' + hoy_(), body: 'Adjunto va la copia de todas las hojas (' + b.filas + ' filas). Guárdala en un lugar seguro. Se restaura desde Admin → Ajustes.', attachments: [Utilities.newBlob(txt, 'application/json', nombre)], name: 'Nuestro Rincón' });
  } catch (e) { registrar_('backup_enviar', 'ERROR: ' + String(e).slice(0, 120)); return { ok: false, error: 'correo' }; }
  escribirConfig_('ultimo_respaldo', marca_()); registrar_('backup_enviar', kb + ' KB a ' + to.replace(/^(.).*(@.*)$/, '$1***$2'));
  return { ok: true, kb: kb };
}
/** Disparador semanal (domingos 3 a. m.): se programa al activar los avisos diarios. */
function respaldoSemanal() { try { backupEnviar_(); } catch (e) { registrar_('respaldoSemanal', 'ERROR: ' + String(e).slice(0, 120)); } }

// ---------------- v16.9: carta de fin de año ----------------
var HOJA_FIN = 'CARTA_ANUAL', CAB_FIN = ['anio', 'fecha', 'titulo', 'texto', 'musica', 'bloqueado'];
function finFila_(anio) {
  var sh = hojaAuto_(HOJA_FIN, CAB_FIN), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === String(anio)) return { fila: i + 1, sh: sh, anio: String(v[i][0]), fecha: valorCfg_(v[i][1]) || (anio + '-12-31'), titulo: String(v[i][2] || ''), texto: String(v[i][3] || ''), musica: String(v[i][4] || ''), bloqueado: esVerdadero_(v[i][5]) };
  return { fila: 0, sh: sh, anio: String(anio), fecha: anio + '-12-31', titulo: 'Carta de fin de año', texto: '', musica: '', bloqueado: false };
}
/** Pública: devuelve la carta solo si ya llegó su fecha, no está bloqueada y tiene texto. */
function cartaFin_(anio, admin) {
  var y = /^\d{4}$/.test(String(anio)) ? String(anio) : hoy_().slice(0, 4), f = finFila_(y), hoy = hoy_();
  var vacia = !f.texto.trim();
  if (admin) return { ok: true, anio: y, fecha: f.fecha, titulo: f.titulo, texto: f.texto, musica: f.musica, bloqueado: f.bloqueado, vacia: vacia };
  if (vacia || f.bloqueado) return { ok: true, pronto: true, anio: y, fecha: f.fecha, sin_texto: vacia };
  if (f.fecha > hoy) return { ok: true, pronto: true, anio: y, fecha: f.fecha };
  return { ok: true, anio: y, fecha: f.fecha, titulo: f.titulo, texto: f.texto, musica: /^https:\/\/[^\s<>"']{3,900}$/.test(f.musica) ? f.musica : '' };
}
function cartaFinGuardar_(d) {
  var y = /^\d{4}$/.test(String(d.anio)) ? String(d.anio) : hoy_().slice(0, 4), fecha = String(d.fecha || y + '-12-31');
  if (!fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var musica = String(d.musica || '').trim(); if (!urlOk_(musica)) return { ok: false, error: 'url' };
  var f = finFila_(y), fila = [y, fecha, texto_(d.titulo, 120), String(d.texto == null ? '' : d.texto).replace(/\r/g, '').slice(0, 12000), musica, d.bloqueado === true ? 'TRUE' : 'FALSE'];
  if (f.fila) f.sh.getRange(f.fila, 1, 1, 6).setNumberFormat('@').setValues([fila]);
  else { f.sh.appendRow(fila); f.sh.getRange(f.sh.getLastRow(), 1, 1, 6).setNumberFormat('@'); }
  return { ok: true };
}

// ---------------- v15.2: respuestas de ella, copia de seguridad, vista "Mañana" y resumen del año ----------------
var HOJA_RESP = 'RESPUESTAS', CAB_RESP = ['id', 'creada', 'tipo', 'ref', 'emoji', 'texto'];
var EMOJIS_RESP_ = ['❤️', '😍', '🥹', '😘', '🥰', '😂', '🔥', '🤗', '💋', '✨'];
/** Ella responde a una carta o a una ventana del adviento: queda en el panel admin y le llega un correo a él. */
function responder_(d) {
  var tipo = d.tipo === 'adviento' ? 'adviento' : 'carta', ref = texto_(d.ref, 10), emoji = String(d.emoji || '').slice(0, 8), txt = texto_(d.texto, 200);
  if (tipo === 'carta' ? (!fechaOk_(ref) || ref > hoy_()) : !(Number(ref) >= 1 && Number(ref) <= 24)) return { ok: false, error: 'datos' };
  if (EMOJIS_RESP_.indexOf(emoji) < 0) emoji = '';
  if (!emoji && !txt) return { ok: false, error: 'vacio' };
  if (!limitar_('resp', 40, 3600)) return { ok: false, error: 'limite' };
  var sh = hojaAuto_(HOJA_RESP, CAB_RESP), id = 'r' + Date.now();
  sh.appendRow([id, marca_(), tipo, ref, emoji, txt]);
  CacheService.getScriptCache().remove('hub_v1');
  var donde = tipo === 'carta' ? 'la carta del ' + ref : 'la ventana ' + ref + ' del adviento';
  try {
    var cu = (leerConfig_().carta_correo_a || 'ella');
    enviar_('yo', '💬 Te respondió: ' + (emoji || '💌') + ' (' + donde + ')', 'Respondió a ' + donde + ':\n\n' + (emoji ? emoji + '  ' : '') + txt + '\n\nCon amor ❤️', { icono: '&#128172;', titulo: 'Te respondió ' + (emoji || ''), cuando: donde, texto: (emoji ? emoji + ' ' : '') + txt });
  } catch (x) { registrar_('respuesta', 'correo: ' + x); }
  try { if (notifTipoOn_('respuesta')) avisar_('yo', '💬 Te respondió ' + (emoji || '💌'), (emoji ? emoji + ' ' : '') + txt + '\n(' + donde + ')', ''); } catch (x2) {}
  return { ok: true };
}
function respuestasListar_() {
  hojaAuto_(HOJA_RESP, CAB_RESP);
  var o = filas_(HOJA_RESP).map(function (r) { return { id: String(r[0]), creada: String(r[1]), tipo: String(r[2]), ref: String(r[3]), emoji: String(r[4]), texto: String(r[5]) }; });
  o.reverse(); return { ok: true, respuestas: o.slice(0, 80), total: o.length };
}

var HOJAS_BACKUP_ = ['CONFIGURACION', 'EVENTOS', 'CARTA_12', 'LUGARES', 'FOTOS', 'CATEGORIAS', 'FAVORITOS', 'FECHAS', 'CORREOS', 'CARTAS', 'PENDIENTES', 'METAS', 'CAPSULAS', 'CANCIONES', 'ANIVERSARIOS', 'LECTURAS', 'ADVIENTO', 'RESPUESTAS'];
/** Copia de seguridad: todas las hojas importantes en un solo JSON (sin contraseñas: esas viven en las propiedades del script). */
function backupExportar_() {
  var ss = libro_(), hojas = {}, n = 0;
  HOJAS_BACKUP_.forEach(function (nom) {
    var sh = ss.getSheetByName(nom); if (!sh) return;
    var v = sh.getDataRange().getValues().map(function (f) { return f.map(function (c) { return c === null || c === undefined ? '' : (c instanceof Date ? Utilities.formatDate(c, ZONA, "yyyy-MM-dd'T'HH:mm:ss") : String(c)); }); });
    hojas[nom] = v; n += Math.max(0, v.length - 1);
  });
  registrar_('backup_exportar', n + ' filas');
  return { ok: true, version: VERSION_SITIO, fecha: marca_(), filas: n, hojas: hojas };
}
/** Restaura una copia. modo 'vacias' (por defecto): solo rellena hojas sin datos. modo 'reemplazar': pisa el contenido de las hojas de la copia. */
function backupRestaurar_(d) {
  var hojas = d.hojas; if (!hojas || typeof hojas !== 'object') return { ok: false, error: 'datos' };
  var ss = libro_(), modo = d.modo === 'reemplazar' ? 'reemplazar' : 'vacias', hechas = [], saltadas = [];
  HOJAS_BACKUP_.forEach(function (nom) {
    var v = hojas[nom]; if (!Array.isArray(v) || !v.length || !Array.isArray(v[0])) return;
    var sh = ss.getSheetByName(nom) || ss.insertSheet(nom), act = sh.getLastRow();
    if (modo === 'vacias' && act > 1) { saltadas.push(nom); return; }
    var cols = 1; v.forEach(function (f) { if (f.length > cols) cols = f.length; });
    var m = v.map(function (f) { var g = f.slice(); while (g.length < cols) g.push(''); return g; });
    if (modo === 'reemplazar') sh.clearContents();
    sh.getRange(1, 1, m.length, cols).setNumberFormat('@').setValues(m); sh.setFrozenRows(1);
    hechas.push(nom);
  });
  CacheService.getScriptCache().removeAll(['hub_v1', 'semilla_v15', 'adv_semilla']);
  registrar_('backup_restaurar', modo + ': ' + hechas.join(','));
  return { ok: true, restauradas: hechas, saltadas: saltadas };
}

/** Qué sale mañana y alertas si algo está vacío o bloqueado por error. */
function mananaVer_() {
  var hoy = hoy_(), man = sumarDias_(hoy, 1), alertas = [], bl = cartasBloq_(), out = { ok: true, hoy: hoy, manana: man };
  var f = filas_(HOJA_CARTAS).filter(function (r) { return String(r[0]) === man; })[0], rg = rangoCartas_();
  if (man >= rg.inicio && man <= rg.fin) {
    var escrita = !!(f && String(f[2]).trim());
    out.carta = { fecha: man, titulo: f ? String(f[1]) : '', escrita: escrita, bloqueada: !!bl[man] };
    if (!escrita) alertas.push('La carta de mañana (' + man + ') está VACÍA.');
    if (bl[man]) alertas.push('La carta de mañana está BLOQUEADA a mano: ella no podrá abrirla hasta que la habilites.');
  }
  var n = Number(man.slice(8));
  if (man.slice(0, 7) === advAnio_() + '-12' && n >= 1 && n <= 24) {
    var a = advFilas_()[n], llena = !!(a && (String(a.texto).trim() || String(a.url).trim() || String(a.foto).trim()));
    out.adviento = { dia: n, tipo: a ? a.tipo : '', titulo: a ? a.titulo : '', llena: llena, bloqueado: !!(a && a.bloqueado) };
    if (!llena) alertas.push('La ventana ' + n + ' del adviento (mañana) está VACÍA.');
    if (a && a.bloqueado) alertas.push('La ventana ' + n + ' del adviento está BLOQUEADA a mano.');
  }
  // próximos 7 días: cuántas cartas vacías hay
  var vacias = [];
  for (var i = 1; i <= 7; i++) { var d2 = sumarDias_(hoy, i); if (d2 < rg.inicio || d2 > rg.fin) continue; var r2 = filas_(HOJA_CARTAS).filter(function (r) { return String(r[0]) === d2; })[0]; if (!(r2 && String(r2[2]).trim())) vacias.push(d2); }
  out.vacias_semana = vacias; out.alertas = alertas; return out;
}
function sumarDias_(f, n) { var p = f.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }

/** "Nuestro año": resumen para el 31/12 de cada año. */
function resumenAnual_(anio) {
  var y = /^\d{4}$/.test(anio) ? anio : hoy_().slice(0, 4), ini = y + '-01-01', fin = y + '-12-31', hoy = hoy_();
  if (hoy < y + '-12-31') return { ok: true, pronto: true, anio: y, disponible: y + '-12-31' };
  var en = function (f) { f = String(f); return f >= ini && f <= fin; };
  var lect = filas_(HOJA_LECT).filter(function (r) { return en(r[0]); });
  var cartas = filas_(HOJA_CARTAS).filter(function (r) { return en(r[0]) && r[0] <= hoy && String(r[2]).trim(); });
  var veces = 0; lect.forEach(function (r) { veces += Number(r[3]) || 0; });
  var fotos = filas_(HOJA_FOTOS).filter(function (r) { return en(r[2]); }), porMes = {};
  fotos.forEach(function (r) { var m = String(r[2]).slice(5, 7); porMes[m] = (porMes[m] || 0) + 1; });
  var mejorMes = '', mx = 0; Object.keys(porMes).forEach(function (m) { if (porMes[m] > mx) { mx = porMes[m]; mejorMes = m; } });
  var favC = filas_(HOJA_FAVORITOS).filter(function (r) { return r[0] === 'carta' && en(r[1]); }).map(function (r) { return String(r[1]); });
  var tit = {}; filas_(HOJA_CARTAS).forEach(function (r) { tit[String(r[0])] = String(r[1]); });
  var favF = filas_(HOJA_FAVORITOS).filter(function (r) { return r[0] === 'foto'; }).map(function (r) { return String(r[1]); }).slice(0, 8);
  var lug = filas_(HOJA_LUGARES).filter(function (r) { return String(r[4]).split(/[ ,;]+/).some(en); });
  var metas = filas_(HOJA_METAS).filter(function (r) { return esVerdadero_(r[2]) && en(r[3]); });
  var resp = filas_(HOJA_RESP).filter(function (r) { return en(String(r[1]).slice(0, 10)); });
  var ini0 = String(leerConfig_().fecha_inicio || ''), juntos = fechaOk_(ini0) ? diasEntre_(ini0, fin) : null;
  return { ok: true, anio: y, cartas_total: cartas.length, cartas_abiertas: lect.length, aperturas: veces,
    cartas_favoritas: favC.slice(0, 10).map(function (f) { return { fecha: f, titulo: tit[f] || '' }; }),
    fotos: fotos.length, mes_fotos: mejorMes, fotos_favoritas: favF, lugares: lug.map(function (r) { return String(r[1]); }).slice(0, 12), lugares_total: lug.length,
    metas_cumplidas: metas.map(function (r) { return String(r[1]); }).slice(0, 12), respuestas: resp.length, dias_juntos: juntos };
}

// ---------------- v15.6: notificaciones al celular (ntfy.sh), sin correo ----------------
/* Las páginas web no pueden recibir avisos "push" desde Apps Script (hace falta un servidor con claves VAPID).
   Solución sin servidor propio: ntfy.sh (gratis, app para Android/iPhone). Cada persona se suscribe a su "tema" secreto
   y Apps Script le publica ahí a la hora elegida. Funciona con el celular bloqueado y sin abrir el sitio. */
var NTFY_SERVIDOR_ = 'https://ntfy.sh';
var NOTIF_TIPOS_ = ['carta', 'adviento', 'fechas', 'respuesta', 'anual'];
function notifServidor_(cfg) { var u = String((cfg || leerConfig_()).notif_servidor || NTFY_SERVIDOR_).replace(/\/+$/, ''); return /^https:\/\/[\w.\-]+(:\d+)?$/.test(u) ? u : NTFY_SERVIDOR_; }
function notifTipos_() { var v = leerConfig_().notif_tipos; if (v === undefined || v === '') return NOTIF_TIPOS_.slice(); return String(v) === '-' ? [] : String(v).split(',').filter(function (x) { return NOTIF_TIPOS_.indexOf(x) >= 0; }); }
function notifTipoOn_(t) { return esVerdadero_(leerConfig_().notif_activo) && notifTipos_().indexOf(t) >= 0; }
function notifTema_(rol) {
  var k = 'notif_tema_' + rol, cfg = leerConfig_(), t = String(cfg[k] || '');
  if (!/^[A-Za-z0-9_\-]{12,64}$/.test(t)) { t = 'rincon-' + (rol === 'yo' ? 'a' : 'b') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 20); escribirConfig_(k, t); }
  return t;
}
function notifPublico_(cfg) { try { return esVerdadero_(cfg.notif_activo) ? { tema: notifTema_('ella'), servidor: notifServidor_(cfg) } : null; } catch (e) { return null; } }
/** Publica una notificación en el tema de esa persona (rol 'yo' | 'ella' | 'ambos'). */
function ntfy_(rol, titulo, mensaje, click) {
  if (rol === 'ambos') { return ntfy_('yo', titulo, mensaje, click) + ntfy_('ella', titulo, mensaje, click); }
  var cfg = leerConfig_(), cuerpo = { topic: notifTema_(rol), title: String(titulo).slice(0, 120), message: String(mensaje).slice(0, 900), tags: ['heart'], priority: 3 };
  if (click) { cuerpo.click = click; }
  var op = { method: 'post', contentType: 'application/json', payload: JSON.stringify(cuerpo), muteHttpExceptions: true };
  var tok = String(cfg.notif_token || '').trim(); if (tok) op.headers = { Authorization: 'Bearer ' + tok };
  var c = 0, cuerpoErr = '';
  for (var i = 0; i < 3; i++) {                       // 429 = ntfy.sh limita por IP (Google comparte IPs): reintenta con pausa
    var resp = UrlFetchApp.fetch(notifServidor_(cfg), op); c = resp.getResponseCode(); cuerpoErr = String(resp.getContentText() || '').replace(/\s+/g, ' ').slice(0, 160);
    if (c !== 429 && c < 500) break;
    Utilities.sleep(2500 * (i + 1));
  }
  if (c < 200 || c >= 300) throw new Error('ntfy ' + c + (tok ? ' [con token] ' : ' [sin token] ') + cuerpoErr);
  return 1;
}
function notifPlantilla_(clave, defecto, vars) {
  var t = String(leerConfig_()[clave] || defecto);
  Object.keys(vars).forEach(function (k) { t = t.split('{' + k + '}').join(vars[k]); });
  return t;
}
function notifLeer_() {
  var cfg = leerConfig_(), srv = notifServidor_(cfg);
  return { ok: true, activo: esVerdadero_(cfg.notif_activo), servidor: srv, hora: Number(cfg.notif_hora) >= 0 && cfg.notif_hora !== '' ? Number(cfg.notif_hora) : 8, tipos: notifTipos_(),
    temas: { yo: notifTema_('yo'), ella: notifTema_('ella') },
    token_puesto: !!String(cfg.notif_token || '').trim(), push: pushEstado_(cfg), txt_carta: String(cfg.notif_txt_carta || ''), txt_adviento: String(cfg.notif_txt_adviento || ''), txt_fechas: String(cfg.notif_txt_fechas || ''),
    defecto: { carta: NOTIF_TXT_CARTA_, adviento: NOTIF_TXT_ADV_, fechas: NOTIF_TXT_FECHAS_ }, sitio: sitioUrl_(),
    // Formato que usa el panel de Avisos (v17): qué avisa por la app y por correo
    app: notifMatrizApp_(cfg), correo: notifMatrizCorreo_(cfg), correos: correos_(), carta_correo_a: ['ella', 'yo', 'ambos'].indexOf(String(cfg.carta_correo_a)) >= 0 ? String(cfg.carta_correo_a) : 'ella' };
}
function notifMatrizApp_(cfg) { var o = {}, act = esVerdadero_(cfg.notif_activo), t = notifTipos_(); NOTIF_TIPOS_.forEach(function (k) { o[k] = act && t.indexOf(k) >= 0; }); return o; }
/** Correo: la carta, las fechas y el año ya existen; adviento y respuestas no se envían por correo. */
function notifMatrizCorreo_(cfg) { return { carta: !!funciones_(cfg).correo_carta, adviento: false, fechas: cfg.correo_fechas === undefined || cfg.correo_fechas === '' ? true : esVerdadero_(cfg.correo_fechas), respuesta: false, anual: cfg.correo_anual === undefined || cfg.correo_anual === '' ? true : esVerdadero_(cfg.correo_anual) }; }
var NOTIF_TXT_CARTA_ = 'Hoy te escribí algo: «{titulo}». Ábrela cuando quieras, mi amor.';
var NOTIF_TXT_ADV_ = 'Hoy se abre la ventana {dia} del calendario de adviento 🎄';
var NOTIF_TXT_FECHAS_ = '{titulo} — {cuando}';
function notifGuardar_(d) {
  var cfg0 = leerConfig_();
  if (d.app && typeof d.app === 'object') {            // panel v17: {app:{carta:true, ...}}
    var m = notifMatrizApp_(cfg0);
    NOTIF_TIPOS_.forEach(function (k) { if (typeof d.app[k] === 'boolean') m[k] = d.app[k]; });
    d.tipos = NOTIF_TIPOS_.filter(function (k) { return m[k]; });
    d.activo = true;
  }
  if (d.correo && typeof d.correo === 'object') {
    if (typeof d.correo.carta === 'boolean') escribirConfig_('fn_correo_carta', d.correo.carta ? 'TRUE' : 'FALSE');
    if (typeof d.correo.fechas === 'boolean') escribirConfig_('correo_fechas', d.correo.fechas ? 'TRUE' : 'FALSE');
    if (typeof d.correo.anual === 'boolean') escribirConfig_('correo_anual', d.correo.anual ? 'TRUE' : 'FALSE');
  }
  if (['ella', 'yo', 'ambos'].indexOf(d.carta_correo_a) >= 0) escribirConfig_('carta_correo_a', d.carta_correo_a);
  var tipos = Array.isArray(d.tipos) ? d.tipos.filter(function (x) { return NOTIF_TIPOS_.indexOf(x) >= 0; }) : null;
  if (typeof d.activo === 'boolean') escribirConfig_('notif_activo', d.activo ? 'TRUE' : 'FALSE');
  if (tipos) escribirConfig_('notif_tipos', tipos.length ? tipos.join(',') : '-');
  ['txt_carta', 'txt_adviento', 'txt_fechas'].forEach(function (k) { if (typeof d[k] === 'string') escribirConfig_('notif_' + k, texto_(d[k], 200)); });
  if (typeof d.servidor === 'string' && /^https:\/\/[\w.\-]+(:\d+)?$/.test(d.servidor.replace(/\/+$/, ''))) escribirConfig_('notif_servidor', d.servidor.replace(/\/+$/, ''));
  if (typeof d.token === 'string') { var tk = d.token.trim(); if (tk && !/^[A-Za-z0-9_\-]{8,80}$/.test(tk)) return { ok: false, error: 'datos' }; escribirConfig_('notif_token', tk); }
  if (d.hora !== undefined && d.hora !== null) {
    var h = Number(d.hora); if (!(h >= 0 && h <= 23)) return { ok: false, error: 'datos' };
    var cambio = String(leerConfig_().notif_hora) !== String(h); escribirConfig_('notif_hora', String(h));
    if (cambio) { try { instalarTrigger_(); } catch (x) { return { ok: false, error: 'permisos' }; } }
  }
  CacheService.getScriptCache().remove('hub_v1');
  registrar_('notif_guardar', 'ok');
  return notifLeer_();
}
function notifPrueba_(d) {
  var rol = d.rol === 'ella' ? 'ella' : 'yo', canal = d.canal === 'ntfy' ? 'ntfy' : 'push';
  var t = '💌 Prueba de Nuestro Rincón', m = 'Si ves esto, los avisos funcionan. Te amo ❤️';
  if (canal === 'push') {
    if (!fcmListo_()) return { ok: false, error: 'envio', detalle: 'Firebase todavía no está configurado.' };
    var r; try { r = pushEnviar_(rol, t, m, sitioUrl_()); } catch (x) { registrar_('notif_prueba', 'ERROR: ' + x); return { ok: false, error: 'envio', detalle: String(x).slice(0, 260) }; }
    if (!r.dispositivos) return { ok: false, error: 'envio', detalle: 'Ningún celular activó los avisos todavía (' + (rol === 'ella' ? 'de ella' : 'tuyos') + '). Abre la app instalada y toca «Activar avisos en este celular».' };
    if (!r.enviados) return { ok: false, error: 'envio', detalle: r.errores[0] || 'Los celulares registrados ya no existen; actívalos de nuevo.' };
    return { ok: true, enviados: r.enviados, dispositivos: r.dispositivos };
  }
  try { ntfy_(rol, t, m, sitioUrl_()); } catch (x2) { registrar_('notif_prueba', 'ERROR: ' + x2); return { ok: false, error: 'envio', detalle: String(x2).slice(0, 260) }; }
  return { ok: true };
}
function notifRegenerar_(d) { var rol = d.rol === 'ella' ? 'ella' : 'yo'; escribirConfig_('notif_tema_' + rol, ''); notifTema_(rol); CacheService.getScriptCache().remove('hub_v1'); return notifLeer_(); }

// ---------------- v16: avisos push a la app instalada (Firebase Cloud Messaging, API HTTP v1) ----------------
/* Cada celular se registra con un "token" de Firebase (hoja PUSH). A la hora elegida Apps Script firma un JWT con la
   cuenta de servicio (guardada en las Propiedades del script, nunca en la hoja) y envía el aviso a esos tokens. */
var HOJA_PUSH = 'PUSH', CAB_PUSH = ['token', 'rol', 'creado', 'ultimo', 'agente'];
var FCM_MAX_POR_ROL_ = 6;
function fcmSA_() { try { var j = JSON.parse(PropertiesService.getScriptProperties().getProperty('FCM_SA') || ''); return j && j.private_key && j.client_email && j.project_id ? j : null; } catch (e) { return null; } }
function fcmWeb_(cfg) { var j = {}; try { j = JSON.parse(String((cfg || leerConfig_()).fb_web || '{}')); } catch (e) {} return j && typeof j === 'object' ? j : {}; }
function fcmListo_(cfg) { cfg = cfg || leerConfig_(); var w = fcmWeb_(cfg); return !!(w.apiKey && w.projectId && w.messagingSenderId && w.appId && String(cfg.fb_vapid || '').length > 40 && fcmSA_()); }
/** Lo que necesita el navegador (son datos públicos por naturaleza; la cuenta de servicio NUNCA sale de aquí). */
function pushPublico_(cfg) {
  try { if (!esVerdadero_(cfg.notif_activo) || !fcmListo_(cfg)) return null; var w = fcmWeb_(cfg); return { web: { apiKey: w.apiKey, authDomain: w.authDomain || '', projectId: w.projectId, messagingSenderId: w.messagingSenderId, appId: w.appId }, vapid: String(cfg.fb_vapid) }; } catch (e) { return null; }
}
function pushFilas_() { hojaAuto_(HOJA_PUSH, CAB_PUSH); return filas_(HOJA_PUSH).filter(function (r) { return r[0]; }); }
function pushConteo_() { var c = { yo: 0, ella: 0 }; try { pushFilas_().forEach(function (r) { if (c[r[1]] !== undefined) c[r[1]]++; }); } catch (e) {} return c; }
function fcmAccessToken_() {
  var cache = CacheService.getScriptCache(), t = cache.get('fcm_at'); if (t) return t;
  var sa = fcmSA_(); if (!sa) throw new Error('falta la cuenta de servicio de Firebase');
  var now = Math.floor(Date.now() / 1000);
  var w = function (x) { return String(x).replace(/=+$/, ''); };
  var head = w(Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  var claim = w(Utilities.base64EncodeWebSafe(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  var sig = w(Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key)));
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }, muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200 || !j.access_token) throw new Error('Google no aceptó la cuenta de servicio (' + r.getResponseCode() + ' ' + String(j.error_description || j.error || '').slice(0, 80) + ')');
  cache.put('fcm_at', j.access_token, Math.max(60, Math.min(3000, Number(j.expires_in || 3600) - 300)));
  return j.access_token;
}
/** Envía a un token. Devuelve 'ok' | 'muerto' (el celular ya no existe: se borra) | texto de error. */
function fcmEnviarA_(token, titulo, mensaje, click) {
  var sa = fcmSA_(), at = fcmAccessToken_();
  var cuerpo = { message: { token: token, data: { titulo: String(titulo).slice(0, 120), mensaje: String(mensaje).slice(0, 900), url: String(click || '') }, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } };
  var r = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(sa.project_id) + '/messages:send', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + at }, payload: JSON.stringify(cuerpo), muteHttpExceptions: true });
  var c = r.getResponseCode(); if (c >= 200 && c < 300) return 'ok';
  var txt = String(r.getContentText() || ''); if (c === 401) CacheService.getScriptCache().remove('fcm_at');
  if (c === 404 || /UNREGISTERED|registration-token-not-registered/.test(txt) || (c === 400 && /INVALID_ARGUMENT/.test(txt) && /token/i.test(txt))) return 'muerto';
  return 'FCM ' + c + ' ' + txt.replace(/\s+/g, ' ').slice(0, 160);
}
/** Envía a todos los celulares de ese rol. Devuelve { enviados, dispositivos, errores[] }. */
function pushEnviar_(rol, titulo, mensaje, click) {
  var out = { enviados: 0, dispositivos: 0, errores: [] };
  if (!fcmListo_()) { out.errores.push('Firebase no está configurado'); return out; }
  var sh = hojaAuto_(HOJA_PUSH, CAB_PUSH), v = sh.getDataRange().getValues(), borrar = [];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][1]) !== rol || !v[i][0]) continue;
    out.dispositivos++;
    var res; try { res = fcmEnviarA_(String(v[i][0]), titulo, mensaje, click); } catch (x) { res = String(x).slice(0, 200); }
    if (res === 'ok') out.enviados++; else if (res === 'muerto') borrar.push(i + 1); else out.errores.push(res);
  }
  borrar.reverse().forEach(function (f) { try { sh.deleteRow(f); } catch (e) {} });
  return out;
}
/** Aviso por los canales activos (push de la app y/o ntfy). Nunca lanza error: lo anota en la bitácora. Devuelve cuántos celulares lo recibieron. */
function avisar_(rol, titulo, mensaje, click) {
  if (rol === 'ambos') return avisar_('yo', titulo, mensaje, click) + avisar_('ella', titulo, mensaje, click);
  var cfg = leerConfig_(), n = 0, canal = canalAvisos_(cfg);
  if (canal !== 'ntfy' && fcmListo_(cfg)) { try { var r = pushEnviar_(rol, titulo, mensaje, click); n += r.enviados; if (r.errores.length) registrar_('push', 'ERROR: ' + r.errores[0]); } catch (x) { registrar_('push', 'ERROR: ' + x); } }
  if (canal !== 'push') { try { n += ntfy_(rol, titulo, mensaje, click); } catch (x2) { registrar_('ntfy', 'ERROR: ' + x2); } }
  return n;
}
function canalAvisos_(cfg) { var c = String((cfg || leerConfig_()).notif_canal || ''); if (c === 'push' || c === 'ntfy' || c === 'ambos') return c; return fcmListo_(cfg) ? 'push' : 'ntfy'; }
/** Público: un celular registra (o actualiza) su token. */
function pushRegistrar_(d) {
  var token = String(d.token || ''), rol = d.rol === 'yo' ? 'yo' : 'ella';
  if (!/^[\w\-:.]{40,400}$/.test(token)) return { ok: false, error: 'datos' };
  if (!limitar_('push_reg', 40, 3600)) return { ok: false, error: 'limite' };
  if (!fcmListo_()) return { ok: false, error: 'no_configurado' };
  var sh = hojaAuto_(HOJA_PUSH, CAB_PUSH), v = sh.getDataRange().getValues(), ahora = marca_(), ag = texto_(d.agente, 60);
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === token) { sh.getRange(i + 1, 2).setValue(rol); sh.getRange(i + 1, 4).setValue(ahora); return { ok: true, rol: rol, nuevo: false }; }
  var propios = []; for (var k = 1; k < v.length; k++) if (String(v[k][1]) === rol) propios.push(k + 1);
  while (propios.length >= FCM_MAX_POR_ROL_) { sh.deleteRow(propios.shift()); propios = propios.map(function (f) { return f - 1; }); }   // se descartan los más viejos
  sh.appendRow([token, rol, ahora, ahora, ag]);
  return { ok: true, rol: rol, nuevo: true };
}
function pushQuitar_(d) {
  var token = String(d.token || ''); if (!token) return { ok: true };
  var sh = hojaAuto_(HOJA_PUSH, CAB_PUSH), v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i >= 1; i--) if (String(v[i][0]) === token) sh.deleteRow(i + 1);
  return { ok: true };
}
/** Admin: guarda la configuración web de Firebase, la clave VAPID y la cuenta de servicio. Acepta el texto tal cual lo da Firebase. */
function pushGuardar_(d) {
  var props = PropertiesService.getScriptProperties();
  if (typeof d.web === 'string' && d.web.trim()) {
    var w = {}; ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].forEach(function (k) { var m = d.web.match(new RegExp('["\']?' + k + '["\']?\\s*:\\s*["\']([^"\']+)["\']')); if (m) w[k] = m[1].trim(); });
    if (!w.apiKey || !w.projectId || !w.messagingSenderId || !w.appId) return { ok: false, error: 'datos', detalle: 'Faltan datos en la configuración web (apiKey, projectId, messagingSenderId y appId).' };
    escribirConfig_('fb_web', JSON.stringify(w));
  }
  if (typeof d.vapid === 'string' && d.vapid.trim()) { var vp = d.vapid.trim(); if (!/^[\w\-]{60,120}$/.test(vp)) return { ok: false, error: 'datos', detalle: 'La clave Web Push (VAPID) no parece correcta.' }; escribirConfig_('fb_vapid', vp); }
  if (typeof d.sa === 'string' && d.sa.trim()) {
    var sa; try { sa = JSON.parse(d.sa); } catch (e) { return { ok: false, error: 'datos', detalle: 'La clave de cuenta de servicio no es un JSON válido. Pega el archivo completo.' }; }
    if (!sa || sa.type !== 'service_account' || !sa.private_key || !sa.client_email || !sa.project_id) return { ok: false, error: 'datos', detalle: 'Ese JSON no es una cuenta de servicio de Firebase.' };
    var wp0 = fcmWeb_().projectId; if (wp0 && wp0 !== sa.project_id) return { ok: false, error: 'datos', detalle: 'La cuenta de servicio es del proyecto «' + sa.project_id + '» y la configuración web es de «' + wp0 + '». Deben ser del mismo proyecto.' };
    props.setProperty('FCM_SA', JSON.stringify({ type: 'service_account', project_id: sa.project_id, private_key: sa.private_key, client_email: sa.client_email }));
    CacheService.getScriptCache().remove('fcm_at');
  }
  if (typeof d.canal === 'string' && ['push', 'ntfy', 'ambos'].indexOf(d.canal) >= 0) escribirConfig_('notif_canal', d.canal);
  var web = fcmWeb_(), sa2 = fcmSA_();
  if (web.projectId && sa2 && sa2.project_id !== web.projectId) return { ok: false, error: 'datos', detalle: 'La cuenta de servicio es del proyecto «' + sa2.project_id + '» y la configuración web es de «' + web.projectId + '». Deben ser del mismo proyecto.' };
  CacheService.getScriptCache().remove('hub_v1');
  return notifLeer_();
}
function pushBorrarConfig_() {
  PropertiesService.getScriptProperties().deleteProperty('FCM_SA'); ['fb_web', 'fb_vapid'].forEach(function (k) { escribirConfig_(k, ''); });
  CacheService.getScriptCache().remove('fcm_at'); CacheService.getScriptCache().remove('hub_v1'); return notifLeer_();
}
function pushEstado_(cfg) {
  var w = fcmWeb_(cfg), sa = fcmSA_();
  return { listo: fcmListo_(cfg), web: !!w.projectId, vapid: String(cfg.fb_vapid || '').length > 40, sa: !!sa, proyecto: String(w.projectId || (sa && sa.project_id) || ''), cuenta: sa ? String(sa.client_email) : '', dispositivos: pushConteo_(), canal: canalAvisos_(cfg) };
}
/** Se llama desde enviarRecordatorios (a la hora configurada): carta del día, adviento, fechas y resumen anual. */
function notificarDiario_(hoy, enviados, props) {
  if (!esVerdadero_(leerConfig_().notif_activo)) return;
  var url = sitioUrl_() + '?intro=1', n = 0, marca = function (k) { if (enviados.indexOf(k) >= 0) return false; enviados.push(k); return true; };
  if (notifTipoOn_('carta')) {
    var f = filas_(HOJA_CARTAS).filter(function (r) { return String(r[0]) === hoy && String(r[2]).trim(); })[0];
    if (f && !cartasBloq_()[hoy] && marca('nt|carta|' + hoy)) { avisar_('ella', '💌 Tu carta de hoy', notifPlantilla_('notif_txt_carta', NOTIF_TXT_CARTA_, { titulo: String(f[1] || 'para ti'), fecha: hoy }), url + '&f=' + hoy); n++; }
  }
  if (notifTipoOn_('adviento') && hoy.slice(0, 7) === advAnio_() + '-12') {
    var dia = Number(hoy.slice(8)), a = dia >= 1 && dia <= 24 ? advFilas_()[dia] : null;
    if (a && !a.bloqueado && (String(a.texto).trim() || String(a.url).trim() || String(a.foto).trim()) && marca('nt|adv|' + hoy)) { avisar_('ella', '🎄 Adviento: ventana ' + dia, notifPlantilla_('notif_txt_adviento', NOTIF_TXT_ADV_, { dia: dia, titulo: String(a.titulo || '') }), sitioUrl_() + 'adviento.html'); n++; }
  }
  if (notifTipoOn_('fechas')) {
    itemsRecordatorio_(leerConfig_(), hoy).forEach(function (it) {
      var dias = diasEntre_(hoy, it.fecha); if (dias < 0 || (dias !== 0 && dias !== it.antes)) return;
      if (!marca('nt|f|' + it.id + '|' + it.fecha + '|' + dias)) return;
      var cuando = dias === 0 ? 'HOY' : dias === 1 ? 'mañana' : 'en ' + dias + ' días';
      avisar_(it.avisar || 'ambos', '📅 ' + it.titulo, notifPlantilla_('notif_txt_fechas', NOTIF_TXT_FECHAS_, { titulo: it.titulo, cuando: cuando, fecha: it.fecha }), sitioUrl_()); n++;
    });
  }
  if (notifTipoOn_('anual') && hoy.slice(5) === '12-31' && marca('nt|anual|' + hoy)) { avisar_('ambos', '✨ Nuestro año ' + hoy.slice(0, 4), 'Ya está listo el resumen de nuestro año.', sitioUrl_() + 'resumen.html'); n++; }
  props.setProperty('ENVIADOS', JSON.stringify(enviados.slice(-400)));
  if (n) registrar_('notif', 'enviadas: ' + n);
}

// ============================ SOPORTE: bloqueo por página o de todo el sitio ============================
var PAGINAS_BLOQUEABLES = ['home', 'regalo', 'lugares', 'fotos', 'fechas', 'cartas', 'adviento', 'linea', 'favoritos', 'metas', 'capsulas', 'musica', 'retro'];
function listaPaginas_(v) {
  return String(v == null ? '' : v).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return PAGINAS_BLOQUEABLES.indexOf(x) >= 0; });
}
/** admin_entrar: valida la clave para entrar al modo administrador. bloqueo_set: bloquea o activa una página o todo el sitio. */
function soporte_(accion, d) {
  var lock = null;                                       // entrar como admin solo valida la clave: sin candado
  if (accion !== 'admin_entrar') { lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, error: 'ocupado' }; }
  try {
    var no = autorizarAdmin_(accion, String(d.clave || ''));
    if (no) return no;
    if (accion === 'admin_entrar') { registrar_(accion, 'OK (' + ROL_ + ')'); return { ok: true, rol: ROL_ }; }
    var bloquear = d.bloquear === true, ahora = marca_(), cache = CacheService.getScriptCache();
    if (d.alcance === 'sitio') {
      escribirConfig_('sitio_bloqueado', bloquear ? 'TRUE' : 'FALSE');
    } else if (d.alcance === 'pagina') {
      var pg = String(d.pagina || '');
      if (PAGINAS_BLOQUEABLES.indexOf(pg) < 0) return { ok: false, error: 'datos' };
      var lista = listaPaginas_(leerConfig_().paginas_bloqueadas).filter(function (x) { return x !== pg; });
      if (bloquear) lista.push(pg);
      escribirConfig_('paginas_bloqueadas', lista.join(','));
    } else return { ok: false, error: 'datos' };
    escribirConfig_('ultima_actualizacion', ahora);
    cache.remove('estado_v1');
    registrar_('bloqueo_' + d.alcance, (bloquear ? 'BLOQUEAR ' : 'ACTIVAR ') + (d.pagina || 'sitio'));
    var cfg = leerConfig_();
    return { ok: true, sitio_bloqueado: esVerdadero_(cfg.sitio_bloqueado), paginas_bloqueadas: listaPaginas_(cfg.paginas_bloqueadas), actualizado: ahora };
  } finally { if (lock) lock.releaseLock(); }
}


// ============================ FASE 5: funciones con interruptor, estado del sistema, metas, cápsulas, música, aniversarios ============================
// ============================ FIREBASE (plan gratis): cartas rápidas + visto/no visto ============================
// Apps Script sigue siendo la fuente de verdad (hoja CARTAS). Cada cambio se COPIA a Firestore para que la web cargue rápido.
// Se usa la misma cuenta de servicio que las notificaciones (propiedad FCM_SA). Si algo falla, la web usa Apps Script como antes.
function fbToken_() {
  var cache = CacheService.getScriptCache(), t = cache.get('fb_at_ds'); if (t) return t;
  var sa = fcmSA_(); if (!sa) throw new Error('falta la cuenta de servicio de Firebase');
  var now = Math.floor(Date.now() / 1000), w = function (x) { return String(x).replace(/=+$/, ''); };
  var head = w(Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  var claim = w(Utilities.base64EncodeWebSafe(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  var sig = w(Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key)));
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }, muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200 || !j.access_token) throw new Error('Google no aceptó la cuenta de servicio para Firestore (' + r.getResponseCode() + ')');
  cache.put('fb_at_ds', j.access_token, Math.max(60, Math.min(3000, Number(j.expires_in || 3600) - 300)));
  return j.access_token;
}
function fsDb_() { return 'projects/' + encodeURIComponent(fcmSA_().project_id) + '/databases/(default)/documents'; }
function fsVal_(v) {
  if (v && typeof v === 'object' && v.__ts) return { timestampValue: String(v.__ts) };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal_) } };
  if (v && typeof v === 'object') { var f = {}; Object.keys(v).forEach(function (k) { f[k] = fsVal_(v[k]); }); return { mapValue: { fields: f } }; }
  if (typeof v === 'number') return { integerValue: String(Math.round(v)) };
  if (typeof v === 'boolean') return { booleanValue: v };
  return { stringValue: String(v == null ? '' : v) };
}
/** Aplica escrituras [{set:{ruta, campos}} | {del:ruta}] en lotes de 400. */
function fsCommit_(ops) {
  var db = fsDb_(), tok = fbToken_();
  for (var i = 0; i < ops.length; i += 400) {
    var writes = ops.slice(i, i + 400).map(function (o) {
      if (o.del) return { 'delete': db + '/' + o.del };
      var f = {}; Object.keys(o.campos).forEach(function (k) { f[k] = fsVal_(o.campos[k]); });
      return { update: { name: db + '/' + o.set, fields: f } };
    });
    var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + db + ':commit', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify({ writes: writes }), muteHttpExceptions: true });
    if (r.getResponseCode() >= 300) { if (r.getResponseCode() === 401) CacheService.getScriptCache().remove('fb_at_ds'); throw new Error('Firestore ' + r.getResponseCode() + ' ' + String(r.getContentText()).replace(/\s+/g, ' ').slice(0, 200)); }
  }
}
/** Copia las cartas a Firestore: solo las escritas y NO bloqueadas (las demás se borran de allí). */
function fbSincronizarCartas_() {
  if (!fcmSA_()) return { ok: false, error: 'sin_cuenta' };
  sembrarCartas_();
  var hoy = hoy_(), bl = cartasBloq_(), rg = rangoCartas_(), ops = [], disp = [], blq = [];
  filas_(HOJA_CARTAS).forEach(function (r) {
    var f = String(r[0]).trim(); if (!fechaOk_(f)) return;
    var hay = !!String(r[2]).trim();
    if (hay && bl[f]) blq.push(f);
    if (hay && !bl[f]) { ops.push({ set: 'cartas/' + f, campos: { titulo: String(r[1] || ''), texto: String(r[2]) } }); if (f <= hoy) disp.push({ fecha: f, titulo: String(r[1] || '') }); }
    else ops.push({ del: 'cartas/' + f });
  });
  disp.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
  ops.push({ set: 'indice/cartas', campos: { dia: hoy, inicio: rg.inicio, fin: rg.fin, bloqueadas: blq.filter(function (f) { return f <= hoy; }), disponibles: disp } });
  fsCommit_(ops);
  try { PropertiesService.getScriptProperties().setProperty('FB_SYNC', JSON.stringify({ t: marca_(), n: disp.length })); } catch (e) {}
  return { ok: true, cartas: disp.length, escritas: ops.length - 1 };
}
function fbSincronizarSeguro_() { try { return fbSincronizarCartas_(); } catch (e) { console.error('firebase: ' + e); registrar_('firebase', 'ERROR: ' + String(e).slice(0, 180)); return { ok: false, error: 'firebase' }; } }
/** Vistas de las cartas (las escribe la web en Firestore). Devuelve { 'AAAA-MM-DD': {primera, ultima, veces} }. */
function fbLecturas_() {
  var out = {}; if (!fcmSA_()) return out;
  try {
    var db = fsDb_(), r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + db + ':runQuery', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + fbToken_() }, payload: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'vistas', allDescendants: true }], limit: 5000 } }), muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return out;
    JSON.parse(r.getContentText()).forEach(function (x) {
      if (!x.document) return;
      var m = /\/lecturas\/(\d{4}-\d{2}-\d{2})\/vistas\//.exec(x.document.name); if (!m) return;
      var t = x.document.fields && x.document.fields.t && x.document.fields.t.timestampValue; if (!t) return;
      var s = Utilities.formatDate(new Date(t), ZONA, "yyyy-MM-dd'T'HH:mm:ssXXX"), o = out[m[1]] || (out[m[1]] = { primera: s, ultima: s, veces: 0 });
      o.veces++; if (s < o.primera) o.primera = s; if (s > o.ultima) o.ultima = s;
    });
  } catch (e) { console.error('fbLecturas: ' + e); }
  return out;
}
/** EJECUTAR UNA VEZ desde el editor: copia todas las cartas a Firestore y deja un aviso diario a las 12:05 a.m. */
function fbConfigurarYSincronizar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'fbSincronizarDiario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('fbSincronizarDiario').timeBased().atHour(0).nearMinute(5).everyDays(1).inTimezone(ZONA).create();
  var r = fbSincronizarTodo_(); registrar_('firebase', 'sincronizado: ' + JSON.stringify(r)); console.log(JSON.stringify(r)); return r;
}
function fbSincronizarDiario() { fbSincronizarTodoSeguro_(); }
/** Copia a Firestore los datos que lee TODA la página (lugares, fotos, fechas, metas, config...): un solo documento. */
function fbSincronizarHub_() {
  if (!fcmSA_()) return { ok: false, error: 'sin_cuenta' };
  CacheService.getScriptCache().remove('hub_v1');
  var j = JSON.stringify(hubPublico_());
  if (j.length > 900000) { registrar_('firebase', 'hub demasiado grande para Firestore (' + j.length + ')'); return { ok: false, error: 'grande' }; }
  fsCommit_([{ set: 'indice/hub', campos: { dia: hoy_(), t: marca_(), json: j } }]);
  return { ok: true, bytes: j.length };
}
/** Adviento: lista de las 24 ventanas + el contenido de las que ya se pueden abrir (la fecha de apertura la vigilan las reglas). */
function fbSincronizarAdviento_() {
  if (!fcmSA_()) return { ok: false, error: 'sin_cuenta' };
  var m = advFilas_(), ops = [], n, abiertas = 0;
  for (n = 1; n <= 24; n++) {
    var r = m[n], llena = !!(r && (String(r.texto).trim() || String(r.url).trim() || String(r.foto).trim()));
    if (llena && !r.bloqueado) { abiertas++; ops.push({ set: 'adviento/' + n, campos: { tipo: String(r.tipo || ''), titulo: String(r.titulo || ''), texto: String(r.texto || ''), url: String(r.url || ''), foto: String(r.foto || ''), desde: { __ts: new Date(Date.UTC(advAnio_(), 11, n, 6, 0, 0)).toISOString() } } }); }
    else ops.push({ del: 'adviento/' + n });
  }
  ops.push({ set: 'indice/adviento', campos: { dia: hoy_(), json: JSON.stringify(adviento_(false)) } });
  fsCommit_(ops);
  return { ok: true, ventanas: abiertas };
}
/** Cartas + datos del sitio + adviento. Cada parte va aparte: si una falla, las demás se copian igual. */
function fbSincronizarTodo_() {
  var out = { ok: true }, partes = [['cartas', fbSincronizarCartas_], ['hub', fbSincronizarHub_], ['adviento', fbSincronizarAdviento_]];
  partes.forEach(function (p) {
    try { out[p[0]] = p[1](); if (out[p[0]] && out[p[0]].ok === false) out.ok = false; }
    catch (e) { out.ok = false; out[p[0]] = { ok: false, error: String(e).slice(0, 160) }; console.error('firebase ' + p[0] + ': ' + e); registrar_('firebase', p[0] + ' ERROR: ' + String(e).slice(0, 150)); }
  });
  try { PropertiesService.getScriptProperties().setProperty('FB_SYNC', JSON.stringify({ t: marca_(), n: out.cartas && out.cartas.cartas || 0 })); } catch (e) {}
  return out;
}
function fbSincronizarTodoSeguro_() { try { return fbSincronizarTodo_(); } catch (e) { console.error('firebase: ' + e); return { ok: false, error: 'firebase' }; } }
/** Acciones que cambian lo que ve la web: tras cada una se actualiza la copia en Firestore (las de solo lectura y avisos no). */
var HUB_NO_COPIAR_ = { estado_panel: 1, backup_enviar: 1, fin_leer: 1, fin_guardar: 1, fb_estado: 1, fb_sync: 1, disp_listar: 1, disp_vincular: 1, disp_revocar: 1, disp_canjear: 1, carta_leer: 1, carta_leida: 1, lecturas_listar: 1, respuestas_listar: 1, manana_ver: 1, adviento_listar: 1, adviento_leer: 1, backup_exportar: 1, pend_listar: 1, pend_nota: 1, pend_foto: 1, responder: 1, push_registrar: 1, push_quitar: 1, notif_leer: 1, notif_prueba: 1, correos_leer: 1, correos_guardar: 1, correo_prueba: 1, carta_correo_prueba: 1, correo_set: 1, sistema_estado: 1, ella_admin_leer: 1, foto_drive_admin: 1, mapa_resolver: 1, admin_entrar: 1, bloqueo_set: 1, stop_site: 1, start_site: 1 };
/** La web la llama POR DETRÁS después de cada cambio (así guardar no espera a Firebase). d.a = acciones que acaban de guardarse. */
function fbCopiar_(d) {
  var cache = CacheService.getScriptCache();
  if (cache.get('fb_cop')) return { ok: true, omitido: true };    // evita ráfagas (un llamado por cada ~1 s)
  cache.put('fb_cop', '1', 1);
  if (!fcmSA_()) return { ok: false, error: 'sin_cuenta' };
  var acts = (Array.isArray(d.a) ? d.a : [d.a]).map(function (x) { return String(x || '').slice(0, 40); }).slice(0, 12);
  var hub = acts.some(function (a) { return a && !HUB_NO_COPIAR_[a]; });
  var cartas = acts.some(function (a) { return a === 'carta_guardar' || a === 'cartas_importar' || a === 'carta_bloqueo' || a === 'backup_restaurar'; });
  var adv = acts.some(function (a) { return a === 'adviento_guardar' || a === 'backup_restaurar'; });
  try {
    var partes = [];
    if (hub) { fbSincronizarHub_(); partes.push('datos del sitio'); }
    if (cartas) { fbSincronizarCartas_(); partes.push('cartas'); }
    if (adv) { fbSincronizarAdviento_(); partes.push('adviento'); }
    return { ok: true, partes: partes };
  } catch (e) { console.error('firebase copia: ' + e); registrar_('firebase', acts.join(',') + ' ERROR: ' + String(e).slice(0, 150)); return { ok: false, error: 'firebase' }; }
}

/** Estado de Firebase para el panel: conexión, cuántas cartas están copiadas, si el aviso diario está programado. */
function fbEstado_() {
  var sa = fcmSA_(), hoy = hoy_(), bl = cartasBloq_(), esp = 0;
  filas_(HOJA_CARTAS).forEach(function (r) { var f = String(r[0]).trim(); if (fechaOk_(f) && String(r[2]).trim() && !bl[f]) esp++; });
  var out = { ok: true, hoy: hoy, sa: !!sa, proyecto: sa ? String(sa.project_id) : '', esperadas: esp, copiadas: null, indice: null, hub: null, adv: null, vistas: 0, sync: null,
    trigger: ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'fbSincronizarDiario'; }), firestore: { estado: sa ? 'error' : 'sin_cuenta', detalle: '' } };
  try { out.sync = JSON.parse(PropertiesService.getScriptProperties().getProperty('FB_SYNC') || 'null'); } catch (e) {}
  if (!sa) return out;
  try {
    var db = fsDb_(), h = { Authorization: 'Bearer ' + fbToken_() };
    var r1 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + db + '/cartas?pageSize=1000&mask.fieldPaths=titulo', { headers: h, muteHttpExceptions: true });
    var c1 = r1.getResponseCode(), t1 = String(r1.getContentText());
    if (c1 === 200) {
      out.firestore.estado = 'ok'; out.copiadas = (JSON.parse(t1).documents || []).length;
      var r2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + db + '/indice/cartas', { headers: h, muteHttpExceptions: true });
      if (r2.getResponseCode() === 200) { var f2 = (JSON.parse(r2.getContentText()).fields || {}); out.indice = { dia: f2.dia && f2.dia.stringValue || '', disponibles: ((f2.disponibles && f2.disponibles.arrayValue && f2.disponibles.arrayValue.values) || []).length }; }
      var r3 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + db + '/indice/hub', { headers: h, muteHttpExceptions: true });
      if (r3.getResponseCode() === 200) { var f3 = (JSON.parse(r3.getContentText()).fields || {}); out.hub = { dia: f3.dia && f3.dia.stringValue || '', t: f3.t && f3.t.stringValue || '', kb: Math.round(String(f3.json && f3.json.stringValue || '').length / 1024) }; }
      var r4 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + db + '/indice/adviento', { headers: h, muteHttpExceptions: true });
      if (r4.getResponseCode() === 200) { var f4 = (JSON.parse(r4.getContentText()).fields || {}); out.adv = { dia: f4.dia && f4.dia.stringValue || '' }; }
      var fl = fbLecturas_(); Object.keys(fl).forEach(function (k) { out.vistas += fl[k].veces; });
    } else if (c1 === 404 || /does not exist|NOT_FOUND/.test(t1)) { out.firestore.estado = 'sin_base'; }
    else if (c1 === 403) { out.firestore.estado = 'sin_permiso'; out.firestore.detalle = t1.replace(/\s+/g, ' ').slice(0, 160); }
    else { out.firestore.detalle = 'Firestore ' + c1 + ' ' + t1.replace(/\s+/g, ' ').slice(0, 140); }
  } catch (e) { out.firestore.detalle = String(e).slice(0, 160); }
  return out;
}
/** Botón «Migrar / sincronizar»: copia las cartas a Firestore y programa la actualización diaria. */
function fbSyncAccion_() {
  try { var r = fbConfigurarYSincronizar(); return { ok: r.ok !== false, cartas: r.cartas && r.cartas.cartas, hub: r.hub, adviento: r.adviento, detalle: r.ok === false ? JSON.stringify(r).slice(0, 220) : '' }; }
  catch (e) { var m = String(e); return { ok: false, error: 'firebase', detalle: /Firestore 404|does not exist/.test(m) ? 'Falta crear la base de datos Firestore en la consola de Firebase.' : m.slice(0, 200) }; }
}


var VERSION_SITIO = 'v16.9';
var HOJA_METAS = 'METAS', HOJA_CAPSULAS = 'CAPSULAS', HOJA_CANCIONES = 'CANCIONES', HOJA_ANIV = 'ANIVERSARIOS';
var CAB_METAS = ['id', 'texto', 'hecha', 'fecha_hecha', 'nota', 'orden', 'creado'];
var CAB_CAPS = ['id', 'autor', 'titulo', 'texto', 'abre', 'creado'];
var CAB_CAN = ['id', 'titulo', 'artista', 'url', 'fecha', 'nota'];
var CAB_ANIV = ['n', 'titulo', 'texto'];

/** Interruptores (sí/no) de cada función. Se guardan en CONFIGURACION como fn_<nombre>. */
var FN_DEFECTO = { estado: true, validar: true, correo_carta: false, hace_anio: true, por_visitar: true, metas: true, capsulas: true, musica: true, retro: true, album: true, aniv_mes: true, temas: true, barra: true, feedback: true, lecturas: true, adviento: true, respuestas: true, resumen: true, intro_calendario: true, intro_final: true, regalo_calendario: false, contador: true, tarjeta_fechas: true, tarjeta_sorpresa: true };
function funciones_(cfg) {
  var o = {};
  Object.keys(FN_DEFECTO).forEach(function (k) {
    var v = cfg['fn_' + k];
    o[k] = (v === undefined || v === '') ? FN_DEFECTO[k] : esVerdadero_(v);
  });
  return o;
}

/** Devuelve la hoja; si no existe la crea con su encabezado (así no hace falta volver a ejecutar inicializar()). */
function hojaAuto_(nombre, cab) {
  var ss = libro_(), sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    sh.appendRow(cab);
    sh.getRange(1, 1, Math.max(sh.getMaxRows(), 2), cab.length).setNumberFormat('@');
    sh.setFrozenRows(1);
  }
  return sh;
}
function filasAuto_(nombre, cab) { hojaAuto_(nombre, cab); return filas_(nombre); }
function upsertFila_(sh, id, fila) {
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === String(id)) { sh.getRange(i + 1, 1, 1, fila.length).setValues([fila]); return false; }
  sh.getRange(sh.getLastRow() + 1, 1, 1, fila.length).setValues([fila]);
  return true;
}
function idNuevo_(pref) { return pref + new Date().getTime().toString(36) + Math.floor(Math.random() * 46656).toString(36); }

// ---------------- METAS / SUEÑOS ----------------
function metasPublicas_() {
  return filasAuto_(HOJA_METAS, CAB_METAS).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: r[0], texto: r[1], hecha: esVerdadero_(r[2]), fecha_hecha: r[3], nota: r[4], orden: Number(r[5]) || 0 };
  });
}
function metaGuardar_(d) {
  var texto = texto_(d.texto, 160); if (!texto) return { ok: false, error: 'datos' };
  var id = texto_(d.id, 40); if (id && !/^[\w\-]+$/.test(id)) return { ok: false, error: 'datos' };
  var sh = hojaAuto_(HOJA_METAS, CAB_METAS), v = sh.getDataRange().getValues(), ex = null;
  if (id) for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) ex = v[i];
  if (!id) { id = idNuevo_('m'); if (v.length > 400) return { ok: false, error: 'lleno' }; }
  var fila = [id, texto, ex ? ex[2] : 'FALSE', ex ? ex[3] : '', texto_(d.nota, 300), ex ? ex[5] : String(v.length), ex ? ex[6] : hoy_()];
  upsertFila_(sh, id, fila);
  return { ok: true, id: id };
}
function metaToggle_(d) {
  if (!limitar_('meta_t', 80, 3600)) return { ok: false, error: 'limite' };
  var id = texto_(d.id, 40), sh = hojaAuto_(HOJA_METAS, CAB_METAS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) {
    var hecha = d.hecha === true;
    sh.getRange(i + 1, 3, 1, 2).setValues([[hecha ? 'TRUE' : 'FALSE', hecha ? hoy_() : '']]);
    return { ok: true };
  }
  return { ok: false, error: 'datos' };
}

// ---------------- CÁPSULAS DEL TIEMPO (el texto nunca sale antes de su fecha) ----------------
function capsulasPublicas_() {
  var hoy = hoy_();
  return filasAuto_(HOJA_CAPSULAS, CAB_CAPS).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: r[0], autor: r[1], titulo: r[2], abre: r[4], creado: r[5], abierta: fechaOk_(r[4]) && r[4] <= hoy };
  });
}
function capsulaCrear_(d) {
  if (!limitar_('caps', 8, 3600)) return { ok: false, error: 'limite' };
  var autor = d.autor === 'ella' ? 'ella' : 'yo', hoy = hoy_();
  var titulo = texto_(d.titulo, 80), texto = String(d.texto == null ? '' : d.texto).replace(/\r/g, '').trim().slice(0, 3000), abre = texto_(d.abre, 10);
  if (!titulo || !texto || !fechaOk_(abre) || abre <= hoy || diasEntre_(hoy, abre) > 3650) return { ok: false, error: 'datos' };
  var sh = hojaAuto_(HOJA_CAPSULAS, CAB_CAPS);
  if (sh.getLastRow() > 300) return { ok: false, error: 'lleno' };
  var id = idNuevo_('c');
  upsertFila_(sh, id, [id, autor, titulo, texto, abre, hoy]);
  return { ok: true, id: id };
}
function capsulaAbrir_(id) {
  id = texto_(id, 40); var hoy = hoy_(), f = filasAuto_(HOJA_CAPSULAS, CAB_CAPS);
  for (var i = 0; i < f.length; i++) if (f[i][0] === id) {
    if (!fechaOk_(f[i][4]) || f[i][4] > hoy) return { ok: true, bloqueada: true, abre: f[i][4], hoy: hoy };
    return { ok: true, id: id, autor: f[i][1], titulo: f[i][2], texto: f[i][3], abre: f[i][4], creado: f[i][5] };
  }
  return { ok: false, error: 'datos' };
}

// ---------------- MÚSICA ----------------
function cancionesPublicas_() {
  return filasAuto_(HOJA_CANCIONES, CAB_CAN).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: r[0], titulo: r[1], artista: r[2], url: r[3], fecha: r[4], nota: r[5] };
  });
}
function cancionGuardar_(d) {
  var titulo = texto_(d.titulo, 100); if (!titulo) return { ok: false, error: 'datos' };
  var url = texto_(d.url, 300); if (url && !/^https:\/\/[^\s]{3,290}$/.test(url)) return { ok: false, error: 'datos' };
  var fecha = texto_(d.fecha, 10); if (fecha && !fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var id = texto_(d.id, 40); if (id && !/^[\w\-]+$/.test(id)) return { ok: false, error: 'datos' };
  var sh = hojaAuto_(HOJA_CANCIONES, CAB_CAN);
  if (!id) { if (sh.getLastRow() > 500) return { ok: false, error: 'lleno' }; id = idNuevo_('s'); }
  upsertFila_(sh, id, [id, titulo, texto_(d.artista, 100), url, fecha, texto_(d.nota, 200)]);
  return { ok: true, id: id };
}

// ---------------- ANIVERSARIOS MENSUALES: mini sorpresa del día (el texto sale solo el día que toca) ----------------
function anivFecha_(inicio, n) {
  var p = inicio.split('-').map(Number), tm = p[1] - 1 + n, y = p[0] + Math.floor(tm / 12), m = tm % 12;
  return y + '-' + pad2_(m + 1) + '-' + pad2_(Math.min(p[2], diasMes_(y, m)));
}
function anivTiempo_(n) {
  var a = Math.floor(n / 12), m = n % 12;
  if (!a) return n + (n === 1 ? ' mes' : ' meses');
  if (!m) return a + (a === 1 ? ' año' : ' años');
  return a + (a === 1 ? ' año' : ' años') + ' y ' + m + (m === 1 ? ' mes' : ' meses');
}
function anivDefecto_(n) {
  var t = anivTiempo_(n), anual = n % 12 === 0;
  var titulo = anual ? '¡' + t + ' juntos!' : 'Hoy cumplimos ' + t;
  var P = [
    'Hoy se cumplen ' + t + ' desde que decidimos caminar juntos, y quise detenerme un momento para decirte gracias.\n\nGracias por cada conversación, por cada risa y por cada vez que elegiste quedarte. Los días buenos se disfrutan más contigo, y los difíciles pesan menos.\n\nMini sorpresa: hoy, antes de dormir, cuéntame cuál fue tu momento favorito de nosotros. Yo ya tengo el mío.\n\nTe amo, mi reina.',
    ('Hace ' + t + ' empezó una historia que hoy me parece la mejor que he vivido.\n\nNo es la cantidad de tiempo lo que me emociona, sino cómo se siente cada día contigo: tranquilo, en casa, con ganas de más.\n\nMini sorpresa: elige una canción que nos represente y dedícamela hoy. Yo haré lo mismo.\n\nGracias por ser tú. Te quiero muchísimo.'),
    'Otro mes, otra razón para agradecer. Hoy cumplimos ' + t + ' y me quedo con lo pequeño: tus mensajes, tus bromas, tus abrazos.\n\nLo importante no es que todo sea perfecto, sino que seguimos eligiéndonos, y eso para mí vale más que cualquier celebración.\n\nMini sorpresa: planea con tiempo un detalle pequeño para el próximo mes, algo que nos haga reír.\n\nTe amo, mi amor.',
    'Hoy cumplimos ' + t + ' y siento que cada día contigo me enseña algo nuevo sobre el cariño.\n\nGracias por tu paciencia cuando me enredo, por tu manera de escucharme y por celebrar conmigo hasta lo más pequeño.\n\nMini sorpresa: manda una foto tuya de hoy, aunque sea sencilla. Quiero guardarla como recuerdo de este día.\n\nQue sigamos sumando meses y recuerdos. Te quiero.',
    'Si pudiera volver a elegir, te elegiría otra vez: hoy, hace ' + t + ' y siempre.\n\nQuiero que sepas que todo lo que construimos, aunque sea con pasos pequeños, lo cuido como se cuida lo valioso.\n\nMini sorpresa: escribe en una nota tres cosas que quieres que hagamos juntos este año y guárdala.\n\nFeliz aniversario, mi reina.',
    'Cuando pienso en estos ' + t + ' me da por sonreír sin motivo. Eso me pasa cuando recuerdo algo que me hizo bien, y tú me haces bien.\n\nGracias por la ternura, por la risa fácil y por hacer que lo cotidiano se sienta especial.\n\nMini sorpresa: hoy dime algo que te haya hecho feliz esta semana; quiero celebrarlo contigo.\n\nTe amo, mi amor.'
  ];
  var A = 'Hoy cumplimos ' + t + ' juntos y casi no me lo creo: cuánta vida cabe en este tiempo.\n\nHemos reído, nos hemos acompañado en lo bueno y en lo difícil, y hemos aprendido a querernos mejor. Si algo he entendido es que el amor no es un momento: es una decisión que se vuelve costumbre bonita.\n\nGracias por cada capítulo y por los que aún nos faltan. Quiero seguir construyendo contigo, con paciencia, con respeto y con muchas ganas.\n\nMini sorpresa: busca una foto de nosotros que te haga sonreír y póntela como fondo por una semana.\n\nTe amo, mi reina. Feliz aniversario.';
  return { titulo: titulo, texto: anual ? A : P[n % P.length] };
}
function anivCarta_(n) {
  n = Math.round(Number(n));
  var inicio = String(leerConfig_().fecha_inicio || '');
  if (!(n >= 1 && n <= 600) || !fechaOk_(inicio)) return { ok: false, error: 'datos' };
  var fecha = anivFecha_(inicio, n), hoy = hoy_();
  if (fecha > hoy) return { ok: true, bloqueada: true, fecha: fecha, hoy: hoy };
  var f = filasAuto_(HOJA_ANIV, CAB_ANIV), custom = null;
  for (var i = 0; i < f.length; i++) if (Number(f[i][0]) === n && String(f[i][2]).trim()) custom = f[i];
  var base = anivDefecto_(n);
  return { ok: true, n: n, fecha: fecha, tiempo: anivTiempo_(n), titulo: custom && custom[1] ? custom[1] : base.titulo, texto: custom ? custom[2] : base.texto, personalizada: !!custom };
}
function anivGuardar_(d) {
  var n = Math.round(Number(d.n)); if (!(n >= 1 && n <= 600)) return { ok: false, error: 'datos' };
  var sh = hojaAuto_(HOJA_ANIV, CAB_ANIV), texto = String(d.texto == null ? '' : d.texto).replace(/\r/g, '').trim().slice(0, 3000);
  if (!texto) { borrarFila_(HOJA_ANIV, String(n)); return { ok: true }; }
  upsertFila_(sh, String(n), [String(n), texto_(d.titulo, 100), texto]);
  return { ok: true };
}

// ---------------- CARTA DEL DÍA POR CORREO (el texto va dentro del correo; sin enlaces) ----------------
function cartaDeHoy_(hoy, ultima) {
  var f = filas_(HOJA_CARTAS), mejor = null, bl = cartasBloq_();
  for (var i = 0; i < f.length; i++) {
    if (!fechaOk_(f[i][0]) || !String(f[i][2]).trim() || bl[f[i][0]]) continue;
    if (f[i][0] === hoy) return { fecha: f[i][0], titulo: f[i][1], texto: f[i][2] };
    if (ultima && f[i][0] < hoy && (!mejor || f[i][0] > mejor.fecha)) mejor = { fecha: f[i][0], titulo: f[i][1], texto: f[i][2] };
  }
  return ultima ? mejor : null;
}
function enviarCartaDelDia_(forzarRol) {
  var cfg = leerConfig_(), hoy = hoy_();
  if (!forzarRol && !funciones_(cfg).correo_carta) return 0;
  var c = cartaDeHoy_(hoy, !!forzarRol);
  if (!c) return 0;
  var dest = forzarRol || (['ella', 'yo', 'ambos'].indexOf(String(cfg.carta_correo_a)) >= 0 ? String(cfg.carta_correo_a) : 'ella');
  var props = PropertiesService.getScriptProperties(), enviados = [];
  try { enviados = JSON.parse(props.getProperty('ENVIADOS') || '[]'); } catch (x) { enviados = []; }
  var clave = 'carta|' + c.fecha + '|' + dest;
  if (!forzarRol && enviados.indexOf(clave) >= 0) return 0;
  var n = enviar_(dest, '💌 ' + (c.titulo || 'Tu carta de hoy'), (c.titulo ? c.titulo + '\n\n' : '') + c.texto, { icono: '&#128140;', titulo: c.titulo || 'Tu carta de hoy', cuando: 'Carta de hoy', fecha: fechaLarga_(c.fecha), texto: c.texto, alinear: 'left' });
  if (!forzarRol) { enviados.push(clave); props.setProperty('ENVIADOS', JSON.stringify(enviados.slice(-300))); registrar_('carta_correo', 'enviados: ' + n); }
  return n;
}
function cartaCorreoPrueba_(d) {
  var rol = (d && (d.rol === 'yo' || d.rol === 'ella' || d.rol === 'ambos')) ? d.rol : 'yo';
  var c = correos_();
  if (rol === 'ambos' ? (!c.yo && !c.ella) : !c[rol]) return { ok: false, error: 'sin-correos' };
  var n;
  try { n = enviarCartaDelDia_(rol); } catch (x) { registrar_('carta_correo_prueba', 'ERROR: ' + x); return { ok: false, error: 'envio', detalle: String(x).slice(0, 300) }; }
  if (!n) return { ok: false, error: 'sin-carta' };
  var cuota = null; try { cuota = MailApp.getRemainingDailyQuota(); } catch (q) {}
  return { ok: true, enviados: n, cuota: cuota };
}

// ---------------- ESTADO DEL SISTEMA + DATOS A PRUEBA DE IDIOMA ----------------
var HOJAS_ESPERADAS = ['CONFIGURACION', 'EVENTOS', 'CARTA_12', 'REGISTRO', 'LUGARES', 'FOTOS', 'CATEGORIAS', 'FAVORITOS', 'FECHAS', 'CORREOS', 'CARTAS', 'PENDIENTES'];
function fechaIso_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return Utilities.formatDate(v, libro_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  var s = String(v == null ? '' : v).trim(), m;
  if (fechaOk_(s)) return s;
  if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s))) return m[3] + '-' + pad2_(Number(m[2])) + '-' + pad2_(Number(m[1]));
  return '';
}
/** Columnas de fecha por hoja: [hoja, columna (1..n), permitir vacío] */
var COL_FECHAS = [[HOJA_FECHAS, 3, false], [HOJA_CARTAS, 1, false], [HOJA_FOTOS, 3, true], [HOJA_CAPSULAS, 5, false], [HOJA_CANCIONES, 5, true], [HOJA_METAS, 4, true]];
function validarDatos_() {
  var out = [];
  function add(nivel, hoja, detalle) { out.push({ nivel: nivel, hoja: hoja, detalle: detalle }); }
  var ss = libro_(), loc = ''; try { loc = ss.getSpreadsheetLocale(); } catch (e) {}
  // Lugares
  try {
    var sh = ss.getSheetByName(HOJA_LUGARES);
    if (sh && sh.getLastRow() > 1) {
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
      vals.forEach(function (r) {
        if (!r[0]) return;
        var rla = typeof r[2] === 'number' ? r[2] : Number(String(r[2]).replace(',', '.')), rlo = typeof r[3] === 'number' ? r[3] : Number(String(r[3]).replace(',', '.'));
        if (String(r[2]).trim() === '' || String(r[3]).trim() === '' || !isFinite(rla) || !isFinite(rlo)) add('error', 'LUGARES', '"' + r[1] + '": falta la ubicación. Edítalo y pega el enlace de Google Maps.');
        else if (Math.abs(rla) > 90 || Math.abs(rlo) > 180) add('aviso', 'LUGARES', '"' + r[1] + '": coordenadas con el punto decimal perdido (el sitio las compensa; usa "Reparar datos" para dejarlas limpias).');
      });
    }
  } catch (e) { add('aviso', 'LUGARES', 'No se pudo revisar: ' + e); }
  // Fechas
  COL_FECHAS.forEach(function (c) {
    try {
      var sh2 = ss.getSheetByName(c[0]); if (!sh2 || sh2.getLastRow() < 2) return;
      var malas = 0, ej = '';
      sh2.getRange(2, c[1], sh2.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) {
        var s = String(r[0]).trim();
        if (!s) return;
        if (!fechaOk_(s)) { malas++; if (!ej) ej = s; }
      });
      if (malas) add('aviso', c[0], malas + ' fecha(s) con formato raro' + (ej ? ' (ej.: "' + ej + '")' : '') + '. Usa "Reparar datos".');
    } catch (e) {}
  });
  // Correos y configuración
  var co = correos_();
  ['yo', 'ella'].forEach(function (k) { if (co[k] && !emailOk_(co[k])) add('error', 'CORREOS', 'El correo de "' + k + '" no parece válido.'); });
  var cfg = leerConfig_();
  if (cfg.fecha_inicio && !fechaOk_(String(cfg.fecha_inicio))) add('error', 'CONFIGURACION', 'fecha_inicio no tiene formato AAAA-MM-DD.');
  if (cfg.fecha_conocernos && !fechaOk_(String(cfg.fecha_conocernos))) add('error', 'CONFIGURACION', 'fecha_conocernos no tiene formato AAAA-MM-DD.');
  if (/^(es|pt|fr|de|it)/i.test(loc)) add('info', 'HOJA', 'La hoja usa idioma "' + loc + '" (coma decimal). El sitio ya lo compensa; si algo se ve raro, usa "Reparar datos".');
  return out;
}
function sistemaEstado_() {
  var hoy = hoy_(), cfg = leerConfig_(), P = PropertiesService.getScriptProperties(), ch = [];
  function c(n, t, d) { ch.push({ n: n, t: t, d: d }); }
  var ss = libro_(), hojas = {};
  ss.getSheets().forEach(function (s) { hojas[s.getName()] = Math.max(0, s.getLastRow() - 1); });
  var faltan = HOJAS_ESPERADAS.filter(function (h) { return !(h in hojas); });
  c(faltan.length ? 'error' : 'ok', 'Hojas de datos', faltan.length ? 'Faltan: ' + faltan.join(', ') + '. Ejecuta inicializar().' : 'Todas las hojas existen (' + Object.keys(hojas).length + ').');
  var trig = []; try { trig = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) {}
  c(trig.indexOf('enviarRecordatorios') >= 0 ? 'ok' : 'aviso', 'Avisos diarios (8:00 a. m.)', trig.indexOf('enviarRecordatorios') >= 0 ? 'Activos.' : 'Apagados: actívalos en Admin → Correos.');
  var cuota = null; try { cuota = MailApp.getRemainingDailyQuota(); } catch (e) {}
  c(cuota == null ? 'aviso' : cuota < 10 ? 'aviso' : 'ok', 'Cuota de correos de hoy', cuota == null ? 'No se pudo leer (¿falta permiso?).' : 'Quedan ' + cuota + '.');
  var co = correos_();
  c(co.yo && co.ella ? 'ok' : 'aviso', 'Correos guardados', 'Yo: ' + (co.yo ? 'sí' : 'falta') + ' · Ella: ' + (co.ella ? 'sí' : 'falta') + '.');
  c(P.getProperty('SITE_KEY') || P.getProperty('ADMIN_KEY') ? 'ok' : 'aviso', 'Contraseña de Admin', P.getProperty('SITE_KEY') || P.getProperty('ADMIN_KEY') ? 'Personalizada.' : 'Usas la contraseña por defecto (3457). Cámbiala creando SITE_KEY en Propiedades de la secuencia de comandos.');
  c(esVerdadero_(cfg.habilitado_12) ? 'info' : 'ok', 'Sorpresa del 12', esVerdadero_(cfg.habilitado_12) ? 'DESBLOQUEADA.' : 'Bloqueada.');
  var f = funciones_(cfg);
  c('info', 'Cartas por correo', f.correo_carta ? 'Activadas (a: ' + (cfg.carta_correo_a || 'ella') + ').' : 'Apagadas.');
  var datos = []; if (f.validar) { try { datos = validarDatos_(); } catch (e) { datos = [{ nivel: 'aviso', hoja: '-', detalle: 'La validación falló: ' + e }]; } }
  // últimos errores de la bitácora
  var errores = [];
  try {
    var rg = ss.getSheetByName(HOJA_REGISTRO);
    if (rg && rg.getLastRow() > 1) {
      var n = Math.min(60, rg.getLastRow() - 1);
      rg.getRange(rg.getLastRow() - n + 1, 1, n, 3).getDisplayValues().forEach(function (r) { if (/ERROR|RECHAZADO/i.test(String(r[2]))) errores.push({ cuando: r[0], accion: r[1], detalle: String(r[2]).slice(0, 200) }); });
      errores = errores.slice(-8).reverse();
    }
  } catch (e) {}
  return { ok: true, version: VERSION_SITIO, hoy: hoy, rol: ROL_, checks: ch, datos: datos, errores: errores, hojas: hojas, fn: f };
}
function sistemaReparar_() {
  var ss = libro_(), cont = 0;
  // 1) Coordenadas de LUGARES, como texto limpio con punto decimal
  var lug = ss.getSheetByName(HOJA_LUGARES);
  if (lug && lug.getLastRow() > 1) {
    var n = lug.getLastRow() - 1, rg = lug.getRange(2, 3, n, 2), raw = rg.getValues(), out = [];
    lug.getRange(1, 3, Math.max(lug.getMaxRows(), 2), 2).setNumberFormat('@');
    raw.forEach(function (r) {
      var la = coord_(r[0], 90), lo = coord_(r[1], 180), nuevo = [isFinite(la) ? String(la) : String(r[0]), isFinite(lo) ? String(lo) : String(r[1])];
      if (nuevo[0] !== String(r[0]) || nuevo[1] !== String(r[1]) || typeof r[0] === 'number') cont++;
      out.push(nuevo);
    });
    rg.setValues(out);
  }
  // 2) Fechas: todo a texto AAAA-MM-DD
  COL_FECHAS.forEach(function (c) {
    var sh = ss.getSheetByName(c[0]); if (!sh || sh.getLastRow() < 2) return;
    var m = sh.getLastRow() - 1, rg2 = sh.getRange(2, c[1], m, 1), raw2 = rg2.getValues(), out2 = [], cambio = false;
    sh.getRange(1, c[1], Math.max(sh.getMaxRows(), 2), 1).setNumberFormat('@');
    raw2.forEach(function (r) {
      var iso = fechaIso_(r[0]), orig = (Object.prototype.toString.call(r[0]) === '[object Date]') ? null : String(r[0]);
      if (iso && iso !== orig) { cambio = true; cont++; out2.push([iso]); } else out2.push([orig == null ? '' : orig]);
    });
    if (cambio) rg2.setValues(out2);
  });
  // 3) CONFIGURACION: columna de valores como texto (fecha_inicio, fecha_conocernos...) y fechas ya convertidas devueltas a AAAA-MM-DD
  var cf = ss.getSheetByName(HOJA_CONFIG);
  if (cf && cf.getLastRow() > 1) {
    var nc = cf.getLastRow() - 1, rgc = cf.getRange(2, 2, nc, 1), rawc = rgc.getValues(), outc = [], camb = false;
    cf.getRange('B:B').setNumberFormat('@');
    rawc.forEach(function (r) {
      var esFecha = Object.prototype.toString.call(r[0]) === '[object Date]';
      if (esFecha) { camb = true; cont++; outc.push([valorCfg_(r[0])]); } else outc.push([r[0] === true ? 'TRUE' : r[0] === false ? 'FALSE' : String(r[0])]);
    });
    if (camb) rgc.setValues(outc);
  }
  CacheService.getScriptCache().remove('hub_v1');
  registrar_('sistema_reparar', 'OK: ' + cont + ' cambio(s)');
  return { ok: true, reparados: cont };
}


// ============================ FASE 4: subir fotos desde el administrador ============================
/** Decodifica un JPEG en base64 comprobando su firma y su tamaño. */
function jpegBytes_(b64, max) {
  var limpio = String(b64 || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!limpio || limpio.length > MAX_UPLOAD) return { error: 'tamano' };
  var bytes;
  try { bytes = Utilities.base64Decode(limpio); } catch (x) { return { error: 'datos' }; }
  if (bytes.length > max || bytes.length < 200) return { error: 'tamano' };
  if ((bytes[0] & 255) !== 255 || (bytes[1] & 255) !== 216 || (bytes[2] & 255) !== 255) return { error: 'tipo' };
  return { bytes: bytes };
}
/** El administrador sube una foto (más su miniatura) a la carpeta privada de Drive y queda publicada con sus datos. */
function fotoSubir_(d) {
  if (!limitar_('subir', 80, 3600)) return { ok: false, error: 'limite' };
  var fecha = texto_(d.fecha, 10);
  if (fecha && !fechaOk_(fecha)) return { ok: false, error: 'fecha' };
  var grande = jpegBytes_(d.imagen, MAX_FOTO_BYTES);
  if (grande.error) return { ok: false, error: grande.error };
  var mini = d.miniatura ? jpegBytes_(d.miniatura, 80000) : null;
  if (mini && mini.error) mini = null;                              // sin miniatura sigue funcionando (se usa la grande)
  var cats = (Array.isArray(d.categorias) ? d.categorias : []).map(function (c) { return texto_(c, 30).replace(/,/g, ''); }).filter(String).slice(0, 8).join(', ');
  var id = 'a' + new Date().getTime().toString(36) + Math.floor(Math.random() * 1000).toString(36);
  var carpeta = carpetaFotos_();
  var f = carpeta.createFile(Utilities.newBlob(grande.bytes, 'image/jpeg', id + '.jpg'));
  var mid = mini ? carpeta.createFile(Utilities.newBlob(mini.bytes, 'image/jpeg', id + '_mini.jpg')).getId() : '';
  hoja_(HOJA_FOTOS).appendRow(['drive_' + f.getId(), texto_(d.lugar_id, 40), fecha, cats, texto_(d.nota, 300), mid]);
  return { ok: true, id: f.getId() };
}
/** Quita una foto del sitio. Si está en Drive, también va a la papelera (foto y miniatura). */
function fotoBorrar_(d) {
  var archivo = texto_(d.archivo, 80);
  if (!archivoOk_(archivo)) return { ok: false, error: 'datos' };
  var sh = hoja_(HOJA_FOTOS), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === archivo) {
    if (archivo.indexOf('drive_') === 0) {
      [archivo.slice(6), String(v[i][5] || '')].forEach(function (id) { if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) { console.error('papelera: ' + x); } } });
    }
    sh.deleteRow(i + 1);
    return { ok: true };
  }
  return { ok: false, error: 'datos' };
}