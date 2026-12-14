/* =====================================================================
   Kastelul Vesel – scriptul site-ului
   ---------------------------------------------------------------------
   Conținutul (tematici, aranjamente, spațiu exterior, texte, contact) NU
   mai e scris în pagină: vine din fișierele JSON din folderul data/,
   pe care le editezi din Pages CMS (app.pagescms.org):
     data/general.json      – texte de sus, titluri secțiuni, telefon, WhatsApp, email, adresă, hartă
     data/tematici.json     – lista de tematici (cu tipul de mese, dimensiuni, poze…)
     data/aranjamente.json  – lista de aranjamente de mese
     data/exterior.json     – textul și pozele pentru spațiul exterior
   O tematică sau un tip de mese nou apare automat: card, filtru, formular.
   Atenție: fișierele se încarcă cu fetch(), deci pagina trebuie deschisă
   printr-un server (GitHub Pages, Live Server), nu direct din fișier.
   ===================================================================== */

// Marcăm că JavaScript rulează: animațiile .reveal pornesc doar atunci (fără JS, totul e vizibil).
document.documentElement.classList.add('js');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== Mici ajutoare =====
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Calea unei poze: Pages CMS scrie „/images/…"; o facem relativă, ca să meargă și pe GitHub Pages (site/locdejoaca/…)
const img = (p) => String(p || '').trim().replace(/^\/+/, '');
// „Crăciun Expres" -> „craciun-expres" (pentru filtre și linkuri directe #detalii-…)
const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// Număr de telefon românesc -> format internațional fără „+" (0785 755 828 -> 40785755828)
const intlPhone = (s) => {
  const d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('00')) return d.slice(2);
  if (d.startsWith('0')) return `40${d.slice(1)}`;
  return d;
};
// Prețul: o sumă simplă primește „lei" (10 -> 10 lei; 1500 -> 1.500 lei); un text („de la 999 lei / 3 ore") rămâne cum e scris
const formatPrice = (s) => {
  const v = String(s || '').trim();
  if (!/^\d+([.,]\d+)?$/.test(v)) return v;
  const [int, dec] = v.split(/[.,]/);
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${dec ? ',' + dec : ''} lei`;
};
const setText = (sel, text) => { const el = $(sel); if (el && text) el.textContent = text; };

// Logo: întinde „Loc de joacă" exact pe lățimea lui „KASTELUL VESEL"
function fitLogo() {
  const name = $('.logo-name');
  const sub = $('.logo-sub');
  if (!name || !sub) return;
  sub.style.setProperty('--ls', '0px');
  const fontPx = parseFloat(getComputedStyle(sub).fontSize);
  const gaps = sub.textContent.trim().length - 1;
  const extra = name.getBoundingClientRect().width - sub.getBoundingClientRect().width;
  sub.style.setProperty('--ls', `${Math.max(0, extra / gaps / fontPx)}em`);
}
fitLogo();
if (document.fonts) document.fonts.ready.then(fitLogo);

// Anul curent în footer
$('#an').textContent = new Date().getFullYear();

// ===== CONTACT – unde ajung cererile de rezervare =====
// Valorile de aici sunt doar o rezervă: cele reale vin din data/general.json.
const CONTACT = {
  whatsapp: '40785755828',
  email: 'kastelulvesel@gmail.com',
};

// ===== Formularul de rezervare =====
const form = $('#rezervare-form');
const status = $('#form-status');

// Textul cererii, din câmpurile completate (cele goale sunt sărite)
function buildRequest() {
  const v = (n) => (form.elements[n].value || '').trim();
  const dataRo = v('data') ? v('data').split('-').reverse().join('.') : ''; // 2026-12-24 -> 24.12.2026
  const rows = [
    ['Nume', v('nume')], ['Telefon', v('telefon')], ['Email', v('email')],
    ['Data dorită', dataRo], ['Număr copii', v('copii')],
    ['Tematică', v('tematica')], ['Aranjament mese', v('aranjament')], ['Mesaj', v('mesaj')],
  ].filter(([, x]) => x);
  return { rows, name: v('nume') };
}

function setStatus(text, kind) {
  status.textContent = text;
  status.className = `form-status ${kind || ''}`;
}

function sendWhatsApp() {
  const { rows } = buildRequest();
  const text = ['Bună ziua! Aș dori o rezervare la Kastelul Vesel.', '', ...rows.map(([k, x]) => `*${k}:* ${x}`)].join('\n');
  const url = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener');
  setStatus('Se deschide WhatsApp cu mesajul completat – apasă „Trimite” în WhatsApp ca să ne ajungă cererea.', 'ok');
}

async function sendEmail(btn) {
  const { rows, name } = buildRequest();
  const data = Object.fromEntries(rows);
  // Rândul Mesaj apare mereu în email, ca să se vadă clar dacă clientul a scris ceva
  if (!data.Mesaj) data.Mesaj = '(necompletat)';
  // Câmpuri speciale FormSubmit: subiect, tabel frumos, fără captcha, răspuns direct către client
  data._subject = `Rezervare nouă – ${name}`;
  data._template = 'table';
  data._captcha = 'false';
  if (form.elements.email.value) data._replyto = form.elements.email.value;

  btn.disabled = true;
  btn.classList.add('loading');
  setStatus('Se trimite cererea…');
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${CONTACT.email}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || String(out.success) !== 'true') throw new Error(out.message || res.status);
    setStatus('Mulțumim! Cererea a fost trimisă pe email. Te contactăm în cel mai scurt timp.', 'ok');
    form.reset();
    updateIdeaHint();
  } catch (err) {
    // Rezervă: deschide aplicația de email a clientului cu mesajul completat
    const body = ['Bună ziua! Aș dori o rezervare la Kastelul Vesel.', '', ...rows.map(([k, x]) => `${k}: ${x}`)].join('\n');
    location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(data._subject)}&body=${encodeURIComponent(body)}`;
    setStatus('Nu am putut trimite automat, așa că am deschis aplicația ta de email cu mesajul completat. Poți folosi și WhatsApp.', 'warn');
  } finally {
    btn.disabled = false;
    btn.classList.remove('loading');
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!form.reportValidity()) return; // Nume și Telefon sunt obligatorii
  const btn = e.submitter || form.querySelector('[data-send="whatsapp"]');
  if (btn.dataset.send === 'email') sendEmail(btn);
  else sendWhatsApp();
});

