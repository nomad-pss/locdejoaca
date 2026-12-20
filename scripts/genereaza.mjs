#!/usr/bin/env node
/* =====================================================================
   Kastelul Vesel – generatorul site-ului
   ---------------------------------------------------------------------
   Parcurge folderul continut/ și produce:
     gen/continut.json   – tot conținutul (categorii, subcategorii, produse, poze, date generale)
     gen/img/...         – pozele optimizate: varianta mare (max 1600 px) și cea mică (pentru carduri)
   Pozele originale din continut/ NU sunt modificate.

   Rulare:  npm run build              (generează gen/ pentru previzualizare locală)
            npm run site               (în plus, copiază site-ul complet în _site/ – folosit de GitHub Actions)

   Structura și regulile de sortare sunt descrise în README.md și CLAUDE.md.
   ===================================================================== */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'continut');
const GEN = path.join(ROOT, 'gen');
const IMG_OUT = path.join(GEN, 'img');
const MANIFEST = path.join(IMG_OUT, '.manifest.json');

// Variantele de poză: „mare" pentru galerie, „mic" pentru carduri și miniaturi
const SIZES = {
  mare: { width: 1600, quality: 80 },
  mic: { width: 640, quality: 72 },
};
const SETTINGS_KEY = `webp-v1-${JSON.stringify(SIZES)}`;
const IMG_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const INFO = '_info.md';

const warnings = [];
const warn = (msg) => { warnings.push(msg); console.warn(`⚠  ${msg}`); };
const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');

/* ---------------------------------------------------------------- ajutoare text */

const collator = new Intl.Collator('ro', { numeric: true, sensitivity: 'base' });

// „Crăciun Expres" / „craciun expres" -> „craciun-expres"
const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// „10-mese-albe-rotunde" -> { prefix: 10, base: "mese-albe-rotunde" }
function splitPrefix(folder) {
  const m = folder.match(/^(\d+)[-_. ]+(.+)$/);
  return m ? { prefix: Number(m[1]), base: m[2] } : { prefix: null, base: folder };
}

// „candy-house" -> „Candy House"
function prettyName(base) {
  return base.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    .split(' ').map((w) => (w ? w[0].toLocaleUpperCase('ro') + w.slice(1) : w)).join(' ');
}

const str = (v) => (v === null || v === undefined ? '' : String(v).trim());

// Prețul 0 (valoarea implicită din șablon / Pages CMS) înseamnă „fără preț": 0, 0,00, „0 lei"
const isZeroPrice = (v) => /^0+([.,]0+)?\s*(lei|ron)?$/i.test(str(v));

// Elimină marcajele Markdown simple din text (**, _, `, linkuri), păstrând cuvintele
function plainInline(s) {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(\*|_)(.+?)\1/g, '$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1')
    .trim();
}

// Textul de sub front-matter: paragrafe -> descriere, liniile „- ..." -> puncte (lista cu bife)
function parseBody(body) {
  const paragraphs = [];
  const points = [];
  let current = [];
  const flush = () => { if (current.length) { paragraphs.push(plainInline(current.join(' '))); current = []; } };
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const item = line.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (item) { flush(); const t = plainInline(item[1]); if (t) points.push(t); continue; }
    if (!line || /^#{1,6}\s*$/.test(line)) { flush(); continue; }
    current.push(line.replace(/^#{1,6}\s+/, ''));
  }
  flush();
  return { descriere: paragraphs.filter(Boolean), puncte: points };
}

/* ---------------------------------------------------------------- citire fișiere */

async function readInfo(dir) {
  const file = path.join(dir, INFO);
  let text;
  try { text = await fs.readFile(file, 'utf8'); } catch { return { data: {}, body: { descriere: [], puncte: [] }, exists: false }; }
  return { ...parseFrontMatter(text.replace(/^﻿/, ''), file), exists: true };
}

function parseFrontMatter(text, file) {
  const m = text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  let data = {};
  let body = text;
  if (m) {
    body = m[2];
    try {
      data = YAML.parse(m[1]) || {};
      if (typeof data !== 'object' || Array.isArray(data)) { warn(`${rel(file)}: front-matter-ul nu e o listă de câmpuri „cheie: valoare" – ignorat`); data = {}; }
    } catch (e) {
      warn(`${rel(file)}: front-matter invalid (${e.message.split('\n')[0]}) – câmpurile sunt ignorate`);
    }
  }
  return { data, body: parseBody(body) };
}

// Ce e într-un folder (fără ce începe cu _ sau ., în afară de _info.md)
async function listDir(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const dirs = [];
  const images = [];
  for (const e of entries) {
    if (e.name.startsWith('_') || e.name.startsWith('.')) continue;
    if (e.isDirectory()) dirs.push(e.name);
    else if (e.isFile() && IMG_EXT.has(path.extname(e.name).toLowerCase())) images.push(e.name);
  }
  images.sort(collator.compare);
  return { dirs, images };
}

/* ---------------------------------------------------------------- sortare */

function parseOrder(value, file) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n)) { warn(`${rel(file)}: „ordine: ${value}" nu e un număr – ignorat`); return null; }
  return n;
}

