# Couverture responsive — trois espaces

Mise à jour : 01/01/2027 (audit). Spec : `tests/e2e/matrice-responsive.spec.ts`,
projet Playwright `chromium-matrice` (`playwright.config.ts`).

> Statut des colonnes : **OK** = contrôle exécuté et passé le 01/01/2027 contre
> le serveur local de production (`next build` + `next start`) sur la branche
> `test/matrice-responsive` (commit 1800e39 + correction de l'attente
> `networkidle` bornée à 3 s, sinon les pages qui interrogent le serveur en
> continu — emploi du temps, notifications — ne l'atteignent jamais).
> **à prouver** = contrôle écrit mais pas encore exécuté.

> Portée de la preuve : débordement horizontal de page et absence de
> redirection vers la connexion, pour chaque route listée. Comptes utilisés
> le 01/01/2027 : étudiant `2201485` (seed école, avec données), enseignant
> `ENS-MATRICE` et doctorant `DOC-MATRICE` (comptes de test additifs,
> écrans en état vide ou presque vide). Donc : la mise en page, l'en-tête, la
> navigation et les états vides sont prouvés ; les états remplis des espaces
> enseignant et doctorant (listes longues, tableaux, fils de messagerie)
> restent à rejouer sur le jeu de démonstration UAM complet.

## Tailles cibles

| Code | Taille | Usage |
|---|---|---|
| T320 | 320×568 | très petit téléphone |
| T360 | 360×640 | téléphone Android courant |
| T375 | 375×812 | téléphone compact (portrait) |
| T390 | 390×844 | téléphone moyen |
| T412 | 412×915 | téléphone Android grand |
| T430 | 430×932 | grand téléphone |
| PL568 | 568×320 | téléphone paysage |
| PL640 | 640×360 | téléphone paysage |
| TAB768 | 768×1024 | tablette portrait |
| TAB820 | 820×1180 | tablette portrait grand |
| PC1024 | 1024×768 | petit ordinateur |
| PC1280 | 1280×800 | ordinateur |
| PC1366 | 1366×768 | ordinateur portable |
| PC1440 | 1440×900 | ordinateur |
| PC1920 | 1920×1080 | grand écran |
| PC2560 | 2560×1440 | très grand écran |
| ZOOM200 | 640×400 (= 1280×800 à 200 %) | zoom navigateur 200 % |

Contrôles complémentaires dans la même spec : `prefers-reduced-motion: reduce`
(accueil étudiant, 375 px) et texte agrandi (racine à 200 %, accueil étudiant,
375 px).

## Matrice écran × taille

Chaque cellule dit « à prouver » tant que le test n'a pas été exécuté. Le
contrôle automatisé est le débordement horizontal de page
(`scrollWidth <= innerWidth + 1`) et l'absence de redirection vers la
connexion.

### Étudiant

| Écran | Route | T320 | T360 | T375 | T390 | T412 | T430 | PL568 | PL640 | TAB768 | TAB820 | PC1024 | PC1280 | PC1366 | PC1440 | PC1920 | PC2560 | ZOOM200 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Accueil | `/tableau-de-bord` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Notes | `/notes` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Absences | `/absences` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Emploi du temps | `/emploi-du-temps` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Annonces | `/annonces` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Documents | `/documents` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Supports de cours | `/support-de-cours` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Cours | `/cours` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Sanctions | `/sanctions` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Notifications | `/notifications` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Profil | `/profil` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Historique | `/historique` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Choix de filière | `/choix-filiere` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |

### Enseignant

| Écran | Route | T320 | T360 | T375 | T390 | T412 | T430 | PL568 | PL640 | TAB768 | TAB820 | PC1024 | PC1280 | PC1366 | PC1440 | PC1920 | PC2560 | ZOOM200 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Accueil | `/enseignant` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Emploi du temps | `/enseignant/emploi-du-temps` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Enseignements | `/enseignant/enseignements` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Notes | `/enseignant/notes` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Surveillances | `/enseignant/surveillances` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Encadrés | `/enseignant/encadres` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Annonces | `/enseignant/annonces` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Supports de cours | `/enseignant/support-de-cours` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Messagerie | `/enseignant/messages` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Notifications | `/enseignant/notifications` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Profil | `/enseignant/profil` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |

### Doctorant

| Écran | Route | T320 | T360 | T375 | T390 | T412 | T430 | PL568 | PL640 | TAB768 | TAB820 | PC1024 | PC1280 | PC1366 | PC1440 | PC1920 | PC2560 | ZOOM200 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Accueil | `/doctorant` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Affectations | `/doctorant/affectations` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Notes et évaluations | `/doctorant/notes` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Surveillances | `/doctorant/surveillances` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Emploi du temps | `/doctorant/emploi-du-temps` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Ma thèse | `/doctorant/ma-these` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Supports de cours | `/doctorant/support-de-cours` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Annonces | `/doctorant/annonces` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Messagerie | `/doctorant/messages` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Notifications | `/doctorant/notifications` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |
| Profil | `/doctorant/profil` | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK | à prouver | OK |

### Pages partagées

| Écran | Route | Statut |
|---|---|---|
| Connexion | `/connexion` | couvert par `connexion-clavier.spec.ts` (webkit 375/430) ; matrice à étendre |
| Inscription | `/inscription` | à ajouter à la matrice |
| Mot de passe oublié | `/mot-de-passe-oublie` | à ajouter à la matrice |
| Accueil public | `/` | à ajouter à la matrice |

### Écrans de détail (identifiants dynamiques)

Détail séance, détail annonce, détail sanction, détail support, feuille de
notes, détail surveillance, encadré, fil de messagerie, réunion : ils
nécessitent des identifiants issus des données (voir
`tests/e2e/overflow.spec.ts`, `SKIPPED_SCREENS`). À couvrir via les liens
depuis les listes (méthode `capturerDetail` de `captures-espaces.spec.ts`).

## Exécution

```bash
# prérequis : serveur sur 127.0.0.1:3000, base migrée + seed UAM, navigateurs Playwright
npx playwright install chromium
E2E_BASE_URL=http://127.0.0.1:3000 \
E2E_STUDENT_ID=... E2E_STUDENT_PASSWORD=... \
E2E_TEACHER_ID=... E2E_TEACHER_PASSWORD=... \
E2E_DOCTORANT_ID=... E2E_DOCTORANT_PASSWORD=... \
npx playwright test tests/e2e/matrice-responsive.spec.ts --project=chromium-matrice
```

La sortie d'exécution (liste des tests passés) constitue la preuve ; la
consigner ici avec la date et le commit testé.

### Preuve du 01/01/2027 (exécution locale, Windows 11, Chromium Playwright 1.66.1)

- Étudiant : 17/17 tailles passées (3,5 min) — `student — <taille> — aucun débordement horizontal`.
- Enseignant : 17/17 tailles passées (8 téléphones + 9 tablettes/ordinateurs, 2,4 min cumulées).
- Doctorant : 17/17 tailles passées (8 téléphones + 9 tablettes/ordinateurs, 2,2 min cumulées).
- Tests dédiés : `mouvement réduit (prefers-reduced-motion)` OK, `texte agrandi à 200 %` OK.
- Total : 53 tests passés, 0 échec, 0 débordement horizontal, aucune redirection parasite.

Limites connues de cette preuve : voir l’encadré en tête de document (comptes enseignant
et doctorant sans jeu de données complet) et les sections « Pages partagées » /
« Écrans de détail » ci-dessus, pas encore intégrées à la matrice.