// „Altă tematică / Alt aranjament": arată un mesaj care invită la descrierea ideii
const ideaHint = $('#idea-hint');
const mesaj = form.elements.mesaj;
function updateIdeaHint() {
  const custom = ['tematica', 'aranjament'].some((n) => form.elements[n].value.includes('idee proprie'));
  ideaHint.hidden = !custom;
  mesaj.placeholder = custom ? 'Ex.: o petrecere cu dinozauri, în verde și portocaliu, pentru 15 copii…' : '';
}
form.elements.tematica.addEventListener('change', updateIdeaHint);
form.elements.aranjament.addEventListener('change', updateIdeaHint);

// ===== Fluturi care zboară peste poza de sus =====
// Fiecare fluture: culori (c1 = interior, c2 = margine), traseu, durată,
// mărime (în % din lățimea pozei, ca să arate la fel pe orice ecran), viteza aripilor.
const butterflies = [
  { c1: '#ffc93c', c2: '#ff7a00', path: 'fly-1', dur: 22, size: 6.2, flap: 0.2 },
  { c1: '#ffe14d', c2: '#ffa600', path: 'fly-2', dur: 18, size: 5, flap: 0.18, delay: -6 },
  { c1: '#7fdcff', c2: '#1e6bff', path: 'fly-3', dur: 24, size: 5.6, flap: 0.22, delay: -10 },
  { c1: '#ff8be6', c2: '#b44cff', path: 'fly-5', dur: 26, size: 7.5, flap: 0.26, delay: -4, glow: true },
  { c1: '#ffb347', c2: '#e85d04', path: 'fly-4', dur: 20, size: 4.6, flap: 0.17, delay: -14 },
  { c1: '#9be7ff', c2: '#3a86ff', path: 'fly-6', dur: 16, size: 4, flap: 0.16, delay: -3 },
];

