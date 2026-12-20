/* =====================================================================
   Kastelul Vesel – scriptul site-ului
   ---------------------------------------------------------------------
   Conținutul NU e scris în pagină. El stă în folderul continut/ (foldere +
   fișiere _info.md + poze), din care scripts/genereaza.mjs produce
   gen/continut.json și pozele optimizate din gen/img/.
   O categorie, subcategorie sau un produs nou apare automat peste tot:
   meniu, secțiune, filtre, carduri, galerie, formular.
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
// Prețul: o sumă simplă primește „lei" (10 -> 10 lei; 1500 -> 1.500 lei); un text rămâne cum e scris,
// iar dacă se termină cu o sumă și nu pomenește moneda primește și el „lei" („De la 300 la 500" -> „De la 300 la 500 lei")
const formatPrice = (s) => {
  const v = String(s || '').trim();
  if (/^\d+([.,]\d+)?$/.test(v)) {
    const [int, dec] = v.split(/[.,]/);
    return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${dec ? ',' + dec : ''} lei`;
  }
  if (/\d$/.test(v) && !/(lei|ron|€|eur)/i.test(v)) return `${v} lei`;
  return v;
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
// Valorile de aici sunt doar o rezervă: cele reale vin din continut/_general.md.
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
    // câte un rând pentru fiecare listă generată din continut/ (Tematică, Aranjament mese…)
    ...productSelects().map((s) => [s.dataset.label, s.value.trim()]),
    ['Mesaj', v('mesaj')],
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
const productSelects = () => [...form.querySelectorAll('#form-selects select')];
function updateIdeaHint() {
  const custom = productSelects().some((s) => s.value.includes('idee proprie'));
  ideaHint.hidden = !custom;
  mesaj.placeholder = custom ? 'Ex.: o petrecere cu dinozauri, în verde și portocaliu, pentru 15 copii…' : '';
}
form.addEventListener('change', (e) => { if (e.target.matches('#form-selects select')) updateIdeaHint(); });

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
  dt.querySelector('.dt-cat').textContent = `${p.catLabel}${p.subTitle ? ' · ' + p.subTitle.toLowerCase() : ''}`;
  dt.querySelector('.dt-title').textContent = p.title;

  // Specificații – doar câmpurile completate
  const specsEl = dt.querySelector('.dt-specs');
  specsEl.innerHTML = p.specs.map(([k, v]) => `<li><span>${k}</span><strong>${esc(v)}</strong></li>`).join('');
  specsEl.hidden = !p.specs.length;
  const priceEl = dt.querySelector('.dt-price');
  priceEl.innerHTML = p.pret ? `<span class="dt-price-label">Preț</span>${esc(formatPrice(p.pret))}` : '';
  priceEl.hidden = !p.pret;
  const descEl = dt.querySelector('.dt-desc');
  descEl.innerHTML = p.descriere.map((x) => `<p>${esc(x)}</p>`).join('');
  descEl.hidden = !p.descriere.length;
  const pts = dt.querySelector('.dt-points');
  pts.innerHTML = p.puncte.map((x) => `<li>${esc(x)}</li>`).join('');
  pts.hidden = !p.puncte.length;

  // Miniaturi
  dtThumbs.innerHTML = '';
  p.thumbs.forEach((url, k) => {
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
  const field = form.querySelector(`#form-selects select[data-cat="${CSS.escape(p.catId)}"]`);
  if (!field) { closeDetails(); return; }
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
   CONȚINUTUL DIN gen/continut.json
   ---------------------------------------------------------------------
   Fișierul e generat de scripts/genereaza.mjs din folderul continut/.
   Fiecare categorie devine o secțiune, cu link în meniu, filtre (dacă are
   subcategorii), carduri de produse, poze și o listă în formular.
   ===================================================================== */

// Valurile dintre secțiuni (se folosesc pe rând)
const WAVES = [
  'M0,60 C300,0 600,100 900,50 C1140,10 1300,60 1440,40 L1440,0 L0,0 Z',
  'M0,30 C360,90 720,10 1080,60 C1260,85 1360,50 1440,40 L1440,0 L0,0 Z',
  'M0,50 C240,0 480,90 720,50 C960,10 1200,80 1440,30 L1440,0 L0,0 Z',
];
const HEAD_ANIMS = ['fade-up', 'fade-right', 'fade-left'];
const waveTop = (i, light) => `
      <svg class="wave wave-top${light ? ' wave-light' : ''}" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="${WAVES[(i - 1) % WAVES.length]}"></path>
      </svg>`;