// 1) „ordine" crescător (cele fără ordine la final); 2) prefixul numeric al folderului; 3) alfabetic
function sortLevel(items, where) {
  const key = (it) => it._sort; // { ordine, prefix, label }
  const seen = new Map();
  for (const it of items) {
    const { ordine, label } = key(it);
    if (ordine === null) continue;
    if (seen.has(ordine)) warn(`${where}: „${seen.get(ordine)}" și „${label}" au aceeași ordine (${ordine})`);
    else seen.set(ordine, label);
  }
  const nullsLast = (a, b) => (a === null) - (b === null) || (a !== null && b !== null ? a - b : 0);
  return items.sort((x, y) => {
    const a = key(x); const b = key(y);
    return nullsLast(a.ordine, b.ordine) || nullsLast(a.prefix, b.prefix) || collator.compare(a.label, b.label);
  });
}

/* ---------------------------------------------------------------- poze */

let manifest = {};
const produced = new Set();
const queue = [];

// Programează optimizarea unei poze; întoarce imediat căile relative folosite de site
function image(srcAbs, outRelBase) {
  const out = {
    mare: `gen/img/${outRelBase}.webp`,
    mic: `gen/img/${outRelBase}-mic.webp`,
  };
  produced.add(out.mare); produced.add(out.mic);
  queue.push({ srcAbs, outRelBase, out });
  return out;
}

async function processImage({ srcAbs, outRelBase, out }) {
  const buf = await fs.readFile(srcAbs);
  const hash = crypto.createHash('sha1').update(buf).update(SETTINGS_KEY).digest('hex');
  const absMare = path.join(ROOT, out.mare);
  const absMic = path.join(ROOT, out.mic);
  const exists = async (p) => fs.access(p).then(() => true, () => false);
  if (manifest[outRelBase] === hash && await exists(absMare) && await exists(absMic)) return 'skip';
  await fs.mkdir(path.dirname(absMare), { recursive: true });
  try {
    const base = sharp(buf, { failOn: 'none' }).rotate(); // .rotate() = respectă orientarea din EXIF
    await base.clone().resize({ width: SIZES.mare.width, withoutEnlargement: true })
      .webp({ quality: SIZES.mare.quality, effort: 5 }).toFile(absMare);
    await base.clone().resize({ width: SIZES.mic.width, withoutEnlargement: true })
      .webp({ quality: SIZES.mic.quality, effort: 5 }).toFile(absMic);
  } catch (e) {
    warn(`${rel(srcAbs)}: poza nu a putut fi procesată (${e.message})`);
    produced.delete(out.mare); produced.delete(out.mic);
    return 'error';
  }
  manifest[outRelBase] = hash;
  return 'done';
}

async function runQueue(concurrency = 4) {
  const stats = { done: 0, skip: 0, error: 0 };
  let i = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (i < queue.length) {
      const job = queue[i++];
      stats[await processImage(job)]++;
    }
  }));
  return stats;
}

// Numele pozelor dintr-un folder, fără coliziuni (01.jpg și 01.png -> 01, 01-png)
function photoList(dirAbs, images, outDir) {
  const used = new Set();
  return images.map((name) => {
    let base = slugify(path.parse(name).name) || 'poza';
    if (used.has(base)) base = `${base}-${slugify(path.extname(name))}`;
    used.add(base);
    return image(path.join(dirAbs, name), `${outDir}/${base}`);
  });
}

// Șterge pozele generate care nu mai au corespondent în continut/
async function cleanStale() {
  let removed = 0;
  async function walk(dir) {
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) {
        await walk(abs);
        if (!(await fs.readdir(abs)).length) await fs.rmdir(abs);
      } else if (abs !== MANIFEST && !produced.has(rel(abs))) {
        await fs.unlink(abs); removed++;
      }
    }
  }
  await walk(IMG_OUT);
  for (const k of Object.keys(manifest)) if (!produced.has(`gen/img/${k}.webp`)) delete manifest[k];
  return removed;
}

/* ---------------------------------------------------------------- conținut */