function butterflySVG(b, i) {
  const g = `bfg${i}`;
  return `
  <svg viewBox="0 0 100 80" aria-hidden="true">
    <defs>
      <radialGradient id="${g}" cx="50%" cy="50%" r="60%">
        <stop offset="0%" stop-color="#fff" stop-opacity=".9"/>
        <stop offset="35%" stop-color="${b.c1}"/>
        <stop offset="100%" stop-color="${b.c2}"/>
      </radialGradient>
    </defs>
    <g class="wing wing-l">
      <path d="M50,38 C40,8 8,-2 5,18 C2,34 24,42 50,40 Z" fill="url(#${g})" stroke="#2d1b00" stroke-width="2"/>
      <path d="M50,42 C30,44 12,58 21,70 C30,80 46,62 50,46 Z" fill="url(#${g})" stroke="#2d1b00" stroke-width="2"/>
      <circle cx="20" cy="18" r="4" fill="#fff" opacity=".8"/>
    </g>
    <g class="wing wing-r">
      <path d="M50,38 C60,8 92,-2 95,18 C98,34 76,42 50,40 Z" fill="url(#${g})" stroke="#2d1b00" stroke-width="2"/>
      <path d="M50,42 C70,44 88,58 79,70 C70,80 54,62 50,46 Z" fill="url(#${g})" stroke="#2d1b00" stroke-width="2"/>
      <circle cx="80" cy="18" r="4" fill="#fff" opacity=".8"/>
    </g>
    <ellipse cx="50" cy="42" rx="3.2" ry="15" fill="#2d1b00"/>
    <path d="M49,28 C46,18 42,14 38,12 M51,28 C54,18 58,14 62,12" stroke="#2d1b00" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  </svg>`;
}

const bannerInner = $('.hero-banner-inner');
if (bannerInner && !reduceMotion) {
  butterflies.forEach((b, i) => {
    const el = document.createElement('span');
    el.className = 'butterfly' + (b.glow ? ' glow' : '');
    el.style.cssText = `--path:${b.path};--dur:${b.dur}s;--size:${b.size}%;--flap:${b.flap}s;--delay:${b.delay || 0}s`;
    el.innerHTML = `<span class="bf-bob" style="animation-delay:${-i * 0.4}s">${butterflySVG(b, i)}</span>`;
    bannerInner.appendChild(el);
  });
}

// ===== Apariție la derulare (reveal) =====
// Elementele din același .stagger apar pe rând, cu o mică întârziere între ele.
const revealObserver = ('IntersectionObserver' in window && !reduceMotion)
  ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('visible');
      // După animație, cardurile revin la tranziția rapidă de hover
      el.addEventListener('transitionend', () => el.classList.add('done'), { once: true });
      revealObserver.unobserve(el);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' })
  : null;

// Pornește animația de apariție pentru elementele dintr-o zonă (și pentru cele generate mai târziu)
function observeReveal(root = document) {
  root.querySelectorAll('.stagger').forEach((group) => {
    group.querySelectorAll('.reveal').forEach((el, i) => el.style.setProperty('--delay', `${i * 0.12}s`));
  });
  root.querySelectorAll('.reveal:not(.visible)').forEach((el) => {
    if (revealObserver) revealObserver.observe(el);
    else el.classList.add('visible', 'done');
  });
}
observeReveal();

// ===== Galerie foto (lightbox) =====
const lb = $('#lightbox');
const lbImg = lb.querySelector('.lb-img');
const lbTitle = lb.querySelector('.lb-title');
const lbCounter = lb.querySelector('.lb-counter');
let gal = null; // { photos: [url…], title, index }
let lastFocus = null;

function showPhoto(i, animate = true) {
  const count = gal.photos.length;
  gal.index = (i + count) % count;
  const url = gal.photos[gal.index];
  const swap = () => {
    lbImg.src = url;
    lbImg.alt = `${gal.title} – poza ${gal.index + 1}`;
    lbCounter.textContent = count > 1 ? `${gal.index + 1} / ${count}` : '';
  };
  if (animate && !reduceMotion) {
    lbImg.classList.add('changing');
    setTimeout(() => {
      lbImg.onload = () => lbImg.classList.remove('changing');
      swap();
      if (lbImg.complete) lbImg.classList.remove('changing'); // poza era deja în memorie
    }, 180);
  } else {
    swap();
  }
  // Încarcă din timp poza următoare
  if (count > 1) new Image().src = gal.photos[(gal.index + 1) % count];
}

function openGallery(g, focusBack) {
  if (!g.photos.length) return;
  gal = { photos: g.photos, title: g.title, index: 0 };
  lastFocus = focusBack || null;
  lbTitle.textContent = gal.title;
  lb.classList.toggle('single', gal.photos.length < 2);
  lb.hidden = false;
  document.body.classList.add('no-scroll');
  showPhoto(g.start || 0, false);
  requestAnimationFrame(() => lb.classList.add('open'));
  lb.querySelector('.lb-close').focus();
}

