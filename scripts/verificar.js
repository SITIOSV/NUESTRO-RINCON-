// Revisa que el código esté sano antes de subirlo: sintaxis + funciones imprescindibles + páginas + caché del service worker.
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const raiz = path.join(__dirname, '..'); let fallos = 0;
const ok = (m) => console.log('  ✔ ' + m), mal = (m) => { fallos++; console.log('  ✘ ' + m); };
const gs = fs.readFileSync(path.join(raiz, 'apps-script/Code.gs'), 'utf8');
const tmp = path.join(os.tmpdir(), 'rincon_chk.js'); fs.writeFileSync(tmp, gs);
try { cp.execSync('node --check "' + tmp + '"', { stdio: 'pipe' }); ok('Code.gs: sintaxis correcta'); } catch (e) { mal('Code.gs: error de sintaxis\n' + String(e.stderr || e)); }
const exigidas = ['doGet', 'doPost', 'hubPost_', 'autorizarAdmin_', 'enviarRecordatorios', 'correoHtml_', 'sistemaEstado_', 'validarDatos_', 'funciones_', 'metaToggle_', 'capsulaCrear_', 'anivCarta_', 'cartaDeHoy_', 'configGuardar_', 'autorizar', 'inicializar'];
const faltan = exigidas.filter((f) => !new RegExp('function\\s+' + f + '\\s*\\(').test(gs));
faltan.length ? mal('Code.gs: faltan funciones: ' + faltan.join(', ')) : ok('Code.gs: ' + exigidas.length + ' funciones clave presentes');
['hub-avisos.js', 'hub-disp.js', 'hub-estado.js', 'fx.js', 'busy.js', 'intro.js', 'intro-estilos.js', 'variedad.js', 'regalo-escena.js', 'regalo-calendario.js'].forEach((f) => { try { cp.execSync('node --check "' + path.join(raiz, 'sitio', f) + '"', { stdio: 'pipe' }); ok(f + ': sintaxis correcta'); } catch (e) { mal(f + ': error de sintaxis'); } });
try { cp.execFileSync(process.execPath, [path.join(raiz, 'scripts/generar-paginas.mjs'), '--check'], { stdio: 'pipe' }); ok('Páginas del hub sincronizadas con la plantilla'); } catch (e) { mal('Páginas del hub desincronizadas: ejecuta node scripts/generar-paginas.mjs\n' + String(e.stdout || '')); }
['tokens.css', 'hub.css', 'intro.css', 'regalo.css'].forEach((f) => { fs.existsSync(path.join(raiz, 'sitio', f)) ? ok(f + ': presente') : mal(f + ': falta'); });
const sinMod = fs.readdirSync(path.join(raiz, 'sitio')).filter((f) => f.endsWith('.html')).filter((f) => { const t = fs.readFileSync(path.join(raiz, 'sitio', f), 'utf8'); return /src="hub\.js/.test(t) && !/hub-avisos\.js/.test(t) || /src="hub\.js/.test(t) && !/hub-disp\.js/.test(t) || /src="hub\.js/.test(t) && !/hub-estado\.js/.test(t); });
sinMod.length ? mal('Páginas sin los módulos del hub: ' + sinMod.join(', ')) : ok('Todas las páginas cargan los módulos del hub');
const js = path.join(raiz, 'sitio/hub.js');
try { cp.execSync('node --check "' + js + '"', { stdio: 'pipe' }); ok('hub.js: sintaxis correcta'); } catch (e) { mal('hub.js: error de sintaxis\n' + String(e.stderr || e)); }
const sw = fs.readFileSync(path.join(raiz, 'sitio/sw.js'), 'utf8');
/rincon-v\d+/.test(sw) ? ok('sw.js: ' + sw.match(/rincon-v\d+/)[0] + ' (súbelo de número en cada versión)') : mal('sw.js: falta el nombre de caché');
const shell = (sw.match(/const SHELL = \[([\s\S]*?)\];/) || [])[1] || '';
const assets = [...shell.matchAll(/'([^']+)'/g)].map((x) => x[1]).filter((p) => p !== './');
const sin = assets.filter((p) => !fs.existsSync(path.join(raiz, 'sitio', p)));
sin.length ? mal('sw.js lista archivos que no existen: ' + sin.join(', ')) : ok(assets.length + ' archivos del service worker existen');
const htmls = fs.readdirSync(path.join(raiz, 'sitio')).filter((f) => f.endsWith('.html'));
const sinFrame = htmls.filter((f) => !/frame-src https:\/\/www\.google\.com/.test(fs.readFileSync(path.join(raiz, 'sitio', f), 'utf8')) && f !== 'index.html' && f !== 'regalo.html');
sinFrame.length ? mal('Estas páginas no permiten el mapa de Google (CSP): ' + sinFrame.join(', ')) : ok('CSP con mapa de Google en las páginas del hub');
const sinTokens = htmls.filter((f) => { const t = fs.readFileSync(path.join(raiz, 'sitio', f), 'utf8'); return /hub\.css|regalo\.css/.test(t) && !/tokens\.css/.test(t); });
sinTokens.length ? mal('Páginas que no cargan tokens.css: ' + sinTokens.join(', ')) : ok('Todas las páginas comparten tokens.css');
const zoom = fs.readFileSync(path.join(raiz, 'sitio/regalo.html'), 'utf8');
/user-scalable=no/.test(zoom) ? mal('regalo.html: vuelve a bloquear el zoom') : ok('regalo.html: zoom accesible');
console.log(fallos ? '\nHay ' + fallos + ' problema(s).' : '\nTodo en orden ✔'); process.exit(fallos ? 1 : 0);
