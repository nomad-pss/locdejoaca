#!/usr/bin/env node
/* =====================================================================
   Kastelul Vesel â€“ site-ul local, cu regenerare È™i reÃ®ncÄƒrcare automatÄƒ
   ---------------------------------------------------------------------
   1. ruleazÄƒ generarea (scripts/genereaza.mjs);
   2. porneÈ™te un server local (http://localhost:5507, sau urmÄƒtorul port liber);
   3. urmÄƒreÈ™te folderul continut/: la orice modificare (fiÈ™ier nou, redenumit,
      È™ters, _info.md salvat) regenereazÄƒ datele È™i reÃ®ncarcÄƒ pagina Ã®n browser;
   4. la modificÄƒri Ã®n index.html, css/ sau js/ doar reÃ®ncarcÄƒ pagina.

   Rulare:  npm start                 (sau dublu-click pe PORNESTE-SITE.bat)
            npm start -- --deschide   (deschide È™i browserul)
   Oprire:  Ctrl+C sau Ã®nchiderea ferestrei.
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

// Scriptul adÄƒugat Ã®n paginÄƒ: ascultÄƒ serverul È™i reÃ®ncarcÄƒ pagina cÃ¢nd i se spune
const RELOAD_SNIPPET = `<script>/* reÃ®ncÄƒrcare automatÄƒ â€“ doar Ã®n modul local */
(function(){var es=new EventSource('${RELOAD_PATH.slice(1)}');es.onmessage=function(){location.reload();};})();
</script>`;

const ora = () => new Date().toLocaleTimeString('ro-RO');
const log = (msg) => console.log(`[${ora()}] ${msg}`);

/* ---------------------------------------------------------------- reÃ®ncÄƒrcare (Server-Sent Events) */

const clients = new Set();
function reloadBrowsers() {
  for (const res of clients) res.write('data: reload\n\n');
  if (clients.size) log(`ðŸ”„ Pagina reÃ®ncÄƒrcatÄƒ Ã®n browser (${clients.size} ${clients.size === 1 ? 'fereastrÄƒ' : 'ferestre'}).`);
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
      res.end(`Nu existÄƒ: ${pathname}`);
      return;
    }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (type.startsWith('text/html')) {
      const html = data.toString('utf8');
      data = Buffer.from(html.includes('</body>') ? html.replace('</body>', `${RELOAD_SNIPPET}\n</body>`) : html + RELOAD_SNIPPET);
    }
    // FÄƒrÄƒ cache: la reÃ®ncÄƒrcare browserul ia mereu fiÈ™ierele noi
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

function listen(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(serve);
    server.once('error', (e) => {
      if (e.code === 'EADDRINUSE' && port < FIRST_PORT + 20) resolve(listen(port + 1));
      else reject(e);
    });
    server.listen(port, '127.0.0.1', () => resolve(port));
  });
}

/* ---------------------------------------------------------------- generare */

let building = false;
let again = false;

// RuleazÄƒ generatorul Ã®ntr-un proces separat (de fiecare datÄƒ de la zero)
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
    log('âš™  Regenerez dateleâ€¦');
    const ok = await build();
    if (ok) reloadBrowsers();
    else log('âŒ Generarea a eÈ™uat â€“ vezi mesajul de mai sus. Pagina nu a fost reÃ®ncÄƒrcatÄƒ.');
  } while (again);
  building = false;
}

/* ---------------------------------------------------------------- urmÄƒrire fiÈ™iere */

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

const changed = new Set();
const rebuildSoon = debounce(() => {
  const list = [...changed]; changed.clear();
  log(`âœ  Modificat Ã®n continut/: ${list.slice(0, 3).join(', ')}${list.length > 3 ? ` È™i Ã®ncÄƒ ${list.length - 3}` : ''}`);
  rebuild();
}, 600);

const reloadSoon = debounce((what) => { log(`âœ  Modificat: ${what}`); reloadBrowsers(); }, 200);

function watch() {
  // continut/ â€“ orice schimbare (inclusiv fiÈ™iere noi, redenumite sau È™terse) => regenerare
  fs.watch(path.join(ROOT, 'continut'), { recursive: true }, (event, name) => {
    changed.add(name ? String(name).split(path.sep).join('/') : '(necunoscut)');
    rebuildSoon();
  });
  // css/ È™i js/ â€“ doar reÃ®ncÄƒrcare
  for (const dir of ['css', 'js']) {
    fs.watch(path.join(ROOT, dir), { recursive: true }, (event, name) => reloadSoon(`${dir}/${name || ''}`));
  }
  // index.html (urmÄƒrim folderul, pentru cÄƒ unele editoare salveazÄƒ prin Ã®nlocuirea fiÈ™ierului)
  fs.watch(ROOT, (event, name) => { if (name === 'index.html') reloadSoon('index.html'); });
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref();
}

/* ---------------------------------------------------------------- pornire */

async function main() {
  log('âš™  Generez datele site-uluiâ€¦');
  if (!(await build())) log('âŒ Prima generare a eÈ™uat â€“ reparÄƒ problema de mai sus; la urmÄƒtoarea salvare Ã®ncerc din nou.');

  const port = await listen(FIRST_PORT);
  const url = `http://localhost:${port}/`;
  watch();

  const line = 'â•'.repeat(62);
  console.log(`\n${line}`);
  console.log('   âœ…  SITE-UL RULEAZÄ‚ LOCAL');
  console.log(`   Adresa:  ${url}`);
  console.log('');
  console.log('   Modifici ceva Ã®n continut/ (poze, foldere, _info.md)?');
  console.log('   Datele se regenereazÄƒ È™i pagina se reÃ®ncarcÄƒ singurÄƒ.');
  console.log('');
  console.log('   â›”  Pentru OPRIRE: Ã®nchide aceastÄƒ fereastrÄƒ (sau Ctrl+C).');
  console.log(`${line}\n`);

  if (OPEN_BROWSER) openBrowser(url);
}

main().catch((e) => { console.error(e); process.exit(1); });