function closeGallery() {
  lb.classList.remove('open');
  // Dacă galeria a fost deschisă din fereastra Detalii, pagina rămâne blocată
  if (dt.hidden) document.body.classList.remove('no-scroll');
  setTimeout(() => { lb.hidden = true; lbImg.removeAttribute('src'); }, 300);
  if (lastFocus) lastFocus.focus();
}

lb.querySelector('.lb-close').addEventListener('click', closeGallery);
lb.querySelector('.lb-prev').addEventListener('click', () => showPhoto(gal.index - 1));
lb.querySelector('.lb-next').addEventListener('click', () => showPhoto(gal.index + 1));
// Clic pe fundalul întunecat închide galeria
lb.addEventListener('click', (e) => { if (e.target === lb) closeGallery(); });
// Tastatură: ← → Esc (întâi galeria, dacă e deschisă; altfel fereastra Detalii)
document.addEventListener('keydown', (e) => {
  if (!lb.hidden) {
    if (e.key === 'Escape') closeGallery();
    if (e.key === 'ArrowLeft') showPhoto(gal.index - 1);
    if (e.key === 'ArrowRight') showPhoto(gal.index + 1);
  } else if (!dt.hidden) {
    if (e.key === 'Escape') closeDetails();
    if (e.key === 'ArrowLeft') dtShow(dtState.index - 1);
    if (e.key === 'ArrowRight') dtShow(dtState.index + 1);
  }
});
// Telefon: glisare stânga/dreapta
let touchX = null;
lb.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 50) showPhoto(gal.index + (dx < 0 ? 1 : -1));
  touchX = null;
});

// ===== Fereastra „Detalii" a unui produs =====
const dt = $('#details');
const dtImg = dt.querySelector('.dt-img');
const dtThumbs = dt.querySelector('.dt-thumbs');
const productOf = new WeakMap(); // card -> produsul (tematică / aranjament) din JSON
let dtState = null; // { p, card, index, focusBack }

function dtShow(i) {
  const { p } = dtState;
  const count = p.photos.length;
  dtState.index = (i + count) % count;
  dtImg.classList.add('changing');
  const url = p.photos[dtState.index];
  setTimeout(() => {
    dtImg.onload = () => dtImg.classList.remove('changing');
    dtImg.src = url;
    dtImg.alt = `${p.title} – poza ${dtState.index + 1}`;
    if (dtImg.complete) dtImg.classList.remove('changing');
  }, reduceMotion ? 0 : 150);
  dtThumbs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('active', k === dtState.index));
  const active = dtThumbs.children[dtState.index];
  if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

