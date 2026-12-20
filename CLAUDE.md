# Kastelul Vesel – reguli pentru lucrul în acest repo

- **Fă întotdeauna `git pull` înainte de a începe lucrul** (conținutul se poate edita și din Pages CMS, care face commituri direct pe GitHub).
- **Dacă modifici structura datelor, actualizează și `.pages.yml`** (câmpurile din `_info.md` / `_general.md` trebuie să corespundă cu cele din Pages CMS).
- Site-ul public se publică din ramura `lucru`, prin GitHub Actions (`.github/workflows/publica.yml`): la fiecare push pe `lucru` scriptul rulează și site-ul se publică. Pe alte ramuri Action-ul doar verifică generarea.
- Utilizatorul scrie în română; textele de pe site și comentariile din cod sunt în română.

## Cum funcționează site-ul
- Site static, fără framework. `index.html` + `css/style.css` + `js/main.js`.
- Conținutul stă în `continut/`. Scriptul `scripts/genereaza.mjs` (Node, `npm run build`) îl transformă în
  `gen/continut.json` și poze optimizate în `gen/img/` (WebP: mare max 1600 px, mic 640 px pentru carduri).
  `gen/` și `_site/` nu se urcă pe GitHub (le generează Action-ul).
- `js/main.js` citește `gen/continut.json` și generează: meniul, secțiunile, filtrele, cardurile, galeriile,
  fereastra „Detalii", listele din formularul de rezervare și datele de contact.
- Toate căile din site sunt relative (site-ul merge și într-un subfolder, ex. `utilizator.github.io/locdejoaca/`).
- Pozele originale din `continut/` nu se modifică niciodată.

## Structura `continut/` (model de copiat, cu fișiere `.txt`: `Model_Continut/`, nu e citit de script)
```
continut/
  _general.md                        ← texte hero, telefon, WhatsApp, email, adresă, Google Maps, hero_poza
  _poza-principala.jpg               ← poza de sus (referită din _general.md)
  _model-produs/                     ← șablon de copiat pentru un produs nou (ignorat de script)
  10-tematici-petreceri/             ← categorie
    _info.md
    10-mese-albe-rotunde/            ← subcategorie (OPȚIONALĂ)
      _info.md
      10-candy-house/                ← produs (numărul dă ordinea)
        _info.md
        01.jpg, 02.jpg ...
  20-aranjamente-mese/               ← categorie cu produse direct, fără subcategorii
    _info.md
    10-picnic-pe-pernute/
      _info.md
      01.jpg ...
  30-spatiu-exterior/                ← categorie doar cu poze, fără produse
    _info.md
    01.jpg ...
```

## Reguli de conținut
- Fișierul de text se numește `_info.md` la toate nivelurile.
- Format `_info.md`: front-matter YAML între `---` și `---`, apoi text liber (descrierea).
  - categorie/subcategorie: `titlu` (opțional). Doar categorie, opționale: `meniu`, `meniu_scurt`
    (text în meniu / pe telefon), `formular` (eticheta listei din formular), `formular_alta` (ex. „Altă tematică").
  - produs: `nume`, `dimensiuni`, `inaltime`, `pret` (toate opționale). `pret` e text liber: implicit `0`
    (în șablon, în toate produsele și ca default în Pages CMS); `0`/`0 lei`/gol = nu se afișează. Suma simplă sau
    textul terminat în cifră fără monedă primește „lei" (main.js `formatPrice`). În plus, opționale:
    `capacitate`, `consum`, `varsta`.
  - textul de sub front-matter = descrierea afișată pe site (poate lipsi). La produse, rândurile care încep
    cu `- ` devin lista cu bife din fereastra „Detalii"; restul = paragrafe.
- Prefixul numeric din numele folderelor (`10-`, `20-`) dă ordinea și NU se afișează pe site (nici în id-uri/linkuri).
- Dacă lipsește `titlu`/`nume`, se folosește numele folderului, formatat frumos (`candy-house` → „Candy House").
- Câmpurile lipsă nu se afișează deloc (fără etichete goale).
- Subcategoria e opțională: o categorie poate conține subcategorii, direct produse sau direct poze.
  Un subfolder e subcategorie dacă are la rândul lui subfoldere (produse). Filtrele apar doar dacă există subcategorii.
- Pozele (`.jpg`, `.jpeg`, `.png`, `.webp`) se afișează în ordinea numelui (sortare naturală); prima e poza de copertă.
- Numele folderelor ar trebui să fie fără spații și diacritice; dacă apar, scriptul le tratează corect (slug).
- Orice fișier/folder care începe cu `_` sau `.` (în afară de `_info.md`) se ignoră (ex. `_model-produs`).

## Sortare (categorii, subcategorii, produse – aceeași regulă)
**Decizia utilizatorului: ordinea se dă DOAR prin numărul din fața numelui folderului** (`10-`, `20-`, `30-`),
numerotat din 10 în 10. Toate folderele din `continut/` sunt numerotate; câmpul `ordine` NU se folosește în `_info.md`.
Un produs/categorie nou(ă) primește un folder cu număr (ex. `50-dinozauri`).

Ce face scriptul (rămâne compatibil cu `ordine`, care se poate pune din Pages CMS):
1. câmpul `ordine` din `_info.md`, dacă există (are prioritate);
2. prefixul numeric al folderului;
3. alfabetic după nume/titlu (fără diacritice și majuscule).

Elementele fără `ordine` vin după cele cu `ordine`; cele fără număr vin după cele numerotate.
La `ordine` duplicată pe același nivel, scriptul afișează un avertisment, dar NU oprește generarea.

## Verificare locală
`PORNESTE-SITE.bat` (dublu-click) sau `npm start`: rulează `scripts/server.mjs`, care generează datele, pornește
un server pe portul 5507 (sau următorul liber; `PORT=` îl schimbă), urmărește `continut/` (regenerare + reîncărcare
automată în browser) și `index.html`/`css/`/`js/` (doar reîncărcare). `GENEREAZA-SITE.bat` / `npm run build` =
o singură generare. Pagina nu merge deschisă direct din fișier (fetch). Fișierele `.bat` au CRLF (`.gitattributes`).
