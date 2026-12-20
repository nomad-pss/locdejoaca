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
---
Descrierea produsului. Poate avea mai multe paragrafe.

- Rândurile cu liniuță apar ca listă cu bife
- Alt rând din listă
```
Între cele două rânduri `---` sunt câmpurile. Dedesubt e descrierea. Orice câmp poate lipsi – ce lipsește nu apare pe site.

**Prețul** (`pret`) poate fi:
- o sumă: `pret: 450` → pe site „Preț 450 lei” („lei” se adaugă singur);
- un text: `pret: De la 300 la 500` → „De la 300 la 500 lei”; `pret: de la 450 lei / 3 ore` rămâne exact așa;
- `pret: 0` (valoarea implicită) sau gol → prețul **nu apare** pe site.

## Model gata făcut: `Model_Continut/`
În folderul **`Model_Continut/`** (în afara lui `continut/`, deci site-ul nu îl citește) e câte un exemplu complet
pentru fiecare fel de categorie: cu subcategorii, cu produse direct și doar cu poze, plus `_general.txt`.
Fișierele sunt `.txt` (se deschid ușor în Notepad) și au explicații pe rândurile cu `#`.
Copiezi în `continut/` ce îți trebuie, redenumești folderele și **schimbi `_info.txt` în `_info.md`**.
Detalii în `Model_Continut/CITESTE-MA.txt`.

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
2. Redenumește copia cu un număr în față, după locul în care vrei să apară, de ex. `50-dinozauri`
   (fără `_` la început!). Numărul nu apare pe site.
3. Completează `_info.md` și pune pozele în folder.

## Adaug poze
Pune pozele (`.jpg`, `.png`, `.webp`) în folderul produsului sau al categoriei. Ordinea e după nume
(`01.jpg`, `02.jpg`, … – prima e poza de pe card). Poți pune pozele mari, direct din telefon:
scriptul le micșorează pentru site, iar originalele rămân neatinse.

## Schimb ordinea
Ordinea o dă **numărul din fața numelui folderului**, la toate nivelurile (categorii, subcategorii, produse):
`10-candy-house`, `20-cartoons`, `30-circul-vesel` … Numărul nu apare pe site și nu schimbă linkurile.

Ca să muți ceva, redenumește folderul. Folosește numere din 10 în 10, ca să poți pune ușor ceva între ele
(de ex. `15-produs-nou` între `10-` și `20-`). Folderele fără număr vin la final, în ordine alfabetică.

Nu e nevoie de câmpul `ordine` în `_info.md`. Dacă totuși îl completezi (de ex. din Pages CMS, unde nu poți
redenumi folderele), el are prioritate față de numărul din numele folderului.

Ce începe cu `_` sau `.` e ignorat (de ex. `_model-produs`), deci acolo poți ține șabloane sau poze nefolosite.

## Datele generale
Textele de sus, telefonul, WhatsApp-ul, emailul, adresa și linkul Google Maps sunt în `continut/_general.md`.

## Văd modificările pe calculator
O singură dată: instalează [Node.js](https://nodejs.org) (varianta LTS).

**Dublu-click pe `PORNESTE-SITE.bat`** (în folderul proiectului). Fereastra care se deschide:
1. instalează programele necesare, dacă lipsesc (doar prima dată, durează puțin);
2. generează datele site-ului din `continut/`;
3. pornește site-ul local și îl deschide în browser (adresa e afișată în fereastră, de ex. `http://localhost:5508`);
4. urmărește folderul `continut/`: când adaugi, redenumești sau ștergi foldere și poze
   ori salvezi un `_info.md`, datele se regenerează și **pagina se reîncarcă singură**.
   La fel la modificări în `index.html`, `css/` sau `js/`.

Fereastra trebuie să rămână deschisă cât lucrezi. **Pentru oprire, închide fereastra.**
Tot acolo apar avertismentele (de ex. un produs fără poze) și erorile.

Dacă vrei doar să regenerezi datele o dată, fără server: dublu-click pe **`GENEREAZA-SITE.bat`**.

Din terminal, echivalentele sunt `npm start` (server + urmărire) și `npm run build` (o singură generare).
Pagina nu merge deschisă prin dublu-click pe `index.html`; are nevoie de server.

## Publicare
- Site-ul public se actualizează automat la fiecare modificare pe ramura `lucru`
  (GitHub Actions rulează scriptul și publică site-ul în 1–2 minute; urmărești în fila **Actions** de pe GitHub).
- Din **Pages CMS** (app.pagescms.org) poți edita textele din `_info.md` și `_general.md` și poți încărca poze.
