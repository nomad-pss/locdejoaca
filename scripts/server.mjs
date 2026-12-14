#!/usr/bin/env node
/* =====================================================================
   Kastelul Vesel – site-ul local, cu regenerare și reîncărcare automată
   ---------------------------------------------------------------------
   1. rulează generarea (scripts/genereaza.mjs);
   2. pornește un server local (http://localhost:5507, sau următorul port liber);
   3. urmărește folderul continut/: la orice modificare (fișier nou, redenumit,
      șters, _info.md salvat) regenerează datele și reîncarcă pagina în browser;
   4. la modificări în index.html, css/ sau js/ doar reîncarcă pagina.

   Rulare:  npm start                 (sau dublu-click pe PORNESTE-SITE.bat)
            npm start -- --deschide   (deschide și browserul)
   Oprire:  Ctrl+C sau închiderea ferestrei.
   ===================================================================== */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GENERATOR = path.join(ROOT, 'scripts', 'genereaza.mjs');
const FIRST_PORT = Number(process.env.PORT) || 5507;
const OPEN_BROWSER = process.argv.includes('--deschide');
const RELOAD_PATH = '/__reincarca';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

// Scriptul adăugat în pagină: ascultă serverul și reîncarcă pagina când i se spune
const RELOAD_SNIPPET = `<script>/* reîncărcare automată – doar în modul local */
(function(){var es=new EventSource('${RELOAD_PATH.slice(1)}');es.onmessage=function(){location.reload();};})();
</script>`;

const ora = () => new Date().toLocaleTimeString('ro-RO');
const log = (msg) => console.log(`[${ora()}] ${msg}`);

/* ---------------------------------------------------------------- reîncărcare (Server-Sent Events) */

const clients = new Set();
function reloadBrowsers() {
  for (const res of clients) res.write('data: reload\n\n');
  if (clients.size) log(`🔄 Pagina reîncărcată în browser (${clients.size} ${clients.size === 1 ? 'fereastră' : 'ferestre'}).`);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000).unref();

/* ---------------------------------------------------------------- server static */

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === RELOAD_PATH) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': conectat\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { pathname = '/'; }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.resolve(ROOT, '.' + pathname);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end('Interzis'); return; }

  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Nu există: ${pathname}`);
      return;
    }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (type.startsWith('text/html')) {
      const html = data.toString('utf8');
      data = Buffer.from(html.includes('</body>') ? html.replace('</body>', `${RELOAD_SNIPPET}\n</body>`) : html + RELOAD_SNIPPET);
    }
    // Fără cache: la reîncărcare browserul ia mereu fișierele noi
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

function listen(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(serve);
    // Port ocupat (EADDRINUSE) sau rezervat de Windows (EACCES) => încercăm următorul;
    // după 20 de încercări lăsăm sistemul să aleagă un port liber (0)
    server.once('error', (e) => {
      if (!['EADDRINUSE', 'EACCES'].includes(e.code) || port === 0) { reject(e); return; }
      resolve(listen(port < FIRST_PORT + 20 ? port + 1 : 0));
    });
    server.listen(port, '127.0.0.1', () => resolve(server.address().port));
  });
}

/* ---------------------------------------------------------------- generare */

let building = false;
let again = false;

// Rulează generatorul într-un proces separat (de fiecare dată de la zero)
function build() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [GENERATOR], { cwd: ROOT, stdio: 'inherit' });
    child.on('exit', (code) => resolve(code === 0));
    child.on('error', (e) => { console.error(e); resolve(false); });
  });
}

async function rebuild() {
  if (building) { again = true; return; }
  building = true;
  do {
    again = false;
    log('⚙  Regenerez datele…');
    const ok = await build();
    if (ok) reloadBrowsers();
    else log('❌ Generarea a eșuat – vezi mesajul de mai sus. Pagina nu a fost reîncărcată.');
  } while (again);
  building = false;
}

/* ---------------------------------------------------------------- urmărire fișiere */

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

const changed = new Set();
const rebuildSoon = debounce(() => {
  const list = [...changed]; changed.clear();
  log(`✏  Modificat în continut/: ${list.slice(0, 3).join(', ')}${list.length > 3 ? ` și încă ${list.length - 3}` : ''}`);
  rebuild();
}, 600);

const reloadSoon = debounce((what) => { log(`✏  Modificat: ${what}`); reloadBrowsers(); }, 200);

function watch() {
  // continut/ – orice schimbare (inclusiv fișiere noi, redenumite sau șterse) => regenerare
  fs.watch(path.join(ROOT, 'continut'), { recursive: true }, (event, name) => {
    changed.add(name ? String(name).split(path.sep).join('/') : '(necunoscut)');
    rebuildSoon();
  });
  // css/ și js/ – doar reîncărcare
  for (const dir of ['css', 'js']) {
    fs.watch(path.join(ROOT, dir), { recursive: true }, (event, name) => reloadSoon(`${dir}/${name || ''}`));
  }
  // index.html (urmărim folderul, pentru că unele editoare salvează prin înlocuirea fișierului)
  fs.watch(ROOT, (event, name) => { if (name === 'index.html') reloadSoon('index.html'); });
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref();
}

/* ---------------------------------------------------------------- pornire */

async function main() {
  log('⚙  Generez datele site-ului…');
  if (!(await build())) log('❌ Prima generare a eșuat – repară problema de mai sus; la următoarea salvare încerc din nou.');

  const port = await listen(FIRST_PORT);
  const url = `http://localhost:${port}/`;
  watch();

  const line = '═'.repeat(62);
  console.log(`\n${line}`);
  console.log('   ✅  SITE-UL RULEAZĂ LOCAL');
  console.log(`   Adresa:  ${url}`);
  console.log('');
  console.log('   Modifici ceva în continut/ (poze, foldere, _info.md)?');
  console.log('   Datele se regenerează și pagina se reîncarcă singură.');
  console.log('');
  console.log('   ⛔  Pentru OPRIRE: închide această fereastră (sau Ctrl+C).');
  console.log(`${line}\n`);

  if (OPEN_BROWSER) openBrowser(url);
}

main().catch((e) => { console.error(e); process.exit(1); });
