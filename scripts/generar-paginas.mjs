// Genera los cascarones HTML del hub desde una sola plantilla.
// Uso:
//   node scripts/generar-paginas.mjs          → reescribe las páginas
//   node scripts/generar-paginas.mjs --check  → falla si alguna página no coincide
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const plantilla = fs.readFileSync(path.join(raiz, 'scripts/plantillas/pagina.html'), 'utf8');
const salida = path.join(raiz, 'sitio');
const comprobar = process.argv.includes('--check');

const CSP_BASE = "default-src 'none'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://www.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: https://tile.openstreetmap.org https://*.basemaps.cartocdn.com https://server.arcgisonline.com https://cdnjs.cloudflare.com; connect-src 'self' https://firestore.googleapis.com https://script.google.com https://script.googleusercontent.com https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com https://fcm.googleapis.com https://www.googleapis.com; frame-src https://www.google.com; base-uri 'none'; form-action 'none'; object-src 'none'; worker-src 'self'; manifest-src 'self'";
const CSP_ADVIENTO = CSP_BASE.replace(
  'frame-src https://www.google.com;',
  "frame-src https://www.google.com https://open.spotify.com https://www.youtube-nocookie.com https://drive.google.com; media-src 'self' https:;"
);

const OG = `<meta property="og:type" content="website">
<meta property="og:title" content="Nuestro Rincón, mi reina ♥">
<meta property="og:description" content="Un rinconcito solo para ti.">
<meta property="og:url" content="https://sitiosv.github.io/NUESTRO-RINCON-/">
<meta property="og:image" content="https://sitiosv.github.io/NUESTRO-RINCON-/portada.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://sitiosv.github.io/NUESTRO-RINCON-/portada.png">`;

const INTRO = `<div id="intro-cal" role="presentation" aria-hidden="true">
  <div class="cal-world"><div class="cal-rig" id="cal-rig"><div class="cal-sheet" id="cal-sheet"></div></div></div>
  <div class="cal-fade" id="cal-fade"></div>
  <div class="cal-vig"></div>
  <div class="cal-flash" id="cal-flash"></div>
  <button id="intro-skip" type="button" aria-label="Saltar la introducción">Saltar ›</button>
</div>`;

const paginas = [
  {
    archivo: 'index.html',
    titulo: 'Nuestro rincón',
    pagina: 'home',
    extraHead: OG,
    extraCss: '<link rel="stylesheet" href="intro.css">',
    cuerpo: INTRO,
    preScripts: '<script src="busy.js"></script>\n<script src="variedad.js"></script>\n<script src="intro.js"></script>'
  },
  { archivo: 'adviento.html', titulo: 'Calendario de adviento · Nuestro rincón', pagina: 'adviento', csp: CSP_ADVIENTO },
  { archivo: 'cartas.html', titulo: 'Cartas diarias · Nuestro rincón', pagina: 'cartas' },
  { archivo: 'fotos.html', titulo: 'Fotos · Nuestro rincón', pagina: 'fotos' },
  { archivo: 'lugares.html', titulo: 'Lugares visitados · Nuestro rincón', pagina: 'lugares' },
  { archivo: 'fechas.html', titulo: 'Fechas importantes · Nuestro rincón', pagina: 'fechas' },
  { archivo: 'linea.html', titulo: 'Línea de tiempo · Nuestro rincón', pagina: 'linea' },
  { archivo: 'favoritos.html', titulo: 'Favoritos · Nuestro rincón', pagina: 'favoritos' },
  { archivo: 'metas.html', titulo: 'Sueños y metas · Nuestro rincón', pagina: 'metas' },
  { archivo: 'capsulas.html', titulo: 'Cápsulas del tiempo · Nuestro rincón', pagina: 'capsulas' },
  { archivo: 'musica.html', titulo: 'Música · Nuestro rincón', pagina: 'musica' },
  { archivo: 'retro.html', titulo: 'Retrospectiva · Nuestro rincón', pagina: 'retro' },
  { archivo: 'resumen.html', titulo: 'Nuestro año · Nuestro rincón', pagina: 'resumen' },
  { archivo: 'pendientes.html', titulo: 'Pendientes · Nuestro rincón', pagina: 'pend' },
  { archivo: 'admin.html', titulo: 'Panel admin · Nuestro rincón', pagina: 'admin' }
];

function render(p) {
  const valores = {
    '{{TITULO}}': p.titulo,
    '{{PAGINA}}': p.pagina,
    '{{CSP}}': p.csp || CSP_BASE,
    '{{EXTRA_HEAD}}': p.extraHead || '',
    '{{EXTRA_CSS}}': p.extraCss || '',
    '{{BODY}}': p.cuerpo || '',
    '{{PRE_SCRIPTS}}': p.preScripts || '',
    '{{EXTRA_SCRIPTS}}': p.extraScripts || ''
  };
  let html = plantilla;
  for (const [clave, valor] of Object.entries(valores)) html = html.split(clave).join(valor);
  return html.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}

let fallos = 0;
for (const p of paginas) {
  const destino = path.join(salida, p.archivo);
  const html = render(p);
  if (comprobar) {
    const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf8') : '';
    if (actual !== html) {
      fallos++;
      console.log('  ✘ ' + p.archivo + ' no coincide con scripts/plantillas/pagina.html');
    }
  } else {
    fs.writeFileSync(destino, html);
    console.log('  ✔ ' + p.archivo);
  }
}
if (comprobar) {
  console.log(fallos ? '\nHay ' + fallos + ' página(s) desincronizada(s). Ejecuta: node scripts/generar-paginas.mjs' : '\nTodas las páginas están sincronizadas ✔');
  process.exit(fallos ? 1 : 0);
}