const usedIds = new Map(); // id unic pentru linkurile #detalii-… și secțiuni
function uniqueId(base, scope, where) {
  const key = `${scope}:${base}`;
  const n = usedIds.get(key) || 0;
  usedIds.set(key, n + 1);
  if (n === 0) return base;
  warn(`${where}: numele „${base}" se repetă – folosesc „${base}-${n + 1}"`);
  return `${base}-${n + 1}`;
}

async function readProduct(dirAbs, folder, catId, subId, outDir) {
  const { prefix, base } = splitPrefix(folder);
  const info = await readInfo(dirAbs);
  const d = info.data;
  const nume = str(d.nume) || str(d.titlu) || prettyName(base);
  const id = uniqueId(slugify(base) || slugify(nume), 'produs', rel(dirAbs));
  const { images } = await listDir(dirAbs);
  if (!images.length) warn(`${rel(dirAbs)}: produsul „${nume}" nu are nicio poză`);
  const product = {
    id,
    nume,
    subcategorie: subId,
    dimensiuni: str(d.dimensiuni),
    inaltime: str(d.inaltime),
    capacitate: str(d.capacitate),
    consum: str(d.consum),
    varsta: str(d.varsta),
    pret: isZeroPrice(d.pret) ? '' : str(d.pret), // 0 (valoarea implicită) = prețul nu apare
    descriere: info.body.descriere,
    puncte: info.body.puncte,
    poze: photoList(dirAbs, images, `${outDir}/${id}`),
  };
  for (const k of Object.keys(product)) if (product[k] === '') delete product[k]; // câmpurile goale nu ajung în JSON
  return { ...product, _sort: { ordine: parseOrder(d.ordine, path.join(dirAbs, INFO)), prefix, label: nume } };
}

// Un subfolder e subcategorie dacă are la rândul lui subfoldere (produse); altfel e produs
async function isSubcategory(dirAbs) {
  const { dirs, images } = await listDir(dirAbs);
  if (dirs.length) return true;
  if (images.length) return false;
  const { data } = await readInfo(dirAbs);
  return !data.nume && !!data.titlu;
}

async function readCategory(dirAbs, folder) {
  const { prefix, base } = splitPrefix(folder);
  const info = await readInfo(dirAbs);
  const d = info.data;
  const titlu = str(d.titlu) || str(d.nume) || prettyName(base);
  const id = uniqueId(slugify(base) || slugify(titlu), 'categorie', rel(dirAbs));
  if (!info.exists) warn(`${rel(dirAbs)}: lipsește ${INFO} – folosesc numele folderului („${titlu}")`);
  const { dirs, images } = await listDir(dirAbs);

  const subcats = [];
  const directProducts = [];
  for (const sub of dirs) {
    const subAbs = path.join(dirAbs, sub);
    if (await isSubcategory(subAbs)) {
      const sp = splitPrefix(sub);
      const sinfo = await readInfo(subAbs);
      const stitlu = str(sinfo.data.titlu) || str(sinfo.data.nume) || prettyName(sp.base);
      const sid = uniqueId(slugify(sp.base) || slugify(stitlu), `sub:${id}`, rel(subAbs));
      const { dirs: prodDirs } = await listDir(subAbs);
      const products = [];
      for (const p of prodDirs) products.push(await readProduct(path.join(subAbs, p), p, id, sid, `${id}/${sid}`));
      subcats.push({
        id: sid, titlu: stitlu, descriere: sinfo.body.descriere,
        produse: sortLevel(products, rel(subAbs)),
        _sort: { ordine: parseOrder(sinfo.data.ordine, path.join(subAbs, INFO)), prefix: sp.prefix, label: stitlu },
      });
    } else {
      directProducts.push(await readProduct(path.join(dirAbs, sub), sub, id, null, id));
    }
  }
  sortLevel(subcats, `${rel(dirAbs)} (subcategorii)`);
  sortLevel(directProducts, `${rel(dirAbs)} (produse)`);

  const produse = [...subcats.flatMap((s) => s.produse), ...directProducts].map(({ _sort, ...p }) => p);
  const category = {
    id,
    titlu,
    meniu: str(d.meniu) || titlu,
    meniu_scurt: str(d.meniu_scurt) || str(d.meniu) || titlu,
    formular: str(d.formular) || titlu,
    formular_alta: str(d.formular_alta) || 'Altă variantă',
    descriere: info.body.descriere,
    subcategorii: subcats.filter((s) => s.produse.length).map(({ id: sid, titlu: st, descriere }) => ({ id: sid, titlu: st, descriere })),
    produse,
    poze: photoList(dirAbs, images, `${id}/poze`).map((p) => ({ ...p })),
  };
  for (const s of subcats) if (!s.produse.length) warn(`${rel(dirAbs)}: subcategoria „${s.titlu}" nu are produse – nu apare pe site`);
  if (!produse.length && !category.poze.length) warn(`${rel(dirAbs)}: categoria „${titlu}" e goală (nici produse, nici poze)`);
  return { ...category, _sort: { ordine: parseOrder(d.ordine, path.join(dirAbs, INFO)), prefix, label: titlu } };
}

