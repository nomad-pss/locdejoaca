# Kastelul Vesel – cum modific site-ul

Tot ce apare pe site vine din folderul **`continut/`**. Nu trebuie să modifici cod:
adaugi foldere, poze și fișiere `_info.md`, iar site-ul se construiește singur.

## Cum arată un fișier `_info.md`
```
---
nume: Candy House
dimensiuni: 7 × 6 m
inaltime: 4 m
pret: 450
ordine: 10
---
Descrierea produsului. Poate avea mai multe paragrafe.

- Rândurile cu liniuță apar ca listă cu bife
- Alt rând din listă
```
Între cele două rânduri `---` sunt câmpurile. Dedesubt e descrierea. Orice câmp poate lipsi – ce lipsește nu apare pe site.

## Adaug o categorie
1. Fă un folder nou în `continut/`, de ex. `40-jocuri-de-petrecere` (fără spații și diacritice).
2. Pune în el un `_info.md` cu `titlu: Jocuri de petrecere` și, dedesubt, textul de sub titlu.
3. Opțional: `meniu: Jocuri` (textul din meniu), `meniu_scurt:` (pe telefon), `formular: Joc` (eticheta din formular),
   `formular_alta: Alt joc`.

Categoria apare singură în meniu, ca secțiune nouă și în formularul de rezervare (dacă are produse).
O categorie poate avea direct poze (ca la Spațiu exterior), direct produse (ca la Aranjamente) sau subcategorii.

## Adaug o subcategorie
Un folder în interiorul categoriei, de ex. `continut/10-tematici-petreceri/50-mese-lungi/`, cu `_info.md` (`titlu: Mese lungi`).
În el pui produsele. Când o categorie are subcategorii, apar butoanele de filtrare.

## Adaug un produs
1. Copiază folderul `continut/_model-produs` în categoria sau subcategoria dorită.
2. Redenumește copia, de ex. `dinozauri` (fără `_` la început!).
3. Completează `_info.md` și pune pozele în folder.

## Adaug poze
Pune pozele (`.jpg`, `.png`, `.webp`) în folderul produsului sau al categoriei. Ordinea e după nume
(`01.jpg`, `02.jpg`, … – prima e poza de pe card). Poți pune pozele mari, direct din telefon:
scriptul le micșorează pentru site, iar originalele rămân neatinse.

## Schimb ordinea
Ordinea se stabilește, pe fiecare nivel, așa:
1. după `ordine:` din `_info.md` (crescător);
2. apoi după numărul din fața folderului (`10-`, `20-`);
3. apoi alfabetic.

Folosește numere din 10 în 10 (10, 20, 30), ca să poți pune ușor ceva între ele (de ex. 15).
Dacă două elemente au aceeași `ordine`, scriptul te avertizează, dar site-ul se generează oricum.

Ce începe cu `_` sau `.` e ignorat (de ex. `_model-produs`), deci acolo poți ține șabloane sau poze nefolosite.

## Datele generale
Textele de sus, telefonul, WhatsApp-ul, emailul, adresa și linkul Google Maps sunt în `continut/_general.md`.

## Văd modificările pe calculator
O singură dată: instalează [Node.js](https://nodejs.org) și rulează în folderul proiectului `npm install`.
Apoi, de fiecare dată:
1. `npm run build` – generează site-ul din `continut/` (afișează și avertismentele, dacă sunt).
2. Deschide `index.html` cu **Live Server** din VS Code (nu prin dublu-clic).

## Publicare
- Site-ul public se actualizează automat la fiecare modificare pe ramura `lucru`
  (GitHub Actions rulează scriptul și publică site-ul în 1–2 minute; urmărești în fila **Actions** de pe GitHub).
- Din **Pages CMS** (app.pagescms.org) poți edita textele din `_info.md` și `_general.md` și poți încărca poze.