function openDetails(card, focusBack) {
  const p = productOf.get(card);
  if (!p) return;
  dtState = { p, card, index: 0, focusBack };

  // Categoria: „Tematică · mese albe rotunde" sau „Aranjament mese"
  dt.querySelector('.dt-cat').textContent = p.kind === 'tematica'
    ? `Tematică${p.tip ? ' · ' + p.tip.toLowerCase() : ''}` : 'Aranjament mese';
  dt.querySelector('.dt-title').textContent = p.title;

  // Specificații – doar câmpurile completate
  const specsEl = dt.querySelector('.dt-specs');
  specsEl.innerHTML = p.specs.map(([k, v]) => `<li><span>${k}</span><strong>${esc(v)}</strong></li>`).join('');
  specsEl.hidden = !p.specs.length;
  const priceEl = dt.querySelector('.dt-price');
  priceEl.innerHTML = p.pret ? `<span class="dt-price-label">Preț</span>${esc(formatPrice(p.pret))}` : '';
  priceEl.hidden = !p.pret;
  const descEl = dt.querySelector('.dt-desc');
  descEl.textContent = p.descriere;
  descEl.hidden = !p.descriere;
  const pts = dt.querySelector('.dt-points');
  pts.innerHTML = p.puncte.map((x) => `<li>${esc(x)}</li>`).join('');
  pts.hidden = !p.puncte.length;

  // Miniaturi
  dtThumbs.innerHTML = '';
  p.photos.forEach((url, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Poza ${k + 1}`);
    b.innerHTML = `<img src="${esc(url)}" alt="" loading="lazy">`;
    b.addEventListener('click', () => dtShow(k));
    dtThumbs.appendChild(b);
  });
  dt.classList.toggle('single', p.photos.length < 2);

  dt.hidden = false;
  document.body.classList.add('no-scroll');
  dt.querySelector('.dt-panel').scrollTop = 0;
  dtShow(0);
  requestAnimationFrame(() => dt.classList.add('open'));
  dt.querySelector('.dt-close').focus();
  // Link direct către produs, ex. loc.ro/#detalii-candy-house
  history.replaceState(null, '', `#detalii-${p.slug}`);
}

function closeDetails() {
  dt.classList.remove('open');
  document.body.classList.remove('no-scroll');
  setTimeout(() => { dt.hidden = true; dtImg.removeAttribute('src'); }, 300);
  history.replaceState(null, '', location.pathname + location.search);
  if (!dtState) return;
  // Intenționat: ultimul produs deschis rămâne încadrat (tot cardul), ca să vezi unde ai rămas.
  document.querySelectorAll('.card.last-viewed').forEach((c) => c.classList.remove('last-viewed'));
  dtState.card.classList.add('last-viewed');
  // Focusul revine pe card (pentru tastatură), fără să sară pagina
  if (dtState.focusBack) dtState.focusBack.focus({ preventScroll: true });
}

dt.querySelector('.dt-close').addEventListener('click', closeDetails);
dt.querySelector('.dt-prev').addEventListener('click', () => dtShow(dtState.index - 1));
dt.querySelector('.dt-next').addEventListener('click', () => dtShow(dtState.index + 1));
dt.addEventListener('click', (e) => { if (e.target === dt) closeDetails(); });
// Poza mare: deschide galeria pe tot ecranul, de la poza curentă
const openZoom = () => openGallery({ photos: dtState.p.photos, title: dtState.p.title, start: dtState.index }, dt.querySelector('.dt-zoom'));
dt.querySelector('.dt-zoom').addEventListener('click', openZoom);
dtImg.addEventListener('click', openZoom);
// Glisare pe poză (telefon)
let dtTouchX = null;
dt.querySelector('.dt-main').addEventListener('touchstart', (e) => { dtTouchX = e.touches[0].clientX; }, { passive: true });
dt.querySelector('.dt-main').addEventListener('touchend', (e) => {
  if (dtTouchX === null) return;
  const dx = e.changedTouches[0].clientX - dtTouchX;
  if (Math.abs(dx) > 50) dtShow(dtState.index + (dx < 0 ? 1 : -1));
  dtTouchX = null;
});

// „Rezervă acum": închide fereastra, alege produsul în formular și duce la formular
dt.querySelector('.dt-book').addEventListener('click', (e) => {
  e.preventDefault();
  const { p } = dtState;
  const field = form.elements[p.kind === 'tematica' ? 'tematica' : 'aranjament'];
  if ([...field.options].some((o) => o.value === p.title)) field.value = p.title;
  updateIdeaHint();
  closeDetails();
  setTimeout(() => {
    $('#contact').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    field.classList.add('flash');
    setTimeout(() => field.classList.remove('flash'), 1600);
  }, 320);
});

/* =====================================================================
   CONȚINUTUL DIN data/*.json
   ===================================================================== */

async function loadJSON(name) {
  const res = await fetch(`data/${name}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`data/${name}.json: ${res.status}`);
  return res.json();
}

// Transformă o intrare din JSON într-un „produs" cu tot ce trebuie pentru card și fereastra Detalii
function toProduct(item, kind) {
  const photos = (item.poze || []).map(img).filter(Boolean);
  const cover = img(item.coperta) || photos[0] || '';
  if (!photos.length && cover) photos.push(cover);
  const specs = kind === 'tematica'
    ? [['Dimensiuni', item.dimensiuni], ['Înălțime', item.inaltime], ['Capacitate', item.capacitate],
      ['Consum', item.consum], ['Vârstă recomandată', item.varsta]]
    : [['Capacitate', item.capacitate], ['Vârstă recomandată', item.varsta]];
  return {
    kind,
    title: String(item.nume || '').trim(),
    slug: slugify(item.nume),
    tip: String(item.tip_mese || '').trim(),
    dimensiuni: String(item.dimensiuni || '').trim(),
    inaltime: String(item.inaltime || '').trim(),
    specs: specs.filter(([, v]) => v && String(v).trim()).map(([k, v]) => [k, String(v).trim()]),
    pret: String(item.pret || '').trim(),
    descriere: String(item.descriere || '').trim(),
    puncte: (item.puncte || []).map((x) => String(x || '').trim()).filter(Boolean),
    cover,
    photos,
  };
}

// Textul mic de pe card: „7 × 6 m, înălțime 4 m · mese albe rotunde"
function cardMeta(p) {
  if (p.kind !== 'tematica') return '';
  let size = p.dimensiuni;
  if (p.inaltime) size = size ? `${size}, înălțime ${p.inaltime}` : `înălțime ${p.inaltime}`;
  return [size, p.tip.toLowerCase()].filter(Boolean).join(' · ');
}

function cardHTML(p) {
  const n = p.photos.length;
  const meta = cardMeta(p);
  const isTheme = p.kind === 'tematica';
  return `
  <article class="card reveal" data-anim="${isTheme ? 'zoom' : 'fade-up'}"${isTheme ? ` data-group="${esc(slugify(p.tip))}"` : ''}>
    <a class="card-link" href="${esc(p.photos[0] || p.cover)}">
      <div class="card-img"><img src="${esc(p.cover)}" alt="${isTheme ? 'Tematica' : 'Aranjament'} ${esc(p.title)}" loading="lazy">${n ? `<span class="badge">${n} ${n === 1 ? 'poză' : 'poze'}</span>` : ''}</div>
      <h3>${esc(p.title)}</h3>${meta ? `
      <p class="card-meta">${esc(meta)}</p>` : ''}
    </a>
    <button type="button" class="btn-details">Detalii <span aria-hidden="true">→</span></button>
  </article>`;
}

// Desenează cardurile într-o grilă și leagă clicurile de fereastra Detalii
function renderCards(grid, products) {
  grid.innerHTML = products.map(cardHTML).join('');
  [...grid.children].forEach((card, i) => {
    productOf.set(card, products[i]);
    const link = card.querySelector('.card-link');
    link.addEventListener('click', (e) => { e.preventDefault(); openDetails(card, link); });
    card.querySelector('.btn-details').addEventListener('click', (e) => openDetails(card, e.currentTarget));
  });
}

// Filtrele de deasupra tematicilor: câte unul pentru fiecare tip de mese folosit (în ordinea din listă)
function renderFilters(themes) {
  const box = $('.filters');
  box.querySelectorAll('.filter:not([data-filter="all"])').forEach((b) => b.remove());
  const types = [...new Set(themes.map((p) => p.tip).filter(Boolean))];
  types.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'filter';
    b.dataset.filter = slugify(t);
    b.textContent = t;
    box.appendChild(b);
  });
  box.hidden = types.length < 2; // un singur tip de mese – nu are rost să filtrăm

  const cards = $('#tematici-grid').querySelectorAll('.card');
  box.querySelectorAll('.filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      box.querySelectorAll('.filter').forEach((x) => x.classList.toggle('active', x === btn));
      const f = btn.dataset.filter;
      cards.forEach((card) => {
        const show = f === 'all' || card.dataset.group === f;
        if (show) {
          card.classList.remove('is-hidden');
          card.offsetWidth; // forțează redesenarea, ca animația de apariție să pornească
          card.classList.remove('is-hiding');
          card.classList.add('visible', 'done');
        } else if (!card.classList.contains('is-hidden')) {
          card.classList.add('is-hiding');
          setTimeout(() => { if (card.classList.contains('is-hiding')) card.classList.add('is-hidden'); }, 250);
        }
      });
    });
  });
}

// Opțiunile din formular: produsele, înaintea opțiunii „Altă … (idee proprie)"
function fillSelect(select, products) {
  select.querySelectorAll('option[data-auto]').forEach((o) => o.remove());
  const custom = select.querySelector('option[value*="idee proprie"]');
  products.forEach((p) => {
    const o = new Option(p.title, p.title);
    o.dataset.auto = '';
    select.insertBefore(o, custom);
  });
}

function renderExterior(ext) {
  setText('#exterior-titlu', ext.titlu);
  setText('#exterior-text', ext.text);
  const items = (ext.poze || []).map((x) => ({
    full: img(x.poza), thumb: img(x.miniatura) || img(x.poza), alt: String(x.descriere || '').trim(),
  })).filter((x) => x.full);
  const photos = items.map((x) => x.full);
  const title = ext.titlu || 'Spațiu exterior';
  const grid = $('#exterior-grid');
  grid.innerHTML = items.map((x) => `
    <a class="photo card-img reveal" data-anim="flip" href="${esc(x.full)}"><img src="${esc(x.thumb)}" alt="${esc(x.alt || title)}" loading="lazy"></a>`).join('');
  [...grid.children].forEach((a, i) => {
    a.addEventListener('click', (e) => { e.preventDefault(); openGallery({ photos, title, start: i }, a); });
  });
}

function renderGeneral(g) {
  // Sus: poza, titlul (cuvânt cu cuvânt, pentru animație), textul și butonul
  if (g.hero_poza) $('#hero-img').src = img(g.hero_poza);
  const words = String(g.hero_titlu || '').trim().split(/\s+/).filter(Boolean);
  const accent = String(g.hero_titlu_evidentiat || '').trim();
  const title = $('#hero-title');
  const wanted = [...words, accent].filter(Boolean).join(' ');
  if (wanted && title.textContent.trim().replace(/\s+/g, ' ') !== wanted) {
    title.innerHTML = words.map((w, i) => `<span class="word" style="--i:${i}">${esc(w)}</span>`).join(' ')
      + (accent ? ` <span class="word accent" style="--i:${words.length}">${esc(accent)}</span>` : '');
  }
  setText('#hero-sub', g.hero_subtitlu);
  setText('#hero-cta', g.hero_buton);
  setText('#tematici-titlu', g.tematici_titlu);
  setText('#tematici-text', g.tematici_text);
  setText('#mese-titlu', g.aranjamente_titlu);
  setText('#mese-text', g.aranjamente_text);

  // Contact
  if (g.whatsapp) CONTACT.whatsapp = intlPhone(g.whatsapp);
  if (g.email) CONTACT.email = String(g.email).trim();
  const rows = [];
  rows.push(`<li>📍 Adresă: ${g.adresa ? esc(g.adresa) : '<em>de completat</em>'}</li>`);
  if (g.telefon) rows.push(`<li>📞 Telefon: <a href="tel:+${intlPhone(g.telefon)}">${esc(g.telefon)}</a></li>`);
  if (g.whatsapp) rows.push(`<li>💬 WhatsApp: <a href="https://wa.me/${intlPhone(g.whatsapp)}" target="_blank" rel="noopener">scrie-ne pe WhatsApp</a></li>`);
  if (g.email) rows.push(`<li>✉️ Email: <a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a></li>`);
  $('#contact-list').innerHTML = rows.join('');

  // Harta: un link de „Embed" de la Google Maps apare ca hartă; orice alt link, ca buton
  const map = $('#map');
  const url = String(g.google_maps || '').trim();
  if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/.test(url)) {
    map.classList.remove('placeholder');
    map.innerHTML = `<iframe src="${esc(url)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Locația pe Google Maps"></iframe>`;
  } else if (/^https?:\/\//.test(url)) {
    map.outerHTML = `<a class="btn map-link" id="map" href="${esc(url)}" target="_blank" rel="noopener">📍 Vezi locația pe Google Maps</a>`;
  }
}

function showLoadError(err) {
  console.error('Nu s-a putut încărca conținutul:', err);
  const msg = '<p class="load-error">Conținutul nu s-a putut încărca. Reîncarcă pagina; dacă problema rămâne, verifică fișierele din folderul data/.</p>';
  ['#tematici-grid', '#mese-grid', '#exterior-grid'].forEach((s) => { if (!$(s).children.length) $(s).innerHTML = msg; });
}

async function loadContent() {
  const [general, tematici, aranjamente, exterior] = await Promise.all(
    ['general', 'tematici', 'aranjamente', 'exterior'].map((n) => loadJSON(n).catch((err) => { showLoadError(err); return null; })),
  );
  if (general) renderGeneral(general);
  if (tematici) {
    const themes = tematici.map((t) => toProduct(t, 'tematica')).filter((p) => p.title);
    renderCards($('#tematici-grid'), themes);
    renderFilters(themes);
    fillSelect(form.elements.tematica, themes);
  }
  if (aranjamente) {
    const sets = aranjamente.map((t) => toProduct(t, 'aranjament')).filter((p) => p.title);
    renderCards($('#mese-grid'), sets);
    fillSelect(form.elements.aranjament, sets);
  }
  if (exterior) renderExterior(exterior);
  observeReveal();
  fitLogo();

  // Deschide direct un produs dacă adresa are #detalii-<nume>
  const deepLink = location.hash.match(/^#detalii-(.+)$/);
  if (deepLink) {
    const cards = [...document.querySelectorAll('#tematici-grid .card, #mese-grid .card')];
    const key = decodeURIComponent(deepLink[1]);
    // potrivire exactă; altfel un link mai vechi, scurt (ex. #detalii-gala pentru „Gala – Eveniment festiv")
    const card = cards.find((c) => productOf.get(c)?.slug === key)
      || cards.find((c) => productOf.get(c)?.slug.startsWith(`${key}-`));
    if (card) openDetails(card, card.querySelector('.card-link'));
  } else if (location.hash.length > 1) {
    // Un link de tip #contact: secțiunile s-au mărit după încărcare, așa că sărim din nou acolo
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
  onScroll();
}

/* =====================================================================
   MENIU ȘI DERULARE
   ===================================================================== */

// ===== Rândul de categorii din meniu (telefon): derulare stânga-dreapta =====
const navRow = $('.nav-links');
function updateNavFade() {
  const max = navRow.scrollWidth - navRow.clientWidth;
  navRow.classList.toggle('can-left', navRow.scrollLeft > 2);
  navRow.classList.toggle('can-right', navRow.scrollLeft < max - 2);
}
navRow.addEventListener('scroll', updateNavFade, { passive: true });
window.addEventListener('resize', updateNavFade);
updateNavFade();
// La deschiderea paginii: un mic „ghiont" stânga-dreapta, ca să se vadă că rândul se derulează
if (navRow.classList.contains('can-right') && !reduceMotion) {
  setTimeout(() => {
    if (navRow.scrollLeft > 2) return; // utilizatorul a derulat deja
    navRow.scrollTo({ left: 60, behavior: 'smooth' });
    setTimeout(() => navRow.scrollTo({ left: 0, behavior: 'smooth' }), 650);
  }, 1200);
}
// Aduce în vizor butonul secțiunii curente (doar în rând, fără să miște pagina)
function revealNavLink(a) {
  if (navRow.scrollWidth <= navRow.clientWidth) return;
  const left = a.offsetLeft - navRow.offsetLeft;
  if (left < navRow.scrollLeft || left + a.offsetWidth > navRow.scrollLeft + navRow.clientWidth) {
    navRow.scrollTo({ left: left - 24, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}

// ===== Efecte legate de poziția derulării =====
const header = $('.site-header');
const progress = $('.scroll-progress');
const backToTop = $('.back-to-top');
const hero = $('.hero');
const parallaxEls = document.querySelectorAll('[data-speed]');
const navLinks = document.querySelectorAll('.nav a[href^="#"]:not(.btn)');
const sections = [...navLinks].map((a) => document.querySelector(a.getAttribute('href')));

let ticking = false;

function onScroll() {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;

  // Bara de progres
  progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

  // Header mai compact după primii pixeli
  header.classList.toggle('scrolled', y > 30);

  // Butonul „înapoi sus"
  backToTop.classList.toggle('show', y > window.innerHeight * 0.8);

  // Parallax pe formele din hero (doar cât hero-ul e pe ecran)
  if (!reduceMotion && y < hero.offsetHeight) {
    parallaxEls.forEach((el) => {
      el.style.transform = `translate3d(0, ${y * parseFloat(el.dataset.speed)}px, 0)`;
    });
  }

  // Linkul din meniu al secțiunii curente
  const mid = y + window.innerHeight / 3;
  sections.forEach((sec, i) => {
    if (!sec) return;
    const inside = mid >= sec.offsetTop && mid < sec.offsetTop + sec.offsetHeight;
    const wasActive = navLinks[i].classList.contains('active');
    navLinks[i].classList.toggle('active', inside);
    if (inside && !wasActive) revealNavLink(navLinks[i]);
  });

  ticking = false;
}

window.addEventListener('scroll', () => {
  if (!ticking) {
    requestAnimationFrame(onScroll);
    ticking = true;
  }
}, { passive: true });

onScroll();
loadContent();