async function readGeneral() {
  const file = path.join(SRC, '_general.md');
  let text = '';
  try { text = await fs.readFile(file, 'utf8'); } catch { warn('continut/_general.md lipsește – textele generale rămân cele implicite'); return {}; }
  const { data } = parseFrontMatter(text.replace(/^﻿/, ''), file);
  const general = {};
  for (const [k, v] of Object.entries(data)) if (str(v)) general[k] = str(v);
  if (general.hero_poza) {
    // Pages CMS poate scrie „/continut/poza.jpg"; acceptăm și „poza.jpg" (relativ la continut/)
    general.hero_poza = general.hero_poza.replace(/^\/+/, '').replace(/^continut\//, '');
    const abs = path.join(SRC, general.hero_poza);
    try {
      await fs.access(abs);
      general.hero_poza = image(abs, `general/${slugify(path.parse(general.hero_poza).name) || 'poza-principala'}`).mare;
    } catch {
      warn(`continut/_general.md: poza principală „${general.hero_poza}" nu există în continut/`);
      delete general.hero_poza;
    }
  }
  return general;
}

/* ---------------------------------------------------------------- copiere site complet */

async function copySite(outDir) {
  const out = path.resolve(ROOT, outDir);
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const item of ['index.html', 'css', 'js', 'gen']) {
    await fs.cp(path.join(ROOT, item), path.join(out, item), {
      recursive: true,
      filter: (src) => path.basename(src) !== '.manifest.json',
    });
  }
  await fs.writeFile(path.join(out, '.nojekyll'), '');
  // Versiune la css/js (style.css?v=…), ca browserele să nu amestece fișiere vechi din cache cu cele noi
  const hash = crypto.createHash('sha1');
  for (const f of ['css/style.css', 'js/main.js']) hash.update(await fs.readFile(path.join(ROOT, f)));
  const v = hash.digest('hex').slice(0, 8);
  const indexPath = path.join(out, 'index.html');
  const html = (await fs.readFile(indexPath, 'utf8'))
    .replace('href="css/style.css"', `href="css/style.css?v=${v}"`)
    .replace('src="js/main.js"', `src="js/main.js?v=${v}"`);
  await fs.writeFile(indexPath, html);
  console.log(`📦 Site complet copiat în ${rel(out)}/`);
}

/* ---------------------------------------------------------------- main */

async function main() {
  const started = Date.now();
  try { await fs.access(SRC); } catch { console.error('Nu găsesc folderul continut/.'); process.exit(1); }
  try { manifest = JSON.parse(await fs.readFile(MANIFEST, 'utf8')); } catch { manifest = {}; }

  const general = await readGeneral();
  const { dirs } = await listDir(SRC);
  const categorii = [];
  for (const c of dirs) categorii.push(await readCategory(path.join(SRC, c), c));
  sortLevel(categorii, 'continut/ (categorii)');

  const data = {
    general,
    categorii: categorii.map(({ _sort, ...c }) => c),
  };

  const stats = await runQueue();
  const removed = await cleanStale();
  await fs.mkdir(IMG_OUT, { recursive: true });
  await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 1));
  await fs.writeFile(path.join(GEN, 'continut.json'), JSON.stringify(data, null, 2));

  const nProd = data.categorii.reduce((n, c) => n + c.produse.length, 0);
  console.log(`✔ ${data.categorii.length} categorii, ${nProd} produse, ${queue.length} poze `
    + `(${stats.done} optimizate acum, ${stats.skip} deja la zi${stats.error ? `, ${stats.error} cu erori` : ''}`
    + `${removed ? `, ${removed} fișiere vechi șterse` : ''}) – ${((Date.now() - started) / 1000).toFixed(1)} s`);
  if (warnings.length) console.warn(`⚠  ${warnings.length} avertisment(e) – site-ul a fost generat oricum.`);

  const siteArg = process.argv.indexOf('--site');
  if (siteArg !== -1) await copySite(process.argv[siteArg + 1] || '_site');
}

main().catch((e) => { console.error(e); process.exit(1); });
