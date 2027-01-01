# Captures du lecteur de documents intégré — preuve

Date : 2027-01-01
Branche : `feat/lecteur-documents`
Outil : `scripts/captures-lecteur.mjs` (Playwright, Chromium, `deviceScaleFactor: 1`)
Jeu d'essai local : conversation « demo-lecteur-conv » (enseignant `ENS-MATRICE` ↔ doctorant `DOC-MATRICE`) avec trois pièces jointes dans un même message :

- `Convocation.pdf` — PDF réel de 3 pages (généré avec pdf-lib) ;
- `Photo jointe.png` — image 900 × 560 ;
- `Programme du cours.docx` — fichier Word (sans conversion centrale disponible → carte claire).

Un document officiel de l'étudiant `2201485` a aussi été capturé (`etudiant-375.png`), ainsi que le lecteur côté doctorant (`doctorant-375.png`).

## Mesures

Le contrôle porte sur `Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)` comparé à `window.innerWidth` (tolérance d'arrondi de 1 px).

| Document | Taille | Largeur fenêtre | scrollWidth mesuré | Débordement horizontal | Capture |
|---|---|---|---|---|---|
| pdf | telephone-375 | 375 px | 375 px | non | `docs/captures/lecteur/pdf-telephone-375.png` (33 Ko) |
| image | telephone-375 | 375 px | 375 px | non | `docs/captures/lecteur/image-telephone-375.png` (13 Ko) |
| word | telephone-375 | 375 px | 375 px | non | `docs/captures/lecteur/word-telephone-375.png` (21 Ko) |
| pdf | telephone-430 | 430 px | 430 px | non | `docs/captures/lecteur/pdf-telephone-430.png` (39 Ko) |
| image | telephone-430 | 430 px | 430 px | non | `docs/captures/lecteur/image-telephone-430.png` (14 Ko) |
| word | telephone-430 | 430 px | 430 px | non | `docs/captures/lecteur/word-telephone-430.png` (21 Ko) |
| pdf | tablette-768 | 768 px | 768 px | non | `docs/captures/lecteur/pdf-tablette-768.png` (49 Ko) |
| image | tablette-768 | 768 px | 768 px | non | `docs/captures/lecteur/image-tablette-768.png` (18 Ko) |
| word | tablette-768 | 768 px | 768 px | non | `docs/captures/lecteur/word-tablette-768.png` (26 Ko) |
| pdf | ordinateur-1456 | 1456 px | 1456 px | non | `docs/captures/lecteur/pdf-ordinateur-1456.png` (99 Ko) |
| image | ordinateur-1456 | 1456 px | 1456 px | non | `docs/captures/lecteur/image-ordinateur-1456.png` (61 Ko) |
| word | ordinateur-1456 | 1456 px | 1456 px | non | `docs/captures/lecteur/word-ordinateur-1456.png` (68 Ko) |
| doctorant | telephone-375 | 375 px | 375 px | non | `docs/captures/lecteur/doctorant-375.png` (33 Ko) |
| etudiant | telephone-375 | 375 px | 375 px | non | `docs/captures/lecteur/etudiant-375.png` (29 Ko) |

**Total : 14 captures, 0 débordement(s) horizontal(aux).**

Les fichiers PNG sont dans `docs/captures/lecteur/` (dossier ignoré par Git : règle `captures/` / `*.png` du dépôt, comme les artefacts de captures précédents). Le rapport machine est `docs/captures/lecteur/rapport.json`.

## Ce que montrent les captures

- **Ordinateur 1456 px** : barre supérieure complète (retour, nom du fichier, « Page 1 / 3 », −, 100 %, +, rotation, plein écran, Télécharger), panneau latéral « Pièces jointes (3) » avec élément actif surligné, zone centrale sur fond gris-bleu, pied de page « U-Connect · Espace professionnel enseignant ».
- **Téléphone 375 et 430 px, tablette 768 px** : en-tête simple (retour, nom, sous-titre « PDF · 3 pages » / « Image » / « Word », bouton télécharger), document en pleine largeur, barre inférieure (page, −, pourcentage, +, rotation).
- **Image** : fond sombre, marges propres, zoom et rotation ; pas de compteur de pages.
- **Word** : aucune conversion centrale n'existe encore (demande : `docs/DEMANDE-CONVERSION-PDF-CENTRAL.md`). Le lecteur affiche donc la **carte claire** : type « Word », nom, taille « 21 Ko », message et bouton Télécharger — jamais un rendu approximatif. Dès que `convertUrl` sera fourni par le central, le même écran affichera le PDF converti avec le bandeau « Aperçu converti en PDF. La mise en page peut différer du fichier Word. » (texte couvert par les tests).

## Rejouer

```bash
# serveur local sur le port 3000 (build + start)
npm run build && npm run start &
node scripts/captures-lecteur.mjs
```

Le script lit `DEMO_TEACHER_PASSWORD` / `DEMO_PASSWORD` depuis `.env` (jamais affichés) et s'arrête en code 2 si une capture déborde horizontalement.