// Transformă un produs din JSON în ce folosesc cardul și fereastra Detalii
function toProduct(item, cat) {
  const sub = (cat.subcategorii || []).find((s) => s.id === item.subcategorie);
  const poze = (item.poze || []).filter((x) => x && x.mare);
  const specs = [['Dimensiuni', item.dimensiuni], ['Înălțime', item.inaltime], ['Capacitate', item.capacitate],
    ['Consum', item.consum], ['Vârstă recomandată', item.varsta]];
  return {
    catId: cat.id,
    catLabel: cat.formular || cat.titlu,
    title: item.nume,
    slug: item.id,
    sub: sub ? sub.id : '',
    subTitle: sub ? sub.titlu : '',
    dimensiuni: item.dimensiuni || '',
    inaltime: item.inaltime || '',
    specs: specs.filter(([, v]) => v),
    pret: item.pret || '',
    descriere: item.descriere || [],
    puncte: item.puncte || [],
    photos: poze.map((x) => x.mare),
    thumbs: poze.map((x) => x.mic),
    cover: poze[0] ? poze[0].mic : '',
  };
}

// Textul mic de pe card: „7 × 6 m, înălțime 4 m · mese albe rotunde"
function cardMeta(p) {
  let size = p.dimensiuni;
  if (p.inaltime) size = size ? `${size}, înălțime ${p.inaltime}` : `înălțime ${p.inaltime}`;
  return [size, p.subTitle.toLowerCase()].filter(Boolean).join(' · ');
}

function cardHTML(p, anim) {
  const n = p.photos.length;
  const meta = cardMeta(p);
  return `
          <article class="card reveal" data-anim="${anim}"${p.sub ? ` data-group="${esc(p.sub)}"` : ''}>
            <a class="card-link" href="${esc(p.photos[0] || '#')}">
              <div class="card-img">${p.cover ? `<img src="${esc(p.cover)}" alt="${esc(p.catLabel)} ${esc(p.title)}" loading="lazy">` : ''}${n ? `<span class="badge">${n} ${n === 1 ? 'poză' : 'poze'}</span>` : ''}</div>
              <h3>${esc(p.title)}</h3>${meta ? `
              <p class="card-meta">${esc(meta)}</p>` : ''}
            </a>
            <button type="button" class="btn-details">Detalii <span aria-hidden="true">→</span></button>
          </article>`;
}

// O secțiune completă pentru o categorie
function sectionHTML(cat, i, products) {
  const alt = i % 2 === 1;
  const head = HEAD_ANIMS[i % HEAD_ANIMS.length];
  const cardAnim = i === 0 ? 'zoom' : 'fade-up';
  const lead = (cat.descriere || []).map(esc).join('<br>');
  const subs = (cat.subcategorii || []);
  const poze = (cat.poze || []).filter((x) => x && x.mare);
  return `
    <section id="${esc(cat.id)}" class="section${alt ? ' section-alt' : ''}" data-cat="${esc(cat.id)}">${i > 0 ? waveTop(i, !alt) : ''}
      <div class="container">
        <h2 class="reveal" data-anim="${head}">${esc(cat.titlu)}</h2>${lead ? `
        <p class="lead reveal" data-anim="${head}">${lead}</p>` : ''}${subs.length ? `
        <div class="filters reveal" data-anim="fade-up" role="group" aria-label="Filtrează: ${esc(cat.titlu)}">
          <button class="filter active" data-filter="all">Toate</button>${subs.map((s) => `
          <button class="filter" data-filter="${esc(s.id)}">${esc(s.titlu)}</button>`).join('')}
        </div>` : ''}${products.length ? `
        <div class="grid stagger" data-products>${products.map((p) => cardHTML(p, cardAnim)).join('')}
        </div>` : ''}${poze.length ? `
        <div class="grid stagger${products.length ? ' photos-after' : ''}" data-photos>${poze.map((x, k) => `
          <a class="photo card-img reveal" data-anim="flip" href="${esc(x.mare)}"><img src="${esc(x.mic)}" alt="${esc(cat.titlu)} – poza ${k + 1}" loading="lazy"></a>`).join('')}
        </div>` : ''}
      </div>
    </section>`;
}

