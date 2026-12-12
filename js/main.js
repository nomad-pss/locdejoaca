// Marcăm că JavaScript rulează: animațiile .reveal pornesc doar atunci (fără JS, totul e vizibil).
document.documentElement.classList.add('js');

// Logo: întinde „Loc de joacă" exact pe lățimea lui „KASTELUL VESEL"
function fitLogo() {
  const name = document.querySelector('.logo-name');
  const sub = document.querySelector('.logo-sub');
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
document.getElementById('an').textContent = new Date().getFullYear();

// Formularul de rezervare – îl legăm de serviciul de email la un pas ulterior.
const form = document.getElementById('rezervare-form');
const status = document.getElementById('form-status');

// ===== CONTACT – unde ajung cererile de rezervare =====
const CONTACT = {
  whatsapp: '40785755828',           // 0785 755 828, în format internațional, fără + și spații
  email: 'kastelulvesel@gmail.com',
};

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

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// „Altă tematică / Alt aranjament": arată un mesaj care invită la descrierea ideii
const ideaHint = document.getElementById('idea-hint');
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

const bannerInner = document.querySelector('.hero-banner-inner');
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
document.querySelectorAll('.stagger').forEach((group) => {
  group.querySelectorAll('.reveal').forEach((el, i) => {
    el.style.setProperty('--delay', `${i * 0.12}s`);
  });
});

const revealEls = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window && !reduceMotion) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('visible');
      // După animație, cardurile revin la tranziția rapidă de hover
      el.addEventListener('transitionend', () => el.classList.add('done'), { once: true });
      observer.unobserve(el);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('visible', 'done'));
}

