# Loc de joacă – site de prezentare

Site static (HTML/CSS/JS), publicat pe GitHub Pages.

## Structură
- `index.html` – pagina principală (tematici, aranjamente mese, grătar, contact)
- `css/style.css` – stiluri
- `js/main.js` – scripturi (formular, an în footer)
- `images/` – poze optimizate pentru web (max 1600 px):
  - `tematici/<tematica>/`, `mese/<aranjament>/` – `01.jpg`, `02.jpg`… + `cover.jpg` (poza de pe card)
  - `exterior/` – `01.jpg`… + `thumb-01.jpg`… (pozele mici din pagină)
  - Pe card, `data-gallery` = folderul, `data-count` = câte poze are galeria.

## Lucru local
Deschide folderul în VS Code → click dreapta pe `index.html` → **Open with Live Server**.

## Ramuri
- `lucru` – aici se lucrează
- `main` – versiunea publicată
