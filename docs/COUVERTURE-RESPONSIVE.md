# Couverture responsive — trois espaces

Mise à jour : 01/01/2027 (audit). Spec : `tests/e2e/matrice-responsive.spec.ts`,
projet Playwright `chromium-matrice` (`playwright.config.ts`).

> Statut des colonnes : **à prouver** = test écrit, pas encore exécuté (les
> navigateurs Playwright ne sont pas installés sur le poste de l'audit ; la
> preuve vient de l'exécution en CI ou en local avec serveur et jeu UAM).
> Ne jamais passer une case à « OK » sans sortie d'exécution à l'appui.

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
| Accueil | `/tableau-de-bord` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Notes | `/notes` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Absences | `/absences` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Emploi du temps | `/emploi-du-temps` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Annonces | `/annonces` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Documents | `/documents` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Supports de cours | `/support-de-cours` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Cours | `/cours` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Sanctions | `/sanctions` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Notifications | `/notifications` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Profil | `/profil` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Historique | `/historique` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Choix de filière | `/choix-filiere` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |

### Enseignant

| Écran | Route | T320 | T360 | T375 | T390 | T412 | T430 | PL568 | PL640 | TAB768 | TAB820 | PC1024 | PC1280 | PC1366 | PC1440 | PC1920 | PC2560 | ZOOM200 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Accueil | `/enseignant` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Emploi du temps | `/enseignant/emploi-du-temps` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Enseignements | `/enseignant/enseignements` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Notes | `/enseignant/notes` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Surveillances | `/enseignant/surveillances` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Encadrés | `/enseignant/encadres` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Annonces | `/enseignant/annonces` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Supports de cours | `/enseignant/support-de-cours` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Messagerie | `/enseignant/messages` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Notifications | `/enseignant/notifications` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Profil | `/enseignant/profil` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |

### Doctorant

| Écran | Route | T320 | T360 | T375 | T390 | T412 | T430 | PL568 | PL640 | TAB768 | TAB820 | PC1024 | PC1280 | PC1366 | PC1440 | PC1920 | PC2560 | ZOOM200 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Accueil | `/doctorant` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Affectations | `/doctorant/affectations` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Notes et évaluations | `/doctorant/notes` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Surveillances | `/doctorant/surveillances` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Emploi du temps | `/doctorant/emploi-du-temps` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Ma thèse | `/doctorant/ma-these` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Supports de cours | `/doctorant/support-de-cours` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Annonces | `/doctorant/annonces` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Messagerie | `/doctorant/messages` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Notifications | `/doctorant/notifications` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |
| Profil | `/doctorant/profil` | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver | à prouver |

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