// Leagă clicurile dintr-o secțiune: carduri -> Detalii, poze -> galerie, filtre
function wireSection(section, cat, products) {
  const cards = [...section.querySelectorAll('[data-products] .card')];
  cards.forEach((card, k) => {
    productOf.set(card, products[k]);
    const link = card.querySelector('.card-link');
    link.addEventListener('click', (e) => { e.preventDefault(); openDetails(card, link); });
    card.querySelector('.btn-details').addEventListener('click', (e) => openDetails(card, e.currentTarget));
  });

  const photos = [...section.querySelectorAll('[data-photos] .photo')];
  const urls = photos.map((a) => a.getAttribute('href'));
  photos.forEach((a, k) => a.addEventListener('click', (e) => {
    e.preventDefault();
    openGallery({ photos: urls, title: cat.titlu, start: k }, a);
  }));

  const box = section.querySelector('.filters');
  if (!box) return;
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

// Linkurile din meniu: textul complet pe calculator, cel scurt pe telefon
function renderNav(cats) {
  navRow.innerHTML = cats.map((c) => {
    const full = c.meniu || c.titlu;
    const short = c.meniu_scurt || full;
    const label = short === full ? esc(full) : `<span class="lbl-full">${esc(full)}</span><span class="lbl-short">${esc(short)}</span>`;
    return `<a href="#${esc(c.id)}">${label}</a>`;
  }).join('');
  navLinks = [...navRow.querySelectorAll('a')];
  sections = navLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
  updateNavFade();
}

// Listele din formular: câte una pentru fiecare categorie cu produse, cu opțiunea „Altă … (idee proprie)" la final
function renderSelects(cats) {
  const box = $('#form-selects');
  box.innerHTML = cats.filter((c) => (c.produse || []).length).map((c) => {
    const label = c.formular || c.titlu;
    const other = c.formular_alta || 'Altă variantă';
    return `
            <label>${esc(label)}
              <select name="cat-${esc(c.id)}" data-cat="${esc(c.id)}" data-label="${esc(label)}">
                <option value="">– alege –</option>${c.produse.map((p) => `
                <option value="${esc(p.nume)}">${esc(p.nume)}</option>`).join('')}
                <option value="${esc(other)} (idee proprie)">✨ ${esc(other)} – spune-ne ideea ta și găsim împreună soluția</option>
              </select>
            </label>`;
  }).join('');
}

function renderGeneral(g) {
  // Sus: poza, titlul (cuvânt cu cuvânt, pentru animație), textul și butonul
  if (g.hero_poza) { const h = $('#hero-img'); if (h.getAttribute('src') !== g.hero_poza) h.src = g.hero_poza; }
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
  $('#sectiuni').innerHTML = `
    <section class="section"><div class="container"><p class="load-error">Conținutul nu s-a putut încărca. Reîncarcă pagina.
    Dacă vezi site-ul pe calculator, rulează întâi <code>npm run build</code> (vezi README.md).</p></div></section>`;
}

async function loadContent() {
  let data;
  try {
    const res = await fetch('gen/continut.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`gen/continut.json: ${res.status}`);
    data = await res.json();
  } catch (err) { showLoadError(err); return; }

  const cats = data.categorii || [];
  renderGeneral(data.general || {});

  // Secțiunile
  const productsByCat = cats.map((c) => (c.produse || []).map((p) => toProduct(p, c)).filter((p) => p.title));
  $('#sectiuni').innerHTML = cats.map((c, i) => sectionHTML(c, i, productsByCat[i])).join('');
  cats.forEach((c, i) => wireSection(document.getElementById(c.id), c, productsByCat[i]));

  // Secțiunea de contact continuă alternanța de culori și valul de sus
  const contact = $('#contact');
  const contactAlt = cats.length % 2 === 1;
  contact.classList.toggle('section-alt', contactAlt);
  const cw = contact.querySelector('.wave-top');
  if (cw) cw.classList.toggle('wave-light', cats.length > 0 && !contactAlt);

  renderNav(cats);
  renderSelects(cats);
  updateIdeaHint();
  observeReveal();
  fitLogo();

  // Deschide direct un produs dacă adresa are #detalii-<nume>
  const deepLink = location.hash.match(/^#detalii-(.+)$/);
  if (deepLink) {
    const cards = [...document.querySelectorAll('#sectiuni .card')];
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
  navNudge();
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
// După ce apar linkurile: un mic „ghiont" stânga-dreapta, ca să se vadă că rândul se derulează
function navNudge() {
  if (!navRow.classList.contains("can-right") || reduceMotion) return;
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
// Linkurile din meniu și secțiunile lor (completate de renderNav, după încărcarea conținutului)
let navLinks = [];
let sections = [];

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