// ===== Filtre tematici (după tipul de mese) =====
const filterBtns = document.querySelectorAll('.filter');
const themeCards = document.querySelectorAll('#tematici-grid .card');

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
    const f = btn.dataset.filter;
    themeCards.forEach((card) => {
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

// ===== Galerie foto (lightbox) =====
// Un link cu data-gallery="tematici/jungla" data-count="4" deschide images/tematici/jungla/01.jpg ... 04.jpg
const lb = document.getElementById('lightbox');
const lbImg = lb.querySelector('.lb-img');
const lbTitle = lb.querySelector('.lb-title');
const lbCounter = lb.querySelector('.lb-counter');
let gal = null; // { path, count, title, index }
let lastFocus = null;

const photoUrl = (path, i) => `images/${path}/${String(i + 1).padStart(2, '0')}.jpg`;

function showPhoto(i, animate = true) {
  gal.index = (i + gal.count) % gal.count;
  const url = photoUrl(gal.path, gal.index);
  const swap = () => {
    lbImg.src = url;
    lbImg.alt = `${gal.title} – poza ${gal.index + 1}`;
    lbCounter.textContent = gal.count > 1 ? `${gal.index + 1} / ${gal.count}` : '';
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
  if (gal.count > 1) new Image().src = photoUrl(gal.path, (gal.index + 1) % gal.count);
}

// Citește galeria dintr-un link: data-gallery, data-count, data-title, data-start
const galleryFrom = (el) => ({
  path: el.dataset.gallery, count: +el.dataset.count || 1, title: el.dataset.title || '', start: +el.dataset.start || 0,
});

function openGallery(g, focusBack) {
  gal = { path: g.path, count: g.count, title: g.title, index: 0 };
  lastFocus = focusBack || null;
  lbTitle.textContent = gal.title;
  lb.classList.toggle('single', gal.count < 2);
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

// Pozele din Spațiu exterior deschid direct galeria
document.querySelectorAll('.photo[data-gallery]').forEach((link) => {
  link.addEventListener('click', (e) => { e.preventDefault(); openGallery(galleryFrom(link), link); });
});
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
// Pozele: din data-gallery al cardului. Textele: din js/produse.js (window.PRODUSE).
const dt = document.getElementById('details');
const dtImg = dt.querySelector('.dt-img');
const dtThumbs = dt.querySelector('.dt-thumbs');
const PRODUSE = window.PRODUSE || {};
let dtState = null; // { g, card, index }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function dtShow(i) {
  const { g } = dtState;
  dtState.index = (i + g.count) % g.count;
  dtImg.classList.add('changing');
  const url = photoUrl(g.path, dtState.index);
  setTimeout(() => {
    dtImg.onload = () => dtImg.classList.remove('changing');
    dtImg.src = url;
    dtImg.alt = `${g.title} – poza ${dtState.index + 1}`;
    if (dtImg.complete) dtImg.classList.remove('changing');
  }, reduceMotion ? 0 : 150);
  dtThumbs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('active', k === dtState.index));
  const active = dtThumbs.children[dtState.index];
  if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

function openDetails(card, focusBack) {
  const link = card.querySelector('[data-gallery]');
  const g = galleryFrom(link);
  const p = PRODUSE[g.path] || {};
  const slug = g.path.split('/')[1];
  dtState = { g, card, index: 0, focusBack };

  // Categoria: „Tematică · mese albe rotunde" sau „Aranjament mese"
  const isTheme = g.path.startsWith('tematici/');
  const group = card.dataset.group && document.querySelector(`.filter[data-filter="${card.dataset.group}"]`);
  dt.querySelector('.dt-cat').textContent = isTheme ? `Tematică${group ? ' · ' + group.textContent.toLowerCase() : ''}` : 'Aranjament mese';
  dt.querySelector('.dt-title').textContent = g.title;

  // Specificații – doar câmpurile completate
  const specs = [['Dimensiune', p.dimensiune], ['Capacitate', p.capacitate], ['Consum', p.consum], ['Vârstă recomandată', p.varsta]]
    .filter(([, v]) => v);
  const specsEl = dt.querySelector('.dt-specs');
  specsEl.innerHTML = specs.map(([k, v]) => `<li><span>${k}</span><strong>${esc(v)}</strong></li>`).join('');
  specsEl.hidden = !specs.length;
  const priceEl = dt.querySelector('.dt-price');
  priceEl.textContent = p.pret || '';
  priceEl.hidden = !p.pret;
  const descEl = dt.querySelector('.dt-desc');
  descEl.textContent = p.descriere || '';
  descEl.hidden = !p.descriere;
  const pts = dt.querySelector('.dt-points');
  pts.innerHTML = (p.puncte || []).map((x) => `<li>${esc(x)}</li>`).join('');
  pts.hidden = !(p.puncte || []).length;

  // Miniaturi
  dtThumbs.innerHTML = '';
  for (let k = 0; k < g.count; k++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Poza ${k + 1}`);
    b.innerHTML = `<img src="${photoUrl(g.path, k)}" alt="" loading="lazy">`;
    b.addEventListener('click', () => dtShow(k));
    dtThumbs.appendChild(b);
  }
  dt.classList.toggle('single', g.count < 2);

  dt.hidden = false;
  document.body.classList.add('no-scroll');
  dt.querySelector('.dt-panel').scrollTop = 0;
  dtShow(0);
  requestAnimationFrame(() => dt.classList.add('open'));
  dt.querySelector('.dt-close').focus();
  // Link direct către produs, ex. loc.ro/#detalii-candy-house
  history.replaceState(null, '', `#detalii-${slug}`);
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

// Cardurile cu produse: clic pe card sau pe butonul Detalii
document.querySelectorAll('#tematici .card, #mese .card').forEach((card) => {
  const link = card.querySelector('[data-gallery]');
  link.addEventListener('click', (e) => { e.preventDefault(); openDetails(card, link); });
  card.querySelector('.btn-details').addEventListener('click', (e) => openDetails(card, e.currentTarget));
});
dt.querySelector('.dt-close').addEventListener('click', closeDetails);
dt.querySelector('.dt-prev').addEventListener('click', () => dtShow(dtState.index - 1));
dt.querySelector('.dt-next').addEventListener('click', () => dtShow(dtState.index + 1));
dt.addEventListener('click', (e) => { if (e.target === dt) closeDetails(); });
// Poza mare: deschide galeria pe tot ecranul, de la poza curentă
const openZoom = () => openGallery({ ...dtState.g, start: dtState.index }, dt.querySelector('.dt-zoom'));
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
  const { g } = dtState;
  const field = form.elements[g.path.startsWith('tematici/') ? 'tematica' : 'aranjament'];
  const opt = [...field.options].find((o) => o.text === g.title);
  if (opt) field.value = opt.value || opt.text;
  closeDetails();
  setTimeout(() => {
    document.getElementById('contact').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    field.classList.add('flash');
    setTimeout(() => field.classList.remove('flash'), 1600);
  }, 320);
});

// Deschide direct un produs dacă adresa are #detalii-<nume>
const deepLink = location.hash.match(/^#detalii-(.+)$/);
if (deepLink) {
  const link = document.querySelector(`#tematici [data-gallery$="/${CSS.escape(deepLink[1])}"], #mese [data-gallery$="/${CSS.escape(deepLink[1])}"]`);
  if (link) openDetails(link.closest('.card'), link);
}

// ===== Rândul de categorii din meniu (telefon): derulare stânga-dreapta =====
const navRow = document.querySelector('.nav-links');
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
const header = document.querySelector('.site-header');
const progress = document.querySelector('.scroll-progress');
const backToTop = document.querySelector('.back-to-top');
const hero = document.querySelector('.hero');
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
