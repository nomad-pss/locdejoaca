# Kastelul Vesel – site de prezentare

Site static (HTML/CSS/JS, fără build), publicat pe GitHub Pages.
Conținutul se editează din **Pages CMS** (https://app.pagescms.org), fără cod.

## Structură
- `index.html` – scheletul paginii (secțiunile sunt umplute de JavaScript)
- `css/style.css` – stiluri
- `js/main.js` – încarcă fișierele din `data/` și generează cardurile, filtrele,
  opțiunile din formular, galeria, fereastra „Detalii", trimiterea pe WhatsApp/email
- `data/` – **conținutul site-ului** (editat din Pages CMS):
  - `general.json` – textele de sus, titlurile secțiunilor, telefon, WhatsApp, email, adresă, Google Maps
  - `tematici.json` – lista de tematici (nume, tip mese, dimensiuni, înălțime, descriere, poze…)
  - `aranjamente.json` – lista de aranjamente de mese
  - `exterior.json` – textul și pozele pentru spațiul exterior
- `images/` – toate pozele (cele noi, încărcate din Pages CMS, ajung tot aici)
- `.pages.yml` – configurația Pages CMS (ce fișiere și câmpuri se pot edita)

O tematică nouă apare automat ca un card, în filtre (după tipul de mese) și în formularul de rezervare.
Un **tip nou de mese** se adaugă în `.pages.yml`, la `tip_mese` → `values`.

## Lucru local
Pagina citește `data/*.json` cu `fetch()`, deci trebuie deschisă printr-un server, nu prin dublu-clic:
VS Code → click dreapta pe `index.html` → **Open with Live Server**.

## Ramuri
- `lucru` – aici se lucrează
- `main` – versiunea publicată
