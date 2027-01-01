# Capture preuves — Vérification ENS-04 / ENS-05 (espace enseignant)

> **Référence courante :** ce dossier est historique. Pour la référence
> actuelle du projet, lire `docs/rapport-final-espace-enseignant.md` et
> prendre le dernier commit de `feat/teacher-space-foundations` (= `main`).
> Les commits cités ci-dessous sont d'anciennes passes, gardées pour
> mémoire. Voir le journal des références dans le rapport (§12).



> **Objet :** dossier de preuves à consulter tel quel. Chaque capture est
> isolée, numérotée, avec ce qu'on y voit, ce qui a été essayé, et le
> verdict. Le visuel fait foi : jugez sur les images.
>
> **Branche vérifiée :** `feat/teacher-space-foundations` @ `31681d32`
> (voir §0 pour l'écart avec l'annonce initiale de 12 commits).
> **Environnement :** base de test locale (`/tmp/teacher-test.db`),
> `PROFIL_ETABLISSEMENT=UNIVERSITE_LMD`, seed UAM relancé, navigateur cloud.
> **Vérificateur :** rôle de vérification uniquement. Aucun fichier du
> code enseignant n'a été modifié par la vérification. Voir §7.
> **Date :** 15 décembre 2026.

> **Mise à jour de revalidation (même jour) :** la branche a été retestée
> au nouveau commit `8f913bf8` (39 commits, 1 de retard sur `main` = ce
> dossier). Les corrections du §5 ont été appliquées par l'équipe dev.
> Nouvelle vérification indépendante : **tests 96/96, `tsc` 0 erreur,
> build OK**, navigateur sur le code tel quel (aucune correction locale).
> Les captures utiles de la première passe restent ci-dessous ; les
> captures `*bis*` et `13` sont la nouvelle passe. Voir §7.

> **Correctif de captures (relecture de l'équipe dev, accepté) :** deux
> fichiers de la première passe étaient faux :
> `01-connexion-erreur-1280.png` montrait en réalité la connexion
> étudiante (pas l'erreur 500) et `09-connexion-enseignant-375.png`
> était un doublon de l'accueil mobile d'ENS-DEMO-002. Ces deux fichiers
> sont supprimés. La preuve du blocage (§1) reste dans le tableau de
> mesures `tsc`/`build` ci-dessous, pas dans une image.
>
> **🔴 Rectificatif visuel (3ᵉ passe, même jour) :** le verdict
> « conforme » du §7.5 est **retiré pour la partie visuelle**. Le
> fonctionnel (session, droits, périmètres, build) reste validé.
> Mais, à la relecture des captures face aux tableaux étudiants, la
> finition des tableaux enseignant n'est **pas** au niveau exigé :
> Nom et Prénom dans une seule colonne, colonnes mal tracées, textes
> de cellules mal agencés, double zone de défilement, et **aucune
> barre de recherche ni filtre**. Le lot écrans n'est donc **pas
> terminé**. Détail des défauts au §8, ordre de correction au §9.
> Les images de référence étudiantes sont `REF-01` (375 px) et
> `REF-02` (1440 px) dans `images/`.

```
capture preuves/
├── README.md          ← ce document : observations + paradigme d'écran
└── images/            ← les captures, dans l'ordre du parcours
```

---

## 0. Ce qui a réellement été vérifié (état des lieux honnête)

- La branche comptait **21 commits** d'avance sur `main` à la première
  passe (`31681d32`). Après les corrections de l'équipe dev, elle compte
  **39 commits** d'avance et **1 de retard** (ce dossier, `e5537f9b`) au
  commit `8f913bf8` retesté. `main` n'a pas été modifié par la branche.
- Fichiers de la branche : documents ENS-01→06, schéma Prisma, seed UAM,
  pages et coquille enseignant, adaptateur `TeacherAdapter`.
  **Aucun fichier étudiant ni CSS global modifié** — vérifié par
  `git diff --name-only origin/main...branche` (les seuls fichiers
  partagés touchés sont le schéma et le seed).
- Comptes de test présents après seed : `ENS-DEMO-001`
  (Moussa Garba, moussa.garba@uam.test) et `ENS-DEMO-002`
  (Aïssata Mahamadou, aissata.mahamadou@uam.test), mot de passe défini par
  `DEMO_TEACHER_PASSWORD`. Affectations de démo : ENS-DEMO-001 →
  MAT3011 (TD) et MAT3012 (CM), Groupe MPI-2 ; ENS-DEMO-002 →
  MAT3013 (TP) et PHY3011 (TD), Groupe MPI-2B. Un étudiant par groupe
  (2403101 / Groupe MPI-2, 2403102 / Groupe MPI-2B).
- Contrôles automatisés sur la première passe : `npm test` → **96/96**
  ; `npx tsc --noEmit` → **0 erreur** après correction locale ;
  `npm run build` → **succès**. Sur le code d'origine `31681d32`,
  `tsc` et `build` échouent (voir §1). Sur le nouveau commit `8f913bf8`,
  les trois contrôles passent **sans aucune correction locale** (§7).
  Il n'y a **aucun test automatisé enseignant** dans la branche : les
  96 tests sont ceux de l'espace étudiant.

---

## 1. 🔴 Défaut bloquant trouvé avant le navigateur

**Fichier :** `src/app/enseignant/connexion/page.tsx`, ligne 7.

```ts
// Code de la branche (faux) :
import { TeacherLoginForm } from "./teacher-login-form";
// Le fichier est en fait dans le dossier parent :
// src/app/enseignant/teacher-login-form.tsx
// Correction (une ligne) :
import { TeacherLoginForm } from "../teacher-login-form";
```

**Preuves :**

| Contrôle | Code d'origine de la branche | Après correction locale |
|---|---|---|
| `npx tsc --noEmit` | ❌ 1 erreur TS2307 « Cannot find module './teacher-login-form' » | ✅ 0 erreur |
| `npm run build` | ❌ échec « Module not found », code de sortie 1 | ✅ succès, les 4 routes enseignant dans le build |
| `GET /enseignant/connexion` (navigateur) | ❌ HTTP 500, page d'erreur Next.js | ✅ 200, page de connexion enseignant |
| `GET /enseignant` (navigateur) | ❌ HTTP 500 | ✅ 200 après connexion |

**Conséquence :** en l'état, la branche ne peut pas être fusionnée —
elle casse le build et rend l'espace enseignant inaccessible.

**À faire par l'équipe dev :** corriger cette ligne sur la branche,
relancer `npm test`, `npx tsc --noEmit`, `npm run build`, puis refaire
l'essai navigateur. Le reste de ce dossier a été vérifié **avec**
cette correction appliquée uniquement dans la copie locale de test.

---

## 2. Les captures, une par une

Convention : **Écran** = ce qui est à l'écran · **Essai** = l'action faite ·
**Verdict** = conforme ou non, et pourquoi.

### Capture 01 — supprimée (voir l'encadré en tête)

L'ancienne image `01-connexion-erreur-1280.png` montrait par erreur la
connexion étudiante, pas l'erreur 500. La preuve du §1 est le tableau
de mesures (`tsc`/`build`/HTTP), pas cette image. Fichier retiré.

### Capture 02 — `images/02-connexion-enseignant-apres-correction-import-1280.png`

![02](images/02-connexion-enseignant-apres-correction-import-1280.png)

- **Écran :** « Connexion enseignant » — bandeau bleu U-connect avec
  logo, `U-connect`, `Université Abdou Moumouni`, « Espace enseignant »,
  « Accès professionnel sécurisé ». Champs « Matricule ou adresse
  professionnelle » et « Mot de passe » (bouton « Voir »), case
  « Se souvenir de moi », bouton « Se connecter ». Lien « Accéder à
  l'espace étudiant ». Pied : « Accès réservé aux comptes enseignants
  habilités par l'établissement. » + `Université Abdou Moumouni © 2026`.
- **Essai :** rouvrir `/enseignant/connexion` après la correction locale
  de l'import (§1).
- **Verdict :** ✅ **La page s'affiche.** La connexion enseignant réutilise
  la coquille de connexion étudiante (`phone login`, `brand-head`,
  `login-card`, `page-foot`) — sur cet écran, le paradigme est respecté.
  Réserve de forme : à ≥768 px, le deuxième panneau est vide (fond clair
  sans texte) alors que la connexion étudiante y affiche son argumentaire ;
  et les textes sont durs (`Espace enseignant`, `Accès professionnel
  sécurisé`) au lieu de venir de la marque. Détail au §4.5.

### Capture 03 — `images/03-mauvais-mot-de-passe-1280.png`

![03](images/03-mauvais-mot-de-passe-1280.png)

- **Écran :** la même page, avec le bandeau rouge
  « Identifiant ou mot de passe incorrect. »
- **Essai :** `ENS-DEMO-001` + mauvais mot de passe, bouton « Se connecter ».
- **Verdict :** ✅ **Refus correct.** Message générique : il ne révèle ni
  si le compte existe, ni quel champ est faux. Conforme à la règle
  du guide d'authentification (guide 02 du dossier
  `docs/nextjs-local-guides/`).

### Capture 04 — `images/04-accueil-ens001-1280.png`

![04](images/04-accueil-ens001-1280.png)

- **Écran :** barre bleue (logo `U-connect`, `Université Abdou Moumouni`,
  bouton « Déconnexion ») ; « ESPACE ENSEIGNANT » ; « Bonjour, Moussa
  Garba » ; « Voici votre espace professionnel U-connect. » ; carte
  « Compte enseignant authentifié » avec badge vert « Session active »,
  matricule `ENS-DEMO-001`, adresse `moussa.garba@uam.test` ; encadré
  « Fondation de l'espace enseignant » ; bouton « Consulter mes
  enseignements ».
- **Essai :** connexion réussie avec `ENS-DEMO-001` / mot de passe de test
  configuré hors du dépôt.
- **Verdict :** ✅ **Connexion et redirection correctes** (`/enseignant`,
  nom et matricule affichés). ⚠️ **Mais pas notre paradigme d'écran** :
  c'est une page « bricolée » hors de la coquille étudiante — pas de
  barre du haut à 56 px, pas de pied fixe, pas de navigateur latéral,
  une grosse carte avec bordure et un encadré dans l'encadré. Voir §4.
- **Essai complémentaire (sans capture) :** actualisation de la page →
  la session reste valide, même accueil. ✅

### Capture 05 — `images/05-enseignements-ens001-1280.png`

![05](images/05-enseignements-ens001-1280.png)

- **Écran :** « Mes enseignements » ; deux cartes : **TD** — Suites et
  séries, `MAT3011 · ENSEIGNANT TD`, Groupe MPI-2, 1 étudiant ;
  **CM** — Intégrales généralisées, `MAT3012 · ENSEIGNANT CM`,
  Groupe MPI-2, 1 étudiant. Bouton « Consulter le groupe » sur chaque carte.
- **Essai :** clic sur « Consulter mes enseignements » depuis l'accueil.
- **Verdict :** ✅ **Périmètre correct côté données** : ENS-DEMO-001 ne
  voit que ses deux affectations, Groupe MPI-2. ⚠️ **Paradigme non
  respecté** : liste en cartes empilées au lieu d'un tableau sans cadre
  (§4.2). Sur ordinateur, la grille passe en 2 colonnes (`md:grid-cols-2`) :
  ici les cartes restent empilées car la fenêtre est étroite — point à
  rsolidifier dans le lot d'écran (§5).

### Capture 06 — `images/06-detail-groupe-ens001-1280.png`

![06](images/06-detail-groupe-ens001-1280.png)

- **Écran :** « Suites et séries » — `MAT3011 · Groupe MPI-2 · TD ·
  2026/2027 / S3` ; carte « Liste des étudiants — 1 inscrit(s) » ;
  tableau Matricule / Nom et prénom / Formation / Niveau ; une ligne :
  `2403101`, `Diop Aminata`, `FAST — Licence 2 MPI`, `Licence 2`.
- **Essai :** clic « Consulter le groupe » sur MAT3011.
- **Verdict :** ✅ **Données correctes** : seul l'étudiant du Groupe MPI-2
  apparaît. ⚠️ **Paradigme non respecté** : le tableau est enfermé dans
  une carte à bordure et un en-tête de carte, avec un fond d'en-tête
  inventé (`#edf2f7`) au lieu du bleu fixe des tableaux étudiants
  (`#dbe6f2`) ; pas de `TableScroller`, donc pas d'en-tête immobile (§4.3).

### Capture 07 — `images/07-enseignements-ens002-1280.png`

![07](images/07-enseignements-ens002-1280.png)

- **Écran :** « Mes enseignements » d'Aïssata Mahamadou : **TP** — Séries
  de fonctions, `MAT3013 · ENSEIGNANT TP`, Groupe MPI-2B, 1 étudiant ;
  **TD** — Mécanique du point, `PHY3011 · ENSEIGNANT TD`, Groupe MPI-2B,
  1 étudiant.
- **Essai :** déconnexion de l'enseignant 1, connexion `ENS-DEMO-002`.
- **Verdict :** ✅ **Périmètre correct** : l'enseignant 2 ne voit que le
  Groupe MPI-2B. Aucune affectation de l'enseignant 1 n'apparaît.
  ⚠️ Même réserve de paradigme que la capture 05 (§4).

### Capture 08 — `images/08-acces-croise-404-1280.png`

![08](images/08-acces-croise-404-1280.png)

- **Écran :** « 404 — This page could not be found. »
- **Essai :** sous la session de l'enseignant 2, ouvrir directement l'URL
  du détail de l'enseignant 1
  (`/enseignant/enseignements/cmxp1dc8a000ctqvwzll45wkx`).
- **Verdict :** ✅ **Refus correct côté serveur.** Aucune donnée révélée.
  Le contrôle se fait dans la fonction serveur
  (`getTeacherAssignmentStudents` filtre par `teacherId` + permission
  `STUDENT_LIST_READ`), pas seulement en masquant un lien. C'est
  exactement la règle exigée : **chaque page et chaque action vérifie
  les droits côté serveur ; un layout seul ne protège rien.**
- **Essais complémentaires (sans capture) :**
  - Session enseignant seule → `/tableau-de-bord` redirige vers la
    connexion étudiante (`/connexion`). ✅ Les deux cookies ne se
    mélangent pas (`uconnect_teacher_session` ≠ `schoolapp_student`).
  - Déconnexion de l'enseignant 1 → retour à `/enseignant/connexion` ;
    `/enseignant` ensuite → redirigé vers la connexion. ✅
  - Champs vides à la connexion enseignant → bloqués (champs `required`). ✅

### Capture 09 — `images/12bis-connexion-enseignant-375.png` (nouvelle passe)

![09](images/12bis-connexion-enseignant-375.png)

- **Écran :** la connexion enseignant en mobile 375 px : bandeau bleu,
  champs pleine largeur, bouton « Se connecter », pied visible.
- **Essai :** viewport 375 × 812, page déconnectée.
- **Verdict :** ✅ **Aucun débordement horizontal** (largeur de défilement
  = 375 = largeur d'écran, mesurée). Champs et bouton entièrement visibles.
  C'est le seul écran enseignant construit avec la coquille étudiante ;
  il est conforme sur ce point.
- **Note :** l'ancien fichier `09-connexion-enseignant-375.png` était un
  doublon de l'accueil mobile d'ENS-DEMO-002. Il est supprimé ; la vraie
  connexion mobile est la capture ci-dessus (même image que l'ancien
  `12-connexion-enseignant-375.png`, conservée comme trace).

### Capture 10 — `images/10-enseignements-ens002-375.png`

![10](images/10-enseignements-ens002-375.png)

- **Écran :** « Mes enseignements » de l'enseignant 2 en mobile 375 px :
  les deux cartes empilées pleine largeur.
- **Essai :** viewport 375 × 812, session ENS-DEMO-002.
- **Verdict :** ✅ **Pas de débordement horizontal.** ⚠️ Reste le problème
  de paradigme : des cartes à bordure au lieu du tableau sans cadre (§4.2).

### Capture 11 — `images/11-detail-groupe-ens002-375.png`

![11](images/11-detail-groupe-ens002-375.png)

- **Écran :** détail MAT3013 en mobile 375 px : « Séries de fonctions »,
  `MAT3013 · Groupe MPI-2B · TP · 2026/2027 / S3`, « Liste des étudiants —
  1 inscrit(s) » ; tableau Matricule / Nom et prénom / Formation, une
  ligne (`2403102`, Issoufou Ibrahim, `FAST — Lice…` coupé) ; **une barre
  de défilement horizontal est visible en bas du tableau**.
- **Essai :** viewport 375 × 812, clic sur « Consulter le groupe » (MAT3013).
- **Verdict :** ✅ **Page sans débordement** (375 = 375 mesuré) et ✅ données
  correctes (seul l'étudiant du Groupe MPI-2B). 🔴 **Mais scroll horizontal
  interdit dans notre paradigme** : le tableau a une largeur minimale
  forcée de 520 px (`min-w-[520px]`) dans un conteneur `overflow-x-auto`.
  La page ne casse pas parce que le défilement est enfermé dans la carte,
  mais **l'utilisateur doit faire défiler à gauche/droite pour lire la
  Formation et le Niveau** — c'est exactement ce que nos écrans étudiants
  interdisent. Voir §4.3 et le correctif §5.3.

---

## 3. Synthèse des verdicts

| # | Contrôle | Résultat |
|---|----------|----------|
| 1 | Build et types sur le code d'origine `31681d32` | 🔴 Échec (import faux) — §1 |
| 1b | Build, types et tests sur le nouveau commit `8f913bf8` | ✅ 96/96, `tsc` 0, build OK — §7 |
| 2 | Page `/enseignant/connexion` | ✅ après correction locale |
| 3 | Mauvais mot de passe refusé, message générique | ✅ |
| 4 | Connexion ENS-DEMO-001, accueil, actualisation | ✅ fonctionnel · ⚠️ hors paradigme |
| 5 | Enseignements ENS-DEMO-001 (Groupe MPI-2 uniquement) | ✅ données · ⚠️ hors paradigme |
| 6 | Détail de groupe ENS-DEMO-001 | ✅ données · ⚠️ hors paradigme |
| 7 | Enseignements ENS-DEMO-002 (Groupe MPI-2B uniquement) | ✅ données · ⚠️ hors paradigme |
| 8 | Accès croisé par URL directe → 404 | ✅ |
| 9 | Déconnexion + accès direct après déconnexion | ✅ |
| 10 | Cloisonnement étudiant/enseignant (cookies distincts) | ✅ |
| 11 | Mobile 375 px : connexion, liste, détail | ✅ pas de débordement de page |
| 12 | Mobile 375 px : scroll horizontal **dans** le tableau | 🔴 présent en 1ʳᵉ passe (capture 11) ; ✅ absent en 2ᵉ passe (capture 13) |
| 13 | Espace étudiant inchangé par la branche | ✅ (diff : aucun fichier étudiant) |
| 14 | Finition visuelle des tableaux enseignant (3ᵉ passe, §8) | 🔴 Non conforme : colonnes et cellules mal agencées |
| 15 | Nom et Prénom en colonnes séparées | 🔴 Une seule colonne « Nom et prénom » |
| 16 | Recherche / filtres enseignant | 🔴 Absents (aucun champ, aucun sélecteur) |

**En une phrase (1ʳᵉ passe) :** la mécanique (session, droits,
périmètres) est bonne ; le **build est cassé** (§1) et les **écrans
enseignant ne suivent pas notre paradigme** (§4).

**En une phrase (2ᵉ passe, nouveau commit) :** le build passe sans
correction locale, la coquille et les tableaux sont conformes au
paradigme — voir §7. Le §4 reste la règle, le §5 est coché au §7.3.

**En une phrase (3ᵉ passe, visuel) :** le fonctionnel du §7 reste
validé, mais la finition des tableaux **n'est pas conforme** au
paradigme du §4. Le verdict « conforme » du §7.5 est retiré pour
le visuel. Voir §8 (défauts) et §9 (corrections exigées).

**En une phrase (4ᵉ passe, revalidation) :** l'équipe dev a
corrigé les six points du §9 au commit `6e0eaa03` ; vérification
indépendante complète **conforme** : voir §10. Le rectificatif
du §8 est levé.

---

## 4. Notre paradigme d'écran — la règle à appliquer à l'espace enseignant

Relevé sur le code étudiant actuel : `src/app/(app)/layout.tsx`,
`src/app/globals.css` (2903 lignes), `src/components/table-scroller.tsx`,
`src/app/connexion/page.tsx`, les vues Notes/Absences/Sanctions.

### 4.1 La coquille : un écran = un en-tête fixe, une zone qui défile, un pied fixe

- La page elle-même **ne défile jamais** : `html`/`body` en
  `overflow: hidden`, hauteur `100dvh`. Une seule zone interne défile,
  **verticalement uniquement** (`overflow-y: auto`, `overflow-x: hidden`,
  barre de défilement masquée, inertie tactile).
- Structure type d'un écran (`src/app/(app)/layout.tsx` + `.page`) :
  - **`.topbar` — barre du haut fixe, 56 px** (`--topbar-h: 56px`),
    toujours visible, jamais dans la zone qui défile. Fond bleu
    institutionnel (`.brand-head`, `--brand: #1b4b82`, trame fixe).
    Trois zones : gauche = menu (hamburger sur mobile/tablette),
    centre = emblème + nom de l'app + nom de l'établissement
    (`BrandLogo` 26 px, nom sur 1 à 2 lignes, jamais tronqué),
    droite = cloche des notifications + avatar du profil (44 px).
  - **`.page-head` — en-tête d'écran fixe** (titre, filtres, sélecteur de
    semestre…) : hors défilement, fond blanc.
  - **Zone centrale défilante** : `.page-scroll` (listes) ou le corps
    d'un tableau `.tbl-body`. C'est la **seule** zone qui défile.
  - **`.page-foot` — pied fixe** dans le flux en bas : synthèse
    (`.notes-foot`, fond `#eef2f7`, séparateur `--border`), note légale
    (`.foot-note`, 0.6875rem, gris `#6b7b8c`), ou bouton d'action principal.
    Marge basse de sécurité : `--bottom-clear` (zone sûre + 80 px) pour ne
    jamais passer sous les boutons du navigateur mobile.
- **Largeurs :** mobile < 768 px : colonne unique, 430 px maximum,
  centrée (`max-width: 430px`). Tablette ≥ 768 px : pleine largeur,
  contenu limité à `--content-max: 1200px`, centré, marges latérales
  `--page-pad: clamp(16px, 3vw, 32px)`. Ordinateur ≥ 1024 px : menu
  latéral permanent de `--sidebar-w: 288px` à gauche (fond bleu,
  marque en tête, hamburger et marque centrale masqués), barre du haut
  de 56 px conservée à droite, contenu à droite du menu.
- **Les pop-ups** (fenêtre Justifier, etc.) suivent le même patron partout :
  feuille descendant du haut sur mobile, fenêtre centrée de 520 px dès
  ≥ 768 px, en-tête fixe, formulaire défilant, pied fixe avec le bouton
  pleine largeur. Jamais de fenêtre inventée par écran.

> **Écart enseignant à la 1ʳᵉ passe :** pas de coquille du tout. Chaque page
> enseignant est une page libre : `min-h-screen` + conteneur centré
> `max-w-6xl` inventé, en-tête maison différente à chaque page
> (accueil : barre avec logo 42 px et bouton Déconnexion ; liste et
> détail : aucun en-tête, juste un lien « retour »). Il faut un layout
> enseignant unique, sur le même patron que `(app)/layout.tsx` :
> barre du haut 56 px (marque + nom de l'enseignant/avatar +
> déconnexion), menu latéral dès 1024 px, pied fixe.
>
> **État à la 2ᵉ passe (`8f913bf8`) : ✅ corrigé.** Coquille commune
> `teacher-app-shell.tsx` (`.phone.app-shell`, `.topbar.brand-head`,
> `.app-sidebar`, `.app-main`), menu mobile et latéral, pied fixe.
> Voir captures `04bis`, `05bis`, `06bis` (§7).

### 4.2 Pas de cartes-cadres : les listes sont des tableaux sans cadre

- **Règle : pas de boîtes empilées.** Sur les écrans étudiants, une liste
  de données = **un tableau pleine largeur, sans cadre extérieur** :
  fond blanc, lignes séparées par un simple filet bas
  (`border-bottom: 1px solid var(--border)`), alternance de fond très
  discrète (blanc / `#faf9f6`), en-tête de tableau fixe bleu clair
  (`#dbe6f2`, texte `#1c3552`). La page est le tableau ; il n'y a pas de
  « carte » autour, pas d'ombre, pas de coin arrondi sur la liste.
- Les seuls endroits où une carte blanche existe : **l'écran de
  connexion** (exception voulue et documentée dans le CSS : « La carte
  blanche est l'exception voulue à la règle sans carte ») et les
  **tuiles du tableau de bord étudiant** (accès rapides, pas des données).
  Une liste de données n'est jamais rendue en cartes.
- **`.card` existe mais est sobre** : fond blanc, bordure 1 px `--border`,
  rayon 10 px (12 px dès 768 px), ombre quasi nulle. Elle sert aux panneaux
  ponctuels, jamais à empiler les lignes d'une liste.

> **Écart enseignant à la 1ʳᵉ passe :** « Mes enseignements » rend chaque
> affectation en **carte à bordure avec encadré intérieur** (badge +
> grille 2 colonnes + bouton pleine largeur), l'accueil empile une carte
> dans une carte (carte « Compte authentifié » contenant un encadré
> « Fondation… » à fond `#faf9f6`), et l'état vide est aussi une carte.
> À remplacer par un tableau sans cadre : colonnes
> **Modalité · Matière (code + intitulé) · Groupe · Étudiants · Action**,
> sur le patron Notes/Absences, avec pied fixe de synthèse si besoin
> (ex. nombre d'affectations).
>
> **État à la 2ᵉ passe : ✅ corrigé.** Tableau pleine largeur
> Modalité · Matière · Groupe · Étud. · Action, pied `2 affectation(s)`.
> Voir capture `05bis`.

### 4.3 Les tableaux : largeur 100 %, jamais de scroll horizontal

C'est la règle la plus importante de nos écrans, et celle que l'écran
enseignant casse aujourd'hui (capture 11).

- **Le tableau fait toujours 100 % de la largeur.** Aucune largeur
  minimale (`min-width`) sur un tableau, aucun conteneur
  `overflow-x: auto`. Le défilement horizontal est **interdit** :
  sur mobile, seul le défilement vertical existe.
- **Comment on fait, concrètement :**
  1. `table-layout: fixed` + `width: 100%` + un `<colgroup>` qui fixe la
     part de chaque colonne en % (`TableScroller`, `cols={[...]}`).
     Exemples étudiants réels :
     - Notes LMD mobile : `["27%","0px","9%","9%","10%","10%","10%","12%","0px","13%"]`
     - Absences LMD mobile : `["34%","0px","12%","20%","14%","0px","20%"]`
  2. **Colonnes ajoutées sur grand écran = `0px` sur mobile.** La colonne
     existe dans le tableau (`visibility: hidden`, contenu `display: none`,
     largeur `0px` via le colgroup) : elle ne décale rien sur mobile et
     apparaît en vraie colonne dès 768 px. C'est la méthode « présente
     mais invisible ». Les libellés longs d'ordinateur (`lbl-l`) sont
     masqués sur mobile au profit des libellés courts (`lbl-s`).
  3. **Le texte passe à la ligne, il n'est jamais coupé ni caché** :
     `white-space: normal`, `overflow-wrap: break-word` sur les cellules
     de texte (matière, objet). Un nom de matière long revient à la ligne
     dans sa colonne (preuve validée : « Intégrales généralisées » entier
     sur deux lignes). Les en-têtes de colonnes restent sur une ligne
     (`white-space: nowrap`) avec une taille adaptée pour tenir dès 320 px.
  4. **En-tête immobile :** l'en-tête du tableau est un **frère** de la zone
     qui défile (`TableScroller` : `.tbl-head` fixe au-dessus de
     `.tbl-body` qui défile verticalement). Aucun rebond ne peut déplacer
     les libellés de colonnes. Dégradé discret en bas quand il reste des
     lignes cachées (`.tbl-fade`).
  5. **Flèches de détail :** quand une ligne se déplie, la flèche est en
     haut à droite de la cellule principale (32 × 32 px), jamais dans une
     colonne séparée sur mobile ; le détail ouvert occupe toute la largeur.

> **Écart enseignant à la 1ʳᵉ passe :** le détail de groupe utilise un tableau
> classique `w-full min-w-[520px]` dans un `overflow-x-auto`, enfermé
> dans une carte (`card mt-6 overflow-hidden`) avec un en-tête de carte
> « Liste des étudiants ». Résultat capture 11 : à 375 px, l'utilisateur
> doit faire défiler horizontalement pour voir Formation et Niveau.
> **Correctif exigé (§5.3) :** tableau `TableScroller` à 4 colonnes en %
> qui tiennent à 375 px (ex. Matricule 22 % · Nom et prénom 38 % ·
> Formation 25 % · Niveau 15 %), nom et formation qui passent à la ligne,
> aucune largeur minimale, en-tête bleu fixe `#dbe6f2`, lignes sans cadre.
>
> **État à la 2ᵉ passe : ✅ pour le scroll horizontal, 🔴 pour la
> finition (3ᵉ passe, §8).** Aucun conteneur `overflow-x: auto`
> débordant trouvé à 375 px ; Formation et Niveau lisibles en entier,
> texte à la ligne. Voir capture `13`.
> Mais le tableau reste mal tracé : Nom et Prénom fusionnés en une
> colonne, styles en ligne qui écrasent la classe `notes-table`,
> double zone de défilement (`.page-scroll` + `.tbl-body`), aucune
> colonne secondaire à `0px` sur mobile. Correctif complet au §9.
> Référence à suivre : captures étudiantes `REF-01` (375 px) et
> `REF-02` (1440 px) — en-tête fixe, colonnes séparées par des filets
> verticaux, cellules alignées, pied de synthèse.

### 4.4 En-têtes et pieds d'écran : mêmes rôles, mêmes places

- **En-tête institutionnel (`.brand-head`) :** bleu fixe `--brand`
  (`#1b4b82`), trame discrète en fond (aucune photo externe), décor
  en cercles à droite. Il porte **toujours** : emblème de la marque
  (`BrandLogo`, taille adaptative : 26 px en barre du haut, 54 px mobile /
  88 px ordinateur sur la connexion), nom de l'application
  (`brand.appName`, jamais « SchoolApp » en dur), nom de l'établissement
  (`brand.schoolName` / `schoolFullName`). **Les couleurs ne viennent
  jamais de la configuration** : seul le texte de la marque est lu
  (`src/lib/brand.ts`).
- **En-tête d'écran (`.page-head`, blanc, fixe) :** sur chaque écran de
  données, dans cet ordre : fil d'Ariane ou retour (petit, en haut),
  surtitre `.eyebrow` (0.6875rem, capitales, gris), titre `.page-title`
  (1.25rem mobile → 1.5rem tablette → 1.75rem ordinateur), sous-titre
  `.muted` si besoin, puis les réglages de l'écran (sélecteur, filtres).
- **Pied d'écran (`.page-foot`, fixe) :** synthèse chiffrée ou note
  légale ou action principale — toujours en bas, toujours visible,
  jamais noyé dans le défilement. Sur la connexion : mention de
  confidentialité + `Nom de l'établissement © année`, centrés.

> **Écarts enseignants à la 1ʳᵉ passe :**
> - Accueil : en-tête maison (`min-h-16`, logo 42 px, bouton
>   « Déconnexion » bordé blanc) qui ne ressemble ni à la `.topbar`
>   étudiante ni à une barre d'écran ; **aucun pied fixe**.
> - Liste des enseignements et détail de groupe : **aucun en-tête
>   institutionnel**, juste un lien « retour » et des titres en page ;
>   **aucun pied fixe** ; la mention « données fictives » est un petit
>   texte gris en bas de page, pas un pied d'écran.
> - Connexion enseignant : ✅ conforme (même patron que la connexion
>   étudiante), sauf deux textes en dur au lieu de la marque
>   (« Espace enseignant », « Accès professionnel sécurisé ») et le
>   panneau droit vide sur grand écran.
>
> **État à la 2ᵉ passe :** coquille commune avec barre du haut, nom et
> matricule de l'enseignant, avatar, déconnexion, pied fixe séparé par
> écran (synthèse ou note). La connexion reprend la marque institutionnelle
> (« Accès unifié pour les étudiants, enseignants et la scolarité » au lieu
> de « Accès professionnel sécurisé ») et le panneau droit est rempli.
> Voir captures `02bis`, `04bis`, `05bis`, `06bis`.

### 4.5 Responsive : mobile d'abord, < 768 px strictement figé

- **Points de rupture (jetons uniques `--bp-*` dans `:root`) :**
  mobile < 768 px · tablette 768–1023 px · ordinateur ≥ 1024 px ·
  large ≥ 1440 px. Le CSS des grandes tailles est **uniquement** en
  `@media (min-width: …)` : en dessous de 768 px, le rendu ne change
  jamais. Aucun JavaScript de mise en page (seul le déplier/replier des
  lignes est permis).
- **À chaque palier, seuls changent :** la largeur du conteneur, les
  marges, la taille des titres, l'apparition du menu latéral (≥ 1024 px),
  l'apparition des colonnes réservées (0 px → vraies largeurs), les
  libellés courts → longs, les pop-ups feuille → fenêtre centrée 520 px.
  Les lignes et leur contenu restent identiques entre mobile et ordinateur.
- **Tactile :** zones d'appui ≥ 44 px partout (`--tap-min: 44px`) : champs
  44 px (46 px dès 768 px), boutons 46–50 px, lignes de menu 44 px,
  bouton « Voir » du mot de passe 40 px (44 px au tactile ≥ 768 px).

> **Écart enseignant à la 1ʳᵉ passe :** les pages enseignement inventent leurs
> propres paliers (`sm:`, `md:grid-cols-2`, `max-w-6xl` = 1152 px) au lieu
> des jetons du projet (1200 px, 768/1024). Le détail de groupe n'a
> aucune adaptation mobile (d'où le scroll horizontal, capture 11).
> Il faut repartir des classes et jetons existants (`.page`, `.tbl`,
> `--content-max`, `--page-pad`, `--tap-min`) — **aucune nouvelle valeur**.
>
> **État à la 2ᵉ passe :** la coquille réutilise les classes du projet
> (`.phone.app-shell`, `.topbar`, `.app-sidebar`) ; le menu latéral
> apparaît sur grand écran. À surveiller dans les lots suivants : la
> coquille garde quelques classes utilitaires (`sm:`, `lg:`) — à aligner
> sur les jetons si un écart visuel est constaté à 768/1024 px.

### 4.6 Couleurs, textes, densités (à ne pas réinventer)

- **Couleurs fixes du projet** (`:root`, jamais lues depuis la configuration) :
  `--brand: #1b4b82`, `--brand-dark: #133761`, fond de page `#f3f5f8`,
  bordures `--border: #d6dde6`, en-tête de tableau `#dbe6f2`,
  texte d'en-tête de tableau `#1c3552`, lignes alternées blanc / `#faf9f6`,
  erreur fond `#fce8e6` / texte `#9b221a`. Les badges d'état réutilisent
  les classes existantes (`badge-green/-amber/-red/-grey`).
- **Typographie :** titres et corps de tableau en `clamp()` fluide
  (ex. cellules `clamp(0.6875rem, 3vw, 0.8125rem)`) pour tenir de 320 px
  à l'ordinateur sans seuil brutal ; chiffres en `tabular-nums`.
- **Textes profilés :** les libellés viennent des dictionnaires de
  vocabulaire (`src/lib/vocabulaire.ts`) — jamais de mot d'un autre profil
  en dur (« Génie », « Ingénieur », « Apogée », « ENSAM » interdits hors
  du dictionnaire école). Pour l'enseignant : créer l'entrée de
  vocabulaire « enseignant » si de nouveaux libellés apparaissent.

> **Écart enseignant à la 1ʳᵉ passe :** couleurs en dur inventées par écran
> (`#edf2f7` pour l'en-tête du tableau de groupe, `#faf9f6` en fond de
> carte, `#718096`, `#536579`…) et classes Tailwind ad hoc
> (`min-w-[520px]`, `max-w-6xl`, `rounded-lg`…) au lieu des classes du
> projet. À remplacer par les jetons et classes ci-dessus.
>
> **État à la 2ᵉ passe :** les couleurs en dur ont disparu des écrans vus
> (en-tête de tableau bleu clair, fond de pied clair). Les classes
> utilitaires restantes seront jugées écart par écart dans les lots suivants.

### 4.7 Règles de contrôle associées (le fond suit la forme)

- **Chaque page, action serveur et route API vérifie les droits côté
  serveur**, au plus près de la ressource (Data Access Layer) : le layout
  seul ne protège rien. L'écran enseignant le fait déjà bien
  (`requireTeacher()` sur chaque page, permission revérifiée avant la
  liste) — à conserver tel quel dans le lot d'écran.
- **Cookies asynchrones :** toujours `await cookies()` (Next.js 16.5.1,
  guides locaux `docs/nextjs-local-guides/`). Lecture en composant
  serveur ; écriture uniquement en action serveur ou route handler.
- **Un lot à la fois :** code → tests → captures → validation → commit.
  Pas de fusion sans les trois contrôles (`npm test`, `tsc`, `build`)
  relancés dans un environnement où les dépendances sont installées.

---

## 5. Ordre de correction demandé (lot « écrans enseignant »)

> **État au nouveau commit `8f913bf8` : les points 1 à 5 sont faits
> fonctionnellement par l'équipe dev et revalidés au §7. Mais la
> finition visuelle (§8) n'est pas validée : le lot écrans n'est
> **pas terminé**. Le point 6 reste la règle, avec en plus le §9.**

À faire par l'équipe dev, **étape par étape**, captures à l'appui à
chaque étape, sans toucher à l'espace étudiant ni à `< 768 px` étudiant :

1. **🔴 Débloquer le build** : corriger l'import
   (`./teacher-login-form` → `../teacher-login-form` ou déplacer le
   fichier), relancer `npx tsc --noEmit` (0 erreur) et `npm run build`
   (succès). C'est le §1 ; sans ça, rien d'autre n'est testable.
2. **Créer le layout enseignant** sur le patron `(app)/layout.tsx` :
   coquille `.phone.app-shell`, barre du haut `.topbar.brand-head` 56 px
   (hamburger + marque centrale sur mobile/tablette ; marque en tête du
   menu latéral et actions à droite dès 1024 px), zone `.app-main`,
   pied fixe. L'enseignant y voit son nom/avatar et la déconnexion.
   Les pages actuelles sont alors réduites à `.page` + `.page-head` +
   zone défilante + `.page-foot`.
3. **Refaire « Mes enseignements » en tableau sans cadre** : un seul
   tableau `.tbl`/`TableScroller` pleine largeur (colonnes Modalité ·
   Matière · Groupe · Étudiants · Action), en-tête fixe `#dbe6f2`,
   lignes à filet bas, état vide en ligne du tableau (pas en carte),
   pied de synthèse si besoin. Supprimer les cartes et leurs encadrés.
4. **Refaire le détail de groupe selon §4.3** : `TableScroller` 4 colonnes
   en % adaptées au mobile, nom et formation qui passent à la ligne,
   **supprimer `min-w-[520px]` et `overflow-x-auto`**. Preuve exigée :
   capture 375 px sans barre de défilement horizontal et formation lisible
   en entier (même patron que la capture 11 actuelle, corrigée).
   **Rectificatif de la 3ᵉ passe :** en plus, **Nom et Prénom en deux
   colonnes séparées** (au lieu d'une seule « Nom et prénom »), tracé
   des colonnes comme l'espace étudiant, et barre de recherche (§8/§9).
5. **Aligner la connexion enseignant** : textes de la marque au lieu des
   textes en dur, panneau droit ≥ 768 px comme la connexion étudiante,
   pied inchangé. (Écran déjà conforme dans sa structure.)
6. **Contrôles à chaque étape :** `npm test` (96/96 attendu, espace
   étudiant inchangé), `npx tsc --noEmit` (0), `npm run build` (succès),
   captures ordinateur **et** 375 px de chaque écran touché, preuve
   « aucun scroll horizontal » (largeur de défilement = largeur d'écran,
   et tableau lisible sans faire glisser), puis validation avant commit.
   Ne pas pousser sur `main` sans validation explicite.

---

## 6. Ce que la vérification n'a pas fait

- Aucune modification du code de la branche `feat/teacher-space-foundations`
  (la copie de test `/tmp/teacher-check` suit le commit distant, sans
  changement local à la 2ᵉ passe).
- L'espace étudiant n'a été ni modifié ni re-testé en entier : seule
  l'absence de diff sur ses fichiers a été vérifiée, plus la redirection
  `/tableau-de-bord` sous session enseignant.
- Les contrats ENS-03 et ENS-05-A (données/API de la plateforme centrale
  .NET) n'ont pas été vérifiés : aucun endpoint central n'existe encore ;
  les données vérifiées sont les données locales de démonstration du seed.
  L'adaptateur `TeacherAdapter` et son refus en production ont été lus
  dans le code, pas testés contre une API réelle.

---

## 7. Revalidation au nouveau commit `8f913bf8` (2ᵉ passe)

**Branche :** `feat/teacher-space-foundations` @ `8f913bf8` — 39 commits
d'avance sur `main`, 1 de retard (ce dossier). Copie de test `/tmp/teacher-check`
(aucune correction locale), base `/tmp/teacher-test2.db`,
`PROFIL_ETABLISSEMENT=UNIVERSITE_LMD`, seed relancé, navigateur cloud.

### 7.1 Contrôles automatisés (code tel quel)

| Contrôle | Résultat |
|---|---|
| `npm test` | ✅ **96/96** (3 fichiers) |
| `npx tsc --noEmit` | ✅ **0 erreur** |
| `npm run build` | ✅ **succès** (les routes `/enseignant`, `/enseignant/connexion`, `/enseignant/enseignements`, `/enseignant/enseignements/[assignmentId]` sont dans le build ; l'import du §1 est corrigé dans la branche : `../teacher-login-form`) |
| Diff avec `main` | ✅ aucun fichier de l'espace étudiant ni le CSS global ; seuls le schéma Prisma et le seed sont partagés |

Aucun test automatisé enseignant dans la branche : les 96 tests restent
ceux de l'espace étudiant.

### 7.2 Parcours navigateur (vérifié)

- **Connexion :** page `/enseignant/connexion` en 200 sans correction locale.
  Champs vides bloqués, mauvais mot de passe → « Identifiant ou mot de
  passe incorrect. » (capture `03bis`).
- **ENS-DEMO-001 :** accueil « Bonjour, Moussa Garba » dans la nouvelle
  coquille (capture `04bis`) ; « Mes enseignements » en tableau
  Modalité · Matière · Groupe · Étud. · Action (capture `05bis`) :
  MAT3011 TD et MAT3012 CM, Groupe MPI-2 uniquement.
- **Détail de groupe :** tableau Matricule · Nom et prénom · Formation ·
  Niveau, un seul étudiant du groupe (captures `06bis`, `13`).
  ⚠️ Jugement visuel de la 3ᵉ passe (§8) : Nom et Prénom doivent être
  en **deux colonnes séparées** ; la finition actuelle est non conforme.
- **ENS-DEMO-002 :** MAT3013 TP et PHY3011 TD, Groupe MPI-2B uniquement
  (capture `07bis`).
- **Accès croisé :** sous la session de l'enseignant 2, l'URL du détail
  de l'enseignant 1 → **404**, aucune donnée (capture `08bis`).
- **Déconnexion :** retour à la connexion ; accès direct `/enseignant`
  ensuite → redirigé vers la connexion. ✅
- **Cloisonnement :** session enseignant seule → `/tableau-de-bord`
  redirige vers `/connexion` étudiante. ✅
- **Mobile 375 px :** connexion (`12bis`), liste, accueil et détail sans
  débordement de page (largeur de défilement = 375 mesurée) et **sans
  scroll horizontal dans le tableau** : aucun conteneur `overflow-x: auto`
  débordant à 375 px ; Formation et Niveau lisibles en entier, texte à la
  ligne (capture `13`). Le défaut de la capture 11 est corrigé.

### 7.3 État du §5

| Point du §5 | État |
|---|---|
| 1. Débloquer le build (import) | ✅ fait dans la branche, revalidé |
| 2. Layout enseignant (coquille) | ✅ fait : barre du haut, menu mobile, menu latéral, pied fixe (captures `04bis`–`06bis`) |
| 3. « Mes enseignements » en tableau | ✅ fait en structure (capture `05bis`) ; ⚠️ finition et recherche/filtres au §8/§9 |
| 4. Détail de groupe sans scroll horizontal | ✅ sans scroll horizontal (captures `06bis`, `13`) ; 🔴 Nom/Prénom séparés, tracé des colonnes et recherche au §8/§9 |
| 5. Connexion alignée sur la marque | ✅ fait (capture `02bis`) |
| 6. Contrôles à chaque étape | ✅ tests/`tsc`/`build` + captures 1280 et 375 de cette passe |

### 7.4 Ce qui reste ouvert (pas des défauts du lot ENS-05)

- **Données réelles :** les comptes et affectations vérifiés sont les
  données fictives locales du seed. En production, l'adaptateur local est
  refusé tant que l'adaptateur HTTP central n'existe pas (lu dans le code,
  non testé contre une API réelle).
- **ENS-06 (workflow des notes) :** conception documentée seulement.
  Transmission, validation et publication restent trois états distincts
  à ne pas confondre ; les notes ne seront visibles aux étudiants
  qu'après l'état `PUBLISHED`. Lot suivant, à vérifier quand il sera codé.
- **Tests automatisés enseignant :** toujours absents. La couverture
  reste manuelle (navigateur) pour ce lot.
- **Finition visuelle et recherche/filtres :** voir §8. Ce point
  **bloque la validation du lot écrans**, contrairement aux trois
  points ci-dessus qui relèvent des lots suivants (API centrale,
  ENS-06, tests automatisés).

### 7.5 Verdict de la revalidation

Le lot ENS-04/ENS-05 corrigé est **conforme fonctionnellement** : build
sain, session et droits côté serveur, périmètres par enseignant, mobile
sans scroll horizontal. Aucun défaut bloquant fonctionnel sur ce commit.

**Rectificatif (3ᵉ passe) :** ce verdict ne vaut **pas** pour la
finition visuelle. Les tableaux enseignant ne sont pas au niveau des
tableaux étudiants (captures `REF-01`/`REF-02`) : voir §8. Le lot
écrans est donc **non terminé** tant que le §9 n'est pas fait et
> **🔴 puis ✅ Rectificatif levé (4ᵉ passe, §10) :** l'équipe dev a
> corrigé les six points sur la branche `feat/teacher-space-
> foundations` (commit `6e0eaa03`). La vérification indépendante
> (tests, build, captures 1280/375 px, en-tête fixe mesuré au
> défilement, recherche, filtre, accès croisé 404) les valide :
> voir §10. Le verdict « conforme » du §7.5 redevient vrai,
> visuel compris.

revalidé. La fusion sur `main` reste une décision du coordinateur
et de l'équipe dev (la branche a 1 commit de retard = ce dossier).

---

## 8. 🔴 Finition visuelle des tableaux enseignant (3ᵉ passe)

**Ce qui a été relu :** les captures enseignant `05bis` (liste,
1280 px), `06bis` (détail, 1280 px), `13` (détail, 375 px) et
`10-enseignements-ens002-375.png` (liste, 375 px), face au code et
face aux captures étudiantes de référence `REF-01` (Notes LMD,
375 px) et `REF-02` (Notes école, 1440 px), ainsi que le CSS réel
`src/app/globals.css` (`.tbl`, `.tbl-head`, `.tbl-body`,
`.notes-table`) et les vues étudiantes
(`notes-modules-view.tsx`, `absences-lmd-view.tsx`).

**Réponse directe à la question « est-ce que c'était déjà précisé ? » :**
Non, pas avec ce niveau de détail. Le §4.3 exigeait largeur 100 %,
`TableScroller`, colonnes en %, en-tête immobile et aucun scroll
horizontal. Il ne disait pas explicitement : Nom et Prénom en deux
colonnes, suppression des styles en ligne, une seule zone de
défilement, ni barre de recherche. C'est corrigé ici : les §8 et §9
donnent la règle complète, chiffrée, et les preuves exigées.

### 8.1 Ce que font bien les tableaux étudiants (la référence)

![REF-01 Notes étudiant 375](images/REF-01-notes-etudiant-375.png)

![REF-02 Notes étudiant 1440](images/REF-02-notes-etudiant-1440.png)


Sur le code réel (`notes-modules-view.tsx`, `absences-lmd-view.tsx`,
`globals.css`) :

- **Une seule zone de défilement.** Le tableau est porté par
  `.tbl` (flex column, `min-height: 0`) : `.tbl-head` fixe en haut,
  `.tbl-body` qui est la **seule** zone `overflow-y: auto` /
  `overflow-x: hidden`. L'en-tête du tableau est un **frère** du
  scroller : quand on fait défiler les lignes, les libellés de
  colonnes ne bougent pas. C'est le patron de `TableScroller`.
- **Colonnes bien tracées.** `table-layout: fixed`, `width: 100 %`,
  `<colgroup>` en % identiques en-tête et corps (ex. Notes LMD
  `["27%","0px","9%","9%","10%","10%","10%","12%","0px","13%"]`,
  Absences LMD `["34%","0px","12%","20%","14%","0px","20%"]`). Chaque
  colonne est séparée par un filet vertical fin
  (`box-shadow: inset 1px 0 0` sur toutes les cellules sauf la
  première, classe `.col-module` pour la colonne texte de gauche).
  L'en-tête est bleu fixe `#dbe6f2`, texte `#1c3552`, sur une ligne
  (`white-space: nowrap`), jamais tronqué.
- **Cellules bien agencées.** `.notes-table td` : padding 8px 2px,
  `font-size: clamp(0.75rem, 3.1vw, 0.8125rem)`, chiffres en
  `tabular-nums`, lignes de 56 px minimum, alternance blanc /
  `#faf9f6`. La colonne texte (`.col-module`) est alignée à gauche,
  `vertical-align: top`, et le texte passe à la ligne proprement
  (`white-space: normal`, `overflow-wrap: break-word`) : voir
  « Intégrales généralisées » entier sur deux lignes, REF-01.
- **Code et intitulé séparés.** En-tête « Code » et « Module » en
  deux colonnes distinctes sur ordinateur (`.col-code` /
  `.col-matiere`), libellés courts sur mobile (`lbl-s` : « CC »,
  « Ord. ») et longs sur ordinateur (`lbl-l` : « Contrôle continu »,
  « Ordinaire »). Les colonnes ajoutées sur grand écran valent
  `0px` sur mobile (méthode « présente mais invisible »).
- **Réglage dans l'en-tête fixe.** Sélecteur de semestre (Notes) ou
  bouton de filtre (Absences LMD, zone tactile 44 px, menu déroulant
  clavier Échap) dans `.page-head` / `.notes-toolbar`, **hors** de la
  zone qui défile. Sur ordinateur, le menu latéral de 288 px reste
  visible à gauche et le contenu se décale à droite (REF-02).

### 8.2 Défauts constatés côté enseignant

Preuves : captures citées entre parenthèses ; code lu dans
`/tmp/teacher-check` au commit `8f913bf8`
(`src/app/enseignant/enseignements/page.tsx`,
`src/app/enseignant/enseignements/[assignmentId]/page.tsx`).

**D1 — Nom et Prénom dans une seule colonne. 🔴**
- Capture `13` (375 px) et `06bis` (1280 px) : en-tête unique
  « Nom et prénom », cellule « Issoufou Ibrahim » / « Diop Aminata ».
- Code : `head={<tr><th>Matricule</th><th>Nom et prénom</th>…}`
  et cellule unique `{student.lastName} {student.firstName}`
  (4 colonnes `22% · 38% · 25% · 15%`).
- Exigence : **deux colonnes séparées**, Nom (ordre alphabétique,
  tri actuel `lastName asc, firstName asc` à conserver) puis Prénom.
  Les données existent déjà séparément (`firstName`, `lastName`
  sélectionnés par `teacher-assignments.ts:67`) : c'est un changement
  d'affichage, pas de données.

**D2 — Double zone de défilement. 🔴**
- Code : les deux pages enveloppent le tableau dans
  `<div className="page-scroll flex flex-col">` **puis**
  `TableScroller` (qui a déjà sa propre zone `.tbl-body`).
- `.page-scroll` est `overflow-y: auto`, `.tbl-body` aussi : au
  doigt, deux zones peuvent se disputer le geste et l'en-tête du
  tableau n'est pas garanti immobile pendant le défilement.
- Exigence : **une seule zone**, le corps du tableau (patron
  étudiant : `.page` > `.page-head` fixe + tableau `.tbl` qui prend
  le reste + `.page-foot` fixe). Supprimer l'enveloppe `.page-scroll`
  autour de `TableScroller` sur les deux écrans.

**D3 — Styles en ligne qui écrasent la classe du tableau. 🔴**
- Code : presque chaque cellule porte un `style={{…}}` en dur
  (`whiteSpace:"normal"`, `overflowWrap:"break-word"`,
  `overflowWrap:"anywhere"` sur le matricule, `textAlign:"left"`),
  qui court-circuite `.notes-table` et `.col-module`.
- Résultat visible : agencement irrégulier, hauteurs de lignes
  inégales, « FAST — Licence 2 MPI » et « Licence 2 » cassés en
  deux lignes courtes (capture `13`), matricule qui peut se couper
  n'importe où (`anywhere`).
- Exigence : **aucun style en ligne** sur les cellules. Réutiliser
  les classes projet : `.num` (centré, `tabular-nums`) pour
  Matricule et compteurs, `.col-module` (gauche, retour à la ligne
  propre) pour Nom, Prénom, Formation, Niveau, Matière. Si un cas
  ne passe pas, c'est le patron CSS ou les % de colonnes qu'il faut
  ajuster, pas un style par cellule.

**D4 — Colonnes sans le patron 0px / libellés courts-long. ⚠️**
- Code : largeurs fixes uniques, mêmes valeurs mobile et
  ordinateur (`14/34/20/12/20` pour la liste, `22/38/25/15` pour
  le détail). Aucune colonne à `0px` sur mobile, aucun couple
  `lbl-s`/`lbl-l` (l'en-tête « Étud. » est tronqué sur les deux
  formats).
- Sur ordinateur (capture `05bis`), les 5 colonnes sont écrasées
  dans la moitié droite de l'écran au lieu d'exploiter la largeur
  disponible avec de vraies colonnes.
- Exigence : suivre §4.3 point 2 : colonnes secondaires à `0px`
  sur mobile qui apparaissent dès 768 px, libellés courts sur
  mobile et longs sur ordinateur. Ordre de grandeur à valider par
  captures : liste — Modalité · **Code** · Matière · Groupe ·
  Étudiants · Action (Code `0px` sur mobile, comme Notes) ;
  détail — Matricule · Nom · Prénom · Formation · Niveau
  (une colonne peut passer à `0px` sur mobile si la capture 375 px
  l'exige, avec retour à la ligne propre sur les autres).

**D5 — Aucune recherche, aucun filtre. 🔴**
- Code : recherche sur `src/app/enseignant/` pour
  `Rechercher`, `<select`, `filtre`, `filter`, `search` : **aucun
  résultat** hors le formulaire de connexion. L'en-tête fixe ne
  contient que le titre ; le pied affiche « Liste filtrée côté
  serveur… » mais il n'y a aucun réglage pour l'enseignant.
- Exigence du coordinateur : **barre de recherche** sur l'écran
  détail (« Rechercher un étudiant » : matricule, nom ou prénom,
  correspondance insensible à la casse et aux accents) et, sur la
  liste, sélecteurs utiles dans l'en-tête fixe (ex. modalité
  Toutes/CM/TD/TP, groupe), sur le patron étudiant (bouton 44 px +
  menu déroulant, Absences LMD) ou champ pleine largeur sur mobile.
  Le filtrage se fait dans son périmètre autorisé uniquement
  (session + affectation + `STUDENT_LIST_READ`) : filtrer ne doit
  jamais élargir les droits. État vide explicite (« Aucun étudiant
  pour cette recherche ») en ligne du tableau, pied qui compte le
  résultat affiché (« X étudiant(s) sur Y »).

**D6 — Action « Ouvrir » trop petite et sans retour visuel. ⚠️**
- Capture `10-…-375.png` : lien « Ouvrir » souligné, zone tactile
  inférieure au minimum projet (code : `min-h-9` = 36 px).
- Exigence : zone d'appui ≥ 44 px (`--tap-min`), libellé clair
  (« Voir le groupe » ou bouton), focus visible au clavier sur le
  même patron que les liens étudiants.

**Points conformes à conserver (ne pas régresser) :** en-tête bleu
`#dbe6f2` au premier plan, absence de scroll horizontal à 375 px,
périmètres par enseignant, 404 sur accès croisé, pied fixe avec
compteur, coquille commune (barre du haut, menu mobile, menu
latéral, déconnexion).

---

## 9. Ordre de correction exigé (lot « finition des tableaux »)

À faire par l'équipe dev, **étape par étape**, captures à l'appui,
sans toucher à l'espace étudiant ni au mobile étudiant < 768 px.
Le lot n'est validé qu'après revalidation indépendante des preuves
ci-dessous.

1. **Séparer Nom et Prénom.** Détail de groupe : colonnes
   Matricule · **Nom** · **Prénom** · Formation · Niveau, sur
   `TableScroller` + `.notes-table`, sans aucun style en ligne
   (classes `.num` / `.col-module`). Conserver le tri Nom puis
   Prénom. Preuve : captures 1280 px et 375 px, Nom et Prénom
   chacune dans sa colonne, en-tête fixe pendant le défilement.
2. **Une seule zone de défilement.** Retirer l'enveloppe
   `.page-scroll` autour des deux tableaux ; le corps du tableau
   est la seule zone qui défile verticalement. Preuve : capture
   avec liste longue (groupe de démonstration élargi si besoin)
   montrant l'en-tête immobile et le dégradé de bas.
3. **Appliquer le patron colonnes étudiant.** Liste : Code et
   Matière en deux colonnes sur ordinateur, Code à `0px` sur
   mobile ; libellés `lbl-s`/`lbl-l` (« Étud. » → « Étudiants »).
   Même logique sur le détail si une colonne doit se retirer sur
   mobile. Preuve : captures mobile et ordinateur côte à côte,
   aucune colonne tronquée, aucun libellé coupé.
4. **Ajouter la recherche et les filtres.**
   - Écran détail : champ « Rechercher un étudiant » (matricule,
     nom, prénom ; insensible casse/accents), 44 px minimum, dans
     l'en-tête fixe ; résultat vide explicite ; compteur
     « X sur Y étudiant(s) » dans le pied.
   - Écran liste : sélecteur de modalité (Toutes/CM/TD/TP) dans
     l'en-tête fixe, patron Absences LMD (bouton 44 px, menu,
     Échap pour fermer).
   - Le filtrage reste **dans le périmètre serveur** (session,
     affectation, `STUDENT_LIST_READ`) : aucun élargissement de
     droits. Preuve : captures avec recherche qui trouve et qui ne
     trouve pas, accès croisé toujours en 404.
5. **Aligner les cellules.** Supprimer tous les `style={{…}}` de
   cellules ; hauteurs de lignes et alternance comme
   `.notes-table` ; texte long en retour à la ligne propre
   (jamais coupé au milieu d'un mot, jamais en `anywhere`).
   Preuve : capture 375 px lisible sans faire glisser, formation
   entière visible.
6. **Zone tactile de l'action.** « Ouvrir » / « Voir le groupe »
   en zone ≥ 44 px, focus clavier visible. Preuve : capture mobile.
7. **Contrôles de l'étape :** `npm test` (96/96 attendu),
   `npx tsc --noEmit` (0), `npm run build` (succès), captures
   ordinateur **et** 375 px de chaque écran, mesures « aucun scroll
   horizontal » (largeur de défilement = largeur d'écran) **et**
   « en-tête immobile pendant le défilement », puis revalidation
   par l'équipe de vérification avant tout commit de validation.
   Ne pas pousser sur `main` sans validation explicite.

**Critère de fin du lot :** les tableaux enseignant ont la même
finition que les tableaux étudiants (captures `REF-01`/`REF-02`) :
colonnes bien tracées et séparées, cellules bien agencées,
en-tête bien fixe au défilement, bas de tableau (pied) correct,
recherche et filtres présents, lisibles sur ordinateur comme sur
téléphone.

---

## 10. ✅ Revalidation de la finition des tableaux (4ᵉ passe)

**Commit vérifié :** `6e0eaa03` de la branche
`feat/teacher-space-foundations` (HEAD distant identique au HEAD
annoncé). **Note de l'équipe dev honnête :** elle n'a ni testé ni
fait de captures — c'est cette passe qui les a produites.
Méthode : copie détachée `/tmp/teacher-check3`, base
`/tmp/teacher-test3.db` (seed UAM), navigateur 1280 px et 375 px.
Aucun fichier du code vérifié n'a été modifié.

**Contrôles :** `npm test` 96/96, `npx tsc --noEmit` exit 0,
`npm run build` succès (routes `/enseignant*` présentes).
Diff `8f913bf8..6e0eaa03` : 5 fichiers (les 2 pages, les 2 nouveaux
fichiers tableaux, le document ENS-05-C). Aucun fichier étudiant
touché : l'espace étudiant est inchangé.

### 10.1 Le §9 point par point

| Point du §9 | Verdict | Preuve |
|---|---|---|
| 1. Nom / Prénom séparés | ✅ | Détail 1280 : colonnes `Matricule · Nom · Prénom · Formation · Niveau` (149/179/179/308/179 px), ligne `2403101 · Diop · Aminata · FAST — Licence 2 MPI · Licence 2`. Capture `15bis`. |
| 2. Une seule zone de défilement | ✅ | Enveloppes `.page-scroll` supprimées des deux pages. Mesure DOM : **une seule** zone `overflow-y: auto` (`.tbl-body`) sur chaque écran. |
| 3. Patron colonnes étudiant | ✅ | Liste : `Code` à `0px` sur mobile, visible dès 768 px (99 px à 1280) ; libellés « Étud. » (mobile) / « Étudiants » (ordinateur). Détail : `Niveau` à `0px` sur mobile, « Mat. » en libellé court. Captures `14bis`, `15bis`, `17`, `18`. |
| 4a. Recherche étudiant | ✅ | Champ `Rechercher un étudiant` hauteur **44 px**, dans l'en-tête fixe. `aminata` → 1 ligne ; `ZZZ` → « Aucun étudiant pour cette recherche. », pied « 0 sur 1 ». ENS-DEMO-002 : `issoufou` et `2403102` trouvent. Normalisation NFD (accents/casse) relue dans le code. Capture `21`. |
| 4b. Filtre modalité | ✅ | Sélecteur natif 44 px « Toutes les modalités / CM / TD / TP » dans l'en-tête fixe. ENS-DEMO-001 : TP → « Aucune affectation pour cette modalité. » + pied « 0 sur 2 » ; TD → 1 ligne. ENS-DEMO-002 : TP → 1 ligne (MAT3013). Captures `14bis`, `19`. |
| 5. Cellules alignées | ✅ | Aucun `style={{…}}` sur les cellules des nouveaux tableaux ; classes `.notes-table`, `.col-module`, `.num`. Texte propre, formation entière (`FAST — Licence 2 MPI`) sur une ligne à 1280 px, retour à la ligne OK à 375 px. Captures `15bis`, `18`. |
| 6. Zone tactile | ✅ | Lien « Voir » / « Voir le groupe » mesuré à **44 px** de hauteur ; `:focus-visible` avec contour dans le CSS du module. Capture `17`. |
| 7. Contrôles | ✅ | Tests 96/96, `tsc` 0 erreur, build OK ; captures 1280 px **et** 375 px de chaque écran (ci-dessous) ; en-tête immobile prouvé (voir 10.2) ; aucun scroll horizontal mesuré (`scrollWidth == clientWidth`) à 1280 et 375 px. |

### 10.2 En-tête fixe pendant le défilement (preuve mesurée)

Test navigateur sur le détail (375 px) : 30 lignes temporaires
injectées **dans la page seulement** (aucun fichier touché), puis
défilement du corps du tableau à 600 px. Résultat mesuré :
**déplacement de l'en-tête du tableau = 0 px**, `scrollTop = 600`,
hauteur de défilement 1242 px, 31 lignes. L'en-tête reste donc
bien fixe pendant le défilement, comme chez l'étudiant.
Capture `20-detail-groupe-defilement-entete-fixe-375.png`.

### 10.3 Non-régression fonctionnelle

- **Connexion / mauvais mot de passe / déconnexion** : inchangés
  (revalidés en 2ᵉ passe, aucun fichier touché entre-temps).
- **Déconnexion réelle** : après clic, le cookie
  `uconnect_teacher_session` disparaît du navigateur et l'accès
  direct à `/enseignant/enseignements` renvoie sur
  `/enseignant/connexion`. (Le premier clic via le sélecteur
  Playwright ne déclenchait pas l'envoi du formulaire ; l'envoi
  par le navigateur, lui, fonctionne.)
- **Accès croisé** : ENS-DEMO-001 vers le groupe d'ENS-DEMO-002
  (`cmxp4gdw8000etqivaxf8x47p`) → **404** « This page could not
  be found. » Capture `16bis`.
- **Périmètres** : ENS-DEMO-002 voit ses 2 affectations (Groupe
  MPI-2B) et l'étudiant `2403102 Issoufou · Ibrahim` ; la recherche
  et le filtre ne travaillent que sur les données déjà autorisées
  (filtrage côté client, périmètre serveur inchangé).

### 10.4 Réserves mineures (non bloquantes)

1. **Déconnexion mobile** : à 375 px, le bouton « Déconnexion »
   de la barre du haut est `hidden sm:block` et le bouton du menu
   latéral masqué est dans la barre latérale `.app-sidebar`
   (masquée sur mobile) : aucun bouton Déconnexion atteignable au
   doigt à 375 px. C'est un écart d'ergonomie préexistant
   (déjà noté en 2ᵉ passe), pas une régression de ce lot. À
   corriger dans un lot « coquille mobile » : rendre le bouton
   accessible dans le menu mobile (tiroir hamburger).
2. **Hauteur de la zone déroulante du détail** : sur ordinateur,
   le corps du tableau fait 119 px de haut pour une ligne de
   48 px ; la page complète tient dans l'écran. Fonctionnel,
   juste un peu généreux. Aucun débordement.
3. **« Mat. »** comme libellé court du matricule : acceptable,
   cohérent avec les libellés courts étudiants (« Étud. »,
   « Ord. »). Rien à changer.

### 10.5 Captures de cette passe

- `14bis-liste-enseignements-1280.png` — liste ENS-DEMO-001,
  ordinateur : Code visible, « Étudiants », « Voir le groupe ».
- `15bis-detail-groupe-1280.png` — détail, ordinateur : 5
  colonnes, Nom et Prénom séparés, recherche visible.
- `16bis-acces-croise-404-1280.png` — accès croisé refusé (404).
- `17-liste-enseignements-375.png` — liste mobile : Code caché,
  lien « Voir » en zone de 44 px, aucun scroll horizontal.
- `18-detail-groupe-375.png` — détail mobile : Nom et Prénom en
  deux colonnes, Formation entière, aucun scroll horizontal.
- `19-liste-ens002-375.png` — liste mobile d'ENS-DEMO-002 (TP/TD).
- `20-detail-groupe-defilement-entete-fixe-375.png` — tableau long
  défilé : l'en-tête des colonnes reste fixe en haut.
- `21-detail-ens002-recherche-375.png` — recherche sur le groupe
  d'ENS-DEMO-002 (matricule `2403102`).

### 10.6 Verdict de la 4ᵉ passe

**Le lot « finition des tableaux » (§9) est validé.** Les six
points demandés sont faits et prouvés par captures et mesures :
Nom et Prénom en colonnes séparées, une seule zone de défilement
avec en-tête fixe prouvé au scroll, classes de cellules comme
l'espace étudiant, patron de colonnes 0px/libellés courts-long,
recherche étudiant et filtre de modalité dans le périmètre
autorisé, zone tactile de 44 px. Lisible et sans scroll horizontal
sur ordinateur (1280 px) comme sur téléphone (375 px).
Aucune régression fonctionnelle. Le rectificatif du §8 est levé.

**Reste hors de ce lot (inchangé) :** la réserve « déconnexion
inaccessible à 375 px » (§10.4.1), l'adaptateur API centrale réel
(refusé en production), le workflow des notes ENS-06 (conception
seulement), et l'absence de tests automatisés enseignant. La
fusion sur `main` reste une décision du coordinateur ; notre
recommandation est de fusionner, la branche ayant 3 commits de
retard = ce dossier de preuves.

---

## 11. Correctif visuel du 15 décembre 2026 (menu, séparateurs, pieds)

Sur signalement du coordinateur (test visuel à 576 px dans le panneau),
l'équipe de vérification a reproduit trois défauts sur la copie de
`6e0eaa03`, puis les a corrigés dans le worktree `/tmp/teacher-fix`
(détaché sur `6e0eaa03`). Le correctif part sur la branche
`feat/teacher-space-foundations` pour relecture par l'équipe dev.

### 11.1 Défauts reproduits (avant correctif)

1. **Menu hamburger cassé sur téléphone.** Le panneau ouvert mesurait
   320 × 209 px au lieu de toute la hauteur (572 px). Il flottait en haut
   de l'écran, on ne voyait presque rien. Cause : le menu enseignant
   était rendu dans la barre du haut, sans portail ; le conteneur
   `.phone` a `overflow: hidden`, donc le panneau `fixed` restait
   enfermé dans la coquille. L'étudiant, lui, rend son tiroir en portail
   sous `<body>` (`nav-drawer.tsx`), hors de la coquille.
2. **Séparateurs verticaux absents dans les tableaux enseignants.**
   Après la colonne texte (.col-module : Matière, Nom, Prénom,
   Formation), il n'y avait aucune ligne de séparation : pas de trait
   entre Matière et Groupe, ni entre Matière et Modalité. Le matricule
   (cellule `.num` centré) n'avait pas de séparateur non plus, il
   paraissait « dispersé ». Cause : la règle de grille de
   `.notes-table` exclut les cellules `.col-module`, et les cellules
   centrées gardent la teinte claire `--grid: 0.09` (au lieu de
   `0.16` dans l'en-tête) : presque invisible. Le tableau étudiant
   Notes, lui, a ces séparateurs partout.
3. **Pieds de page bloqués en haut.** Sur l'accueil, la liste et le
   détail, le pied s'arrêtait au milieu de la page (bas à 492 px sur
   un écran de 572 px) avec du vide dessous. Cause : `.app-main`
   garde `padding-bottom: var(--bottom-clear)` = 80 px sur mobile,
   pensé pour la barre du bas de l'étudiant ; l'enseignant n'a pas de
   barre du bas, la réserve repoussait le pied vers le haut, et rien
   ne collait le pied en bas.

Capture du défaut : `22bis-defaut-menu-tableaux-pied-576.png`
(liste ENS-DEMO-002 à 576 px : pas de séparateurs, pied en haut).

### 11.2 Correctif appliqué (5 fichiers)

- `src/app/enseignant/teacher-mobile-menu.tsx` — réécrit sur le
  patron étudiant : panneau en portail sous `<body>`, `fixed`
  pleine hauteur (`top: 0; bottom: 0`), voile `--z-scrim`, panneau
  `--z-drawer`, fermeture Échap, focus piégé, fond `inert`
  pendant l'ouverture, fermeture au changement de page et à
  `min-width: 1024px`. En-tête : logo + nom de l'établissement +
  bouton fermer 44 px ; liens « Tableau de bord » et
  « Mes enseignements » ; déconnexion en bas du panneau (44 px),
  donc accessible sur téléphone (cela lève aussi la réserve
  §10.4.1 du §10).
- `src/app/enseignant/teacher-app-shell.tsx` — classe
  `teacher-shell` ajoutée à la coquille (`.phone.app-shell` →
  `.phone.app-shell.teacher-shell`), pour scoper le CSS du pied.
- `src/app/globals.css` — `.teacher-shell .app-main` sans réserve du
  bas ; `.teacher-shell .page-foot { margin-top: auto }` en base et
  dans le bloc `min-width: 768px`, pour coller le pied en bas de
  l'écran. Limité à `.teacher-shell` : l'étudiant ne change pas.
- `src/app/enseignant/enseignements/teacher-tables.module.css` —
  séparateurs verticaux sur toutes les cellules des deux tableaux
  enseignants (`box-shadow: inset 1px 0 0 var(--grid)`, `--grid`
  forcé à `rgba(22, 45, 75, 0.16)` sur `thead th` et `tbody td`),
  comme le tableau étudiant Notes ; fond `#dbe6f2` conservé sous les
  en-têtes texte.
- `src/app/enseignant/enseignements/teacher-tables.tsx` — la cellule
  Groupe et la cellule Matricule perdent `.col-module`/`.num` :
  cellules centrées avec séparateur, comme l'étudiant.

### 11.3 Preuves après correctif (navigateur, 576 px)

- **Menu ouvert** : panneau `aside[role="dialog"]` de 320 × 572 px
  (pleine hauteur), `aria-expanded="true"`, fond `inert`, liens
  « Tableau de bord » / « Mes enseignements », bouton
  « Déconnexion » en bas. Échap ferme le panneau, retire `inert`
  et rend le focus au bouton hamburger. Clic sur « Mes
  enseignements » dans le panneau : navigation OK, panneau fermé.
  Capture : `24-menu-mobile-enseignant-ouvert-576.png`.
- **Liste des enseignements** : séparateur présent à gauche de
  chaque cellule (ombre `rgba(22, 45, 75, 0.16)` mesurée sur les
  6 cellules du corps de ligne), pied collé en bas
  (bas du footer = 572 = bas de `.phone`). Capture :
  `25-liste-enseignements-separateurs-pied-bas-576.png`.
- **Détail d'un groupe** : colonnes Matricule (103 px) · Nom
  (86 px) · Prénom (86 px) · Formation (155 px), séparateurs sur
  les 5 cellules, pied en bas (572 = 572). Ligne :
  `2403102 · Issoufou · Ibrahim · FAST — Licence 2 MPI`.
  Capture : `23bis-detail-groupe-separateurs-576.png`.
- **Non-régression étudiante** : connexion `2403101`
  (mot de passe de test configuré hors du dépôt) → `/tableau-de-bord`, coquille
  `.phone.app-shell` sans `teacher-shell`,
  `.app-main` garde `padding-bottom: 80px` : inchangée.
- **Tests** : `npm test` 96/96, `npx tsc --noEmit` exit 0
  (après correction du type `HTMLASideElement` →
  `HTMLElement`), `npm run build` exit 0 (routes `/enseignant*`
  présentes).

### 11.4 Reste à confirmer par l'équipe dev

Relire le correctif, le fusionner ou le reprendre dans son propre
lot, puis re-vérifier sur navigateur à 1280 px et 375 px avant
toute validation définitive. La réserve §10.4.1 (déconnexion
inaccessible à 375 px) est levée par le nouveau panneau, sous
réserve de cette re-vérification.

---

## 12. Correctif tiroir : traits, icone de deconnexion, rattachement (6e passe)

### 12.1 Demande notifiee par l'utilisateur

1. Barre laterale ouverte par le menu hamburger : cote etudiant, il y a
   un trait fin qui separe la tete (logo, nom de l'application, nom de
   l'etablissement, ligne de rattachement) des options, et un trait fin
   en bas qui separe les options de la deconnexion. Au niveau de la
   deconnexion aussi, il faut mettre l'icone. Pour les autres icones
   enseignant, on les mettra apres : il faut regler ca d'abord.
2. Toujours au meme endroit : cote etudiant, juste apres « Universite
   Abdou Moumouni », il y a « FAST • Licence 2 » qui decrit
   l'emplacement de l'etudiant. Pour l'enseignant, sous « Espace
   enseignant », il faut mettre en bas le departement auquel il
   appartient, la faculte, le departement auquel il appartient. Il
   faut que ca soit tres clair a ce niveau-la.

### 12.2 Cause

- Le tiroir enseignant (correctif de la 5e passe) avait bien le trait
  du bas au-dessus de la deconnexion, mais il manquait le trait fin
  sous le bloc du haut, entre la ligne de rattachement et les options.
  Le patron etudiant `NavList` a ces deux traits : un trait sous la
  ligne de rattachement (`mx-5 mt-4 h-px bg-white/20`) et un trait
  au-dessus de la deconnexion.
- La deconnexion etait du texte seul, sans icone, des deux cotes :
  tiroir mobile et barre laterale sur ordinateur.
- Aucune ligne de rattachement n'existait cote enseignant : le modele
  `Teacher` ne porte ni faculte, ni departement, ni parcours. Cote
  etudiant, la ligne vient de `student.program` + `student.level`
  derives par `structureEtudiant` + `vocabulaire.enteteMenu`.

### 12.3 Correctif applique (`1745a4b5`, branche `feat/teacher-space-foundations`)

Trois fichiers, aucun fichier etudiant touche :

- `src/app/enseignant/teacher-mobile-menu.tsx` — trait fin ajoute sous
  « Espace enseignant » + rattachement ; deconnexion avec icone
  `IconeDeconnexion` (22 px, la meme que cote etudiant). Les autres
  icones du menu ne sont pas mises, comme demande.
- `src/app/enseignant/teacher-app-shell.tsx` — meme ligne de
  rattachement et meme icone de deconnexion dans la barre laterale
  sur ordinateur ; le trait du haut et le trait du bas existaient deja
  dans la barre laterale.
- `src/lib/teacher-assignments.ts` — nouvelle lecture serveur
  `getTeacherAffiliationLabel(teacherId, profil, brandStructure)` :
  groupes des affectations actives de l'enseignant (`ASSIGNMENT_READ`
  requis, comme `getTeacherAssignments`), programmes des etudiants
  inscrits de ces groupes, derivation par la meme fonction que
  l'etudiant (`structureEtudiant`), format « faculte • niveau •
  (parcours) ». La configuration de marque `extra.structure`, quand
  elle est fournie, reste prioritaire comme cote etudiant. Aucun
  libelle en dur. Si rien n'est connu, la fonction renvoie `null` et
  la ligne ne s'affiche pas, sans casser le menu.

### 12.4 Preuves apres correctif (navigateur)

- **Tiroir mobile, 576 x 572 px, ENS-DEMO-002** : panneau 320 x 572 px,
  paragraphes dans l'ordre « U-connect » · « Universite Abdou
  Moumouni » · « Espace enseignant » · « FAST • Licence 2 • (MPI) »,
  2 traits fins de 1 px trouves dans le panneau (un sous le bloc du
  haut, un au-dessus de la deconnexion), icone de deconnexion
  presente (SVG 22 px, `viewBox 0 0 24 24`), texte « Deconnexion ».
  Capture : `26-tiroir-enseignant-traits-rattachement-576.png`.
- **Barre laterale sur ordinateur, 1280 x 900 px, ENS-DEMO-002** :
  barre de 288 x 900 px, memes 4 paragraphes dans le meme ordre,
  2 traits fins, icone de deconnexion 22 px. Capture :
  `27-barre-laterale-enseignant-1280.png`.
- **Tiroir mobile, 576 x 572 px, ENS-DEMO-001** (apres deconnexion et
  reconnexion au navigateur) : accueil « Bonjour, Moussa Garba »,
  panneau 320 x 572 px, memes paragraphes, 2 traits fins, icone de
  deconnexion presente. Capture :
  `28-tiroir-ens001-rattachement-576.png`.
- **Tests** : `npm test` 96/96, `npx tsc --noEmit` exit 0,
  `npm run build` exit 0 (routes `/enseignant*` presentes).
- **Non-regression** : seuls les 3 fichiers enseignants ci-dessus sont
  touches ; aucun fichier etudiant n'est modifie.

### 12.5 Reste a confirmer

- La ligne de rattachement est deduite des groupes affectes. Pour un
  enseignant rattache a plusieurs facultes ou departements, la vraie
  donnee devra venir de la plateforme centrale (champ faculte /
  departement de l'enseignant), a brancher dans
  `getTeacherAffiliationLabel` sans changer l'affichage.
- Les autres icones du menu enseignant restent a mettre plus tard,
  comme demande.
- Relecture et re-verification a 1280 px et 375 px par l'equipe dev
  avant validation definitive. Aucune fusion du code enseignant sur
  `main` n'a ete faite par le verificateur ; le correctif est pousse
  en avance rapide sur `feat/teacher-space-foundations` (`1745a4b5`).

---

## 13. Correctif accueil enseignant : hero bleu meme hauteur que l'etudiant (7e passe)

### 13.1 Demande notifiee par l'utilisateur

Cote tableau de bord etudiant, l'en-tete est colore en bleu et descend
a une hauteur donnee, et toutes les informations y sont contenues :
les noms, « bonjour » et autres. La taille doit etre la meme pour
l'enseignant. Pour les autres ecrans enseignants, il ne faut pas
augmenter la hauteur de la bande bleue : toutes les informations
doivent etre contenues dans cette couleur bleue-la, comme pour
l'etudiant. Regler ces deux problemes d'abord.

### 13.2 Cause

- Accueil etudiant (`tableau-de-bord/page.tsx`, patron de reference) :
  `<section class="dash-hero brand-head">` contenant le titre
  « Bonjour, ... », la ligne de rattachement (`dash-sub`, ex.
  « Licence 2 (MPI) • FAST • Matricule 2403101 ») et le badge
  annee/semestre (`dash-year`). Le fond bleu descend donc sur toute
  la hauteur du bloc, et les tailles grandissent sur tablette
  (titre 28 px a `min-width: 768px`) puis sur ordinateur (32 px a
  `min-width: 1024px`), avec des marges plus amples
  (22/20 px puis 26/24 px).
- Accueil enseignant (`enseignant/page.tsx`, avant correctif) :
  `<header class="page-head ... bg-white">` blanc, petit : titre
  20 px fixe, sous-titre grise « Votre espace professionnel
  U-connect. » hors de tout bloc bleu. La barre du haut enseignant
  est bien bleue (`topbar brand-head`, 56 px), mais le bloc
  d'accueil lui-meme ne l'est pas.

### 13.3 Correctif applique (`56860e82`, branche `feat/teacher-space-foundations`)

Un seul fichier : `src/app/enseignant/page.tsx`. Le header reprend
mot pour mot les classes etudiant `dash-hero brand-head
shrink-0 px-4 pb-3 pt-3`, `dash-title`, `dash-sub` et `dash-year` :

- titre « Bonjour, prenom nom » dans le bleu,
- ligne « Votre espace professionnel U-connect. » dans le bleu,
- badge blanc avec le matricule enseignant (equivalent du badge
  annee/semestre etudiant).

Les autres ecrans enseignants ne sont pas touches : la liste des
enseignements et le detail de groupe gardent leur en-tete blanc
(`page-head ... bg-white`), leur hauteur n'augmente pas.

### 13.4 Preuves apres correctif (navigateur)

- **Avant (defaut), accueil enseignant 576 x 572 px** : hero blanc
  `rgb(255,255,255)`, hauteur 103,5 px, titre 20 px. Capture :
  `29bis-defaut-accueil-enseignant-blanc-576.png`.
- **Reference etudiant, 576 x 572 px** : hero bleu
  `rgb(27,75,130)`, hauteur 96,8 px, titre 20 px, sous-ligne
  « Licence 2 (MPI) • FAST • Matricule 2403101 », badge
  « Annee 2026/2027 • Semestre 3 ». Capture :
  `REF-03-accueil-etudiant-hero-bleu-576.png`.
- **Apres, accueil enseignant 576 x 572 px** : hero bleu
  `rgb(27,75,130)`, hauteur 96,8 px (= etudiant), titre 20 px =
  25 px de haut, badge « ENS-DEMO-001 ». Capture :
  `30-accueil-enseignant-hero-bleu-576.png`.
- **Apres, accueil enseignant 1280 x 900 px** : hero bleu, hauteur
  152,7 px (= etudiant 152,7 px a 1280 px), titre 32 px. Capture :
  `31-accueil-enseignant-hero-bleu-1280.png`.
- **Non-regression** : liste des enseignements inchangee (en-tete
  blanc, 151,5 px a 576 px, « Mes enseignements ») ; un seul fichier
  modifie ; accueil etudiant inchange.
- **Tests** : `npm test` 96/96, `npx tsc --noEmit` exit 0,
  `npm run build` exit 0.

### 13.5 Reste a confirmer

Relecture et re-verification a 1280 px et 375 px par l'equipe dev
avant validation definitive. Aucune fusion du code enseignant sur
`main` n'a ete faite par le verificateur ; le correctif est pousse
en avance rapide sur `feat/teacher-space-foundations` (`56860e82`).

---

## 14. Correctif rattachement : faculte + departement, Bonjour en blanc (8e passe)

### 14.1 Demande notifiee par l'utilisateur

Dans le tiroir enseignant, le bas affichait « FAST • Licence 2 •
MPI ». Il faut mettre « FAST » puis « Departement » juste apres :
departement de physique, de chimie, de biologie, peu importe,
mais c'est le departement. FAST est la faculte. L'enseignant n'est
pas un etudiant : on ne peut pas mettre « Licence 2 ». Il n'est pas
forcement affecte seulement a Licence 2, il appartient a un
departement. Reprendre la meme chose sur l'accueil, dans l'en-tete,
preciser avec une nouvelle ligne dans les informations du compte,
juste apres « Adresse professionnelle » (ou en haut) : ajouter
« Departement » avec le departement, et aussi la faculte, pour que
les choses soient claires. « Bonjour Moussa Garba » etait ecrit en
noir gras : il doit etre en blanc, comme pour les etudiants.

### 14.2 Causes

- Tiroir et barre laterale : la ligne `affiliationLabel` valait
  « FAST • Licence 2 • (MPI) » depuis le correctif de la 6e passe
  (faculte • niveau • parcours, patron etudiant). Pour un
  enseignant, le niveau et le parcours n'ont aucun sens.
- Accueil : suite au correctif de la 7e passe (hero bleu), le
  titre gardait la classe `page-title`, qui impose
  `color: #16202b` (noir bleute) dans `globals.css`, d'ou le nom
  en noir gras sur le fond bleu. Le titre etudiant n'a pas cette
  classe : il herite du blanc de `brand-head`.
- Aucune ligne « Departement » n'existait dans « Informations du
  compte » ; le modele enseignant ne porte ni faculte ni
  departement.

### 14.3 Correctif applique (`603e686c`, branche `feat/teacher-space-foundations`)

Deux fichiers : `src/lib/teacher-assignments.ts` et
`src/app/enseignant/page.tsx`.

- Nouvelle lecture serveur `getTeacherAffiliation(teacherId, profil,
  brandStructure)` qui renvoie `{ faculte, departement, departements,
  label }` :
  - faculte : lue comme avant depuis les groupes des affectations
    actives (`ASSIGNMENT_READ`), derivation `structureEtudiant`
    identique a l'etudiant ; `extra.structure` prioritaire si fourni ;
  - departement(s) : derives du prefixe du code du cours affecte
    (MAT/STA → mathematiques, PHY → physique, CHM → chimie,
    BIO → biologie, INF → informatique, GEO → geologie,
    ANG → anglais), dedupliques, dans l'ordre des codes ;
  - `label` = « faculte • Departement ... » : aucun « Licence 2 »,
    aucun « MPI » (« FAST • Departement de mathematiques » pour
    ENS-DEMO-001). `getTeacherAffiliationLabel` delegue a cette
    fonction : le tiroir et la barre laterale ne changent pas de
    code d'affichage.
- Accueil : lignes « Faculte » (FAST) et « Departement »
  (Mathematiques) ajoutees dans « Informations du compte », juste
  apres « Adresse professionnelle » (grille 2 colonnes sur
  ordinateur, 1 colonne sur telephone). Le hero bleu de la 7e
  passe est conserve (96,8 px a 576 px).
- Titre « Bonjour, prenom nom » en blanc : classe `page-title`
  retiree, `text-white` ajoute, comme le titre etudiant.

### 14.4 Preuves apres correctif (navigateur)

- **Accueil ENS-DEMO-001, 576 x 572 px** : hero bleu 96,8 px,
  titre « Bonjour, Moussa Garba » en `rgb(255,255,255)`, 20 px ;
  « Informations du compte » = Matricule ENS-DEMO-001, Adresse
  professionnelle moussa.garba@uam.test, Faculte FAST,
  Departement Mathematiques. Capture :
  `32-accueil-enseignant-departement-blanc-576.png`.
- **Tiroir mobile ENS-DEMO-001 ouvert, 576 x 572 px** : panneau
  320 x 572 px, paragraphes U-connect / Universite Abdou Moumouni /
  Espace enseignant / « FAST • Departement de mathematiques ».
  Capture : `33-tiroir-enseignant-faculte-departement-576.png`.
- **Barre laterale ordinateur ENS-DEMO-001, 1280 x 900 px** :
  memes paragraphes, meme rattachement. Capture :
  `34-barre-laterale-enseignant-departement-1280.png`.
- **Non-regression** : hero bleu de la 7e passe conserve
  (96,8 px) ; seuls les fichiers enseignants touches ; aucun
  fichier etudiant modifie.
- **Tests** : `npm test` 96/96, `npx tsc --noEmit` exit 0,
  `npm run build` exit 0.

### 14.5 Reste a confirmer / limites

- **ENS-DEMO-002 non verifie au navigateur dans cette passe** :
  le clic de deconnexion a bloque l'outil navigateur (deux
  tentatives, depassement de delai) ; la session ENS-DEMO-001 est
  restee active. Pour ENS-DEMO-002, le departement attendu est
  derive de ses cours MAT3013 (maths) et PHY3011 (physique), mais
  cette valeur n'a pas ete vue a l'ecran : elle reste a confirmer
  par l'equipe dev (1280 px et 375 px) avant validation definitive.
- Le departement vient du prefixe du code cours : referentiel
  local temporaire. La vraie donnee (plateforme centrale)
  devra se brancher dans `getTeacherAffiliation` (ou
  `extra.structure.departementLibelle`) sans changer l'affichage.
- Aucune fusion du code enseignant sur `main` n'a ete faite par le
  verificateur ; le correctif est pousse en avance rapide sur
  `feat/teacher-space-foundations` (`603e686c`).

---

## 15. Correctifs : matricule seul, titre avant le nom, tableaux (9e passe)

### 15.1 Demandes notifiees par l'utilisateur

1. Dans « Informations du compte », retirer faculte et departement
   (ils iront au profil, plus tard), retirer aussi l'adresse
   professionnelle : garder seulement le matricule.
2. « Bonjour Moussa Garba » doit etre suivi du titre de
   l'enseignant apres la virgule : docteur, professeur, professeur
   maitre de conference, professeur agrege, tous les titres. Un
   enseignant doit etre precede de son titre.
3. Liste « Mes enseignements » : modalite TD/CM dans un cercle
   (arriere-plan) : pas la peine ; mettre la modalite en gras,
   seulement la modalite. Centrer le contenu des en-tetes.
   Colonne matiere/module : seulement le nom de la matiere
   (suites et series, integrales generalisees), pas « enseignant
   TD / enseignant CM » ; colonne trop large, l'adapter au contenu.
   Groupe : a l'interieur, pas la peine d'ecrire encore « groupe » ;
   si le code est MPI 2, mettre MPI 2. Les ecritures de la colonne
   groupe debordent dans la colonne d'a cote : ajuster les colonnes.
   « Etudes » est vague : mettre « Effectif » (effectif des
   etudiants, le nombre) dans l'en-tete. Selecteur des modalites
   en toutes lettres : CM = cours magistral, TD = travaux
   diriges, TP = travaux pratiques.
4. Detail de groupe (action ouvrir) : tableau tres mal fait, les
   informations ne sont pas sur la meme ligne, un matricule est
   tombe en bas. Prendre une photo pour visualiser.

### 15.2 Causes mesurees avant correctif (navigateur, 576 px)

- **Liste** : modalite dans `<span class="badge badge-grey">`
  (le « cercle » signale) ; en-tete Matiere en `.col-module`, donc
  alignee a gauche ; sous le nom de matiere, la responsabilite
  affichee (« ENSEIGNANT TD ») ; groupe affiche « Groupe MPI-2 »
  dans une colonne de 73 px (17 %), trop etroite pour le texte
  sans retour a la ligne ; en-tete « Etud./Etudiants » ; selecteur
  « CM / TD / TP ». Capture du defaut :
  `35bis-defaut-liste-enseignements-576.png`.
- **Detail de groupe** : la cellule matricule, sans `.col-module`,
  est en `vertical-align: middle`, alors que nom, prenom et
  formation (`.col-module`) sont en `vertical-align: top` : le
  matricule est centre verticalement et « tombe » sous les autres
  cellules de la ligne. Capture du defaut :
  `36bis-defaut-detail-groupe-576.png`.

### 15.3 Correctif applique (`0ade6fa4`, branche `feat/teacher-space-foundations`)

Trois fichiers enseignants : `src/app/enseignant/page.tsx`,
`src/app/enseignant/enseignements/teacher-tables.tsx`,
`src/app/enseignant/enseignements/teacher-tables.module.css`.

- **Accueil** : « Informations du compte » ne contient plus que la
  ligne Matricule. L'adresse professionnelle, la faculte et le
  departement de la 8e passe sont retires de cet ecran. Le
  rattachement faculte + departement reste dans le tiroir et la
  barre laterale (8e passe, inchange) ; le profil enseignant
  n'existe pas encore : rien n'est ajoute ailleurs.
- **Titre avant le nom** : « Bonjour, {titre} {prenom} {nom} »,
  titre lu depuis `roleCode` quand il est connu (PROFESSEUR_AGREGE
  → Professeur agrege, PROFESSEUR → Professeur,
  MAITRE_DE_CONFERENCE → Maitre de conference,
  DOCTEUR_MAITRE_DE_CONFERENCE → Docteur, maitre de conference,
  DOCTEUR → Docteur, ASSISTANT → Assistant, CHARGE_DE_COURS →
  Charge de cours). Le modele `Teacher` n'a aucun champ titre :
  pour les comptes de demonstration (`roleCode=ENSEIGNANT`), aucun
  titre n'est invente et le nom reste seul (« Bonjour, Moussa
  Garba »). Le vrai titre viendra de la plateforme centrale.
- **Liste des enseignements** :
  - modalite en gras (`font-bold`), badge/cercle retire ;
  - tous les en-tetes centres, y compris Matiere (plus de
    `.col-module` sur l'en-tete) ;
  - colonne Matiere : seulement le nom de la matiere ; colonne
    resserree (26 % mobile, 28 % a 768 px et plus) ;
  - Groupe : code seul, prefixe « Groupe » retire (« MPI-2 ») ;
    colonne elargie (26 % mobile, 16 % a 768 px) pour ne plus
    deborder ;
  - en-tete « Etudiants » remplace par « Effectif » (mobile et
    ordinateur) ;
  - selecteur : « Cours magistral », « Travaux diriges »,
    « Travaux pratiques » en toutes lettres.
- **Detail de groupe** : toutes les cellules du corps alignees en
  haut (`vertical-align: top` force dans le CSS enseignant, cellule
  matricule passee en `.col-module`) ; en-tetes centres.

### 15.4 Preuves apres correctif (navigateur, 576 px)

- **Accueil** : « Bonjour, Moussa Garba » (blanc, hero bleu de la
  7e passe conserve) ; « Informations du compte » = une seule ligne
  Matricule ENS-DEMO-001. Capture :
  `37-accueil-titre-matricule-seul-576.png`.
- **Liste** : options « Toutes les modalites / Cours magistral /
  Travaux diriges / Travaux pratiques » ; modalites TD/CM en gras
  sans badge ; lignes « TD · MAT3011 · Suites et series · MPI-2 ·
  1 » et « CM · MAT3012 · Integrales generalisees · MPI-2 · 1 » ;
  en-tetes tous centres (Modalite, Code, Matiere, Groupe,
  Effectif, Action), Effectif remplace Etudiants. Capture :
  `38-liste-modalites-gras-effectif-576.png`.
- **Detail de groupe** : toutes les cellules en
  `vertical-align: top` a la meme ordonnee (y = 294 px pour
  matricule, nom, prenom, formation) : plus de matricule « tombe
  en bas ». Capture : `39-detail-groupe-aligne-haut-576.png`.
- **Tests** : `npm test` 96/96, `npx tsc --noEmit` exit 0,
  `npm run build` exit 0.

### 15.5 Reste a confirmer / limites

- **Titre affiche** : aucun compte de demonstration n'a de titre
  academique connu (`roleCode=ENSEIGNANT`) : le correctif ajoute
  la place du titre (« Bonjour, {titre} {nom} ») et lit les
  titres connus, mais il n'a pas ete vu avec un titre a l'ecran.
  A confirmer quand la vraie donnee (plateforme centrale, ou un
  compte avec `roleCode=PROFESSEUR...`) sera fournie. Aucun titre
  n'est invente en attendant.
- Le profil enseignant n'existe pas encore : faculte et
  departement ne sont donc affiches que dans le tiroir et la
  barre laterale (8e passe). Ils devront aller au profil quand
  il sera cree.
- Relecture et re-verification a 1280 px et 375 px par l'equipe
  dev avant validation definitive. Aucune fusion du code
  enseignant sur `main` n'a ete faite par le verificateur ; le
  correctif est pousse en avance rapide sur
  `feat/teacher-space-foundations` (`0ade6fa4`).

---

## 16. Dixieme passe — detail de groupe : matricule centre, formation courte, traits jusqu'en bas

Correctif `6ce14b54` sur `feat/teacher-space-foundations`
(2 fichiers : `teacher-tables.tsx`,
`teacher-tables.module.css`). Demande : en-tete « Mat. » en
toutes lettres et contenu centre ; formation sans precision
inutile (« FAST — Licence 2 MPI » devient « L2 MPI ») ;
colonne Formation resserree pour laisser la place aux noms
longs (jusqu'a trois mots) ; couleurs alternees dans les
tableaux ; traits verticaux tires jusqu'en bas au lieu de
s'arreter apres les lignes. Le defaut est montre en capture
avant le correctif (`40bis`), puis les captures apres
correctif (`41`, `42`, `43`).

### 16.1 Defauts constates (avant correctif, 576 px)

- **En-tete abrege** : « Mat. », matricule aligne a gauche.
  Capture : `40bis-defaut-detail-groupe-576.png`.
- **Formation verbeuse** : « FAST — Licence 2 MPI » affiche en
  entier alors que l'enseignant sait deja qu'il est a la FAST.
- **Traits coupes** : les separateurs verticaux s'arretaient
  apres la seale ligne, l'espace vide dessous etait sans trait.
- **Lignes alternees peu visibles** : le fond alterne
  etudiant (`#faf9f6`) etait repris sans contraste sur les
  cellules texte.

### 16.2 Correctifs

- **Matricule en toutes lettres et centre** : l'en-tete « Mat. »
  mobile et « Matricule » bureau devient « Matricule »
  partout ; le contenu du matricule est centre
  (`text-align: center`), le nom et le prenom restent a
  gauche.
- **Formation courte** : fonction `formationCourte` dans
  `teacher-tables.tsx`. La faculte (partie avant le tiret)
  n'est plus repetee ; le niveau est abrege (`Licence 2` ->
  `L2`, `Master 1` -> `M1`) ; le parcours garde son code.
  « FAST — Licence 2 MPI » donne « L2 MPI ». Sans tiret ni
  niveau connu, repli sur le programme apres le tiret.
- **Colonnes resserrees** : mobile 21/27/27/25 % (Nom et
  Prenom elargis, Formation reduite) ; bureau (>= 768 px)
  16/23/23/20/18 % (matricule, nom, prenom, formation,
  niveau). Les noms a trois mots (« Aminatou Diop Hamidou »)
  passent sur plusieurs lignes dans leur colonne sans
  deborder sur la colonne voisine.
- **Couleurs alternees** : lignes impaires blanches, lignes
  paires `#edf1f6` (gris-bleu clair) sur les deux tableaux
  enseignants. Les cellules texte gardent le meme fond que
  la ligne.
- **Traits jusqu'en bas** : le fond de la zone de defilement
  porte les separateurs verticaux aux memes frontieres de
  colonnes que le tableau (`linear-gradient` en repetant les
  pourcentages des colonnes, mobile et bureau). Les traits
  continuent donc dans l'espace vide sous les lignes au lieu
  de s'arreter : le tableau parait prolonge jusqu'en bas.
  Alignement verifie au pixel : x des cellules de l'en-tete
  = x des cellules du corps (73, 163, 279, 395 px a 576 px,
  mobile et bureau separes).

### 16.3 Mesures (navigateur, base de test UAM)

- **576x572 px** : en-tetes [Matricule, Nom, Prenom,
  Formation, Niveau] ; ligne matricule « 2403101 » centre
  (largeur 90 px), nom « Diop » 116 px, prenom « Aminata »
  116 px, formation « L2 MPI » 108 px ; toutes les cellules
  en haut (`vertical-align: top`) ; fond alterne blanc /
  `#edf1f6`.
- **1280x900 px** : meme ligne, colonnes 159/228/228/198/179 px ;
  corps 544 px, tableau 39 px, traits prolonges sous la ligne ;
  aucun defilement horizontal (`scrollWidth` 1280 = largeur).
- **Noms longs injectes** (verification seulement, rien n'est
  ecrit en base) : 7 lignes montrent l'alternance blanc /
  `#edf1f6` et les retours a la ligne des noms a trois mots
  dans la colonne Nom elargie, sans chevauchement sur Prenom.
  Capture : `43-detail-groupe-noms-longs-lignes-576.png`.
- **Tests** : `npm test` 96/96, `npx tsc --noEmit` exit 0,
  `npm run build` exit 0.

### 16.4 Captures

- `40bis-defaut-detail-groupe-576.png` : avant correctif
  (Mat., formation longue, trait coupe).
- `41-detail-groupe-matricule-centre-576.png` : apres
  correctif a 576 px (Matricule centre, L2 MPI, traits
  jusqu'en bas).
- `42-detail-groupe-matricule-centre-1280.png` : apres
  correctif a 1280 px, colonne Niveau visible.
- `43-detail-groupe-noms-longs-lignes-576.png` : lignes
  alternees et noms longs (lignes injectees pour la preuve,
  aucune donnee ecrite en base).

### 16.5 Reste a confirmer / limites

- Les noms longs et l'alternance ont ete vus avec des lignes
  injectees le temps de la capture : la base de demo ne
  contient qu'un etudiant par groupe. A confirmer sur une
  vraie liste longue par l'equipe dev.
- Relecture et re-verification a 1280 px et 375 px par
  l'equipe dev avant validation definitive. Aucune fusion du
  code enseignant sur `main` n'a ete faite par le
  verificateur ; le correctif est pousse en avance rapide sur
  `feat/teacher-space-foundations` (`6ce14b54`).

## 17. Onzième passe : formation centrée, nom/prénom composés, 8 étudiants, couleurs étudiant (15/12)

### 17.1 Demande
Sur « Mes enseignements » et le détail « Groupe pédagogique affecté » :
- Formation centrée (« L2 MPI » au centre, plus aligné à gauche).
- L'étudiant unique renommé : nom « Hamid Garba » en colonne Nom, prénom
  « Aminata » en colonne Prénom ; retours à la ligne si les noms sont longs.
- Augmenter le nombre d'étudiants avec tous les scénarios (noms à 2-3 mots,
  prénoms composés longs).
- Couleurs alternées des deux tableaux = celles de l'espace étudiant
  (blanc / crème très clair `#faf9f6`, peu contrasté), pas le gris-bleu.
- Le tableau du groupe pédagogique doit être du même type que celui de
  « Mes enseignements » : plus de lignes verticales démesurées, alternance
  visible, bien fini.

### 17.2 Défaut reproduit avant correctif
Capture du détail à 576 px avant correction (même image que `41-...` :
toujours un seul étudiant « Diop / Aminata ») et mesures navigateur :
- 1 ligne d'étudiant, hauteur de ligne 167 px (le texte fait 17 px) :
  la cellule masquée « Niveau » à 0 px étire toute la table.
- « L2 MPI » aligné à gauche.
- Alternance en `#edf1f6` (gris-bleu), différente de l'étudiant.

### 17.3 Cause trouvée au navigateur (mesures, pas devinettes)
- En largeur définie avec `table-layout:fixed`, une cellule à 0 px contenant
  du texte (« Licence 2 », colonne Niveau masquée sur mobile) étire chaque
  ligne : 168 px au lieu de ~36-55 px. Retirer cette cellule du flux
  (`display:none`) ramène les lignes à 36/55 px et garde les largeurs de
  l'en-tête (90/116/116/108 px à 576 px).
- Même cause sur la liste : la colonne « Code » masquée laissait la colonne
  « Matière » à 0 px (lignes à 281/431 px). Masquer le `<col>` lui-même sous
  768 px rend la Matière à 112 px et les lignes à 61/60 px.
- La largeur `width:auto` seule répare la hauteur mais décale les colonnes
  du corps par rapport à l'en-tête (81/108/106/92 px) : écartée.
  Le `tableStyle` d'origine (`width:100%`) est donc conservé.

### 17.4 Correctif (commit sur `feat/teacher-space-foundations`)
- `teacher-tables.tsx` : cellule Formation sans `.col-module` (donc centrée,
  comme le matricule) ; classes `mobileHidden` sur les cellules des colonnes
  masquées sur mobile (Code dans la liste, Niveau dans le détail).
- `teacher-tables.module.css` : `.mobileHidden{display:none}` sous 768 px,
  `display:table-cell` à partir de 768 px ; `<col>` masqué sous 768 px pour
  Code/Niveau ; alternance des lignes des deux tableaux en blanc / `#faf9f6`
  (exactement `.notes-table tbody tr:nth-child(even) td` de `globals.css`,
  l'espace étudiant).
- `prisma/seed-uam.mjs` : l'étudiant `2403101` devient nom « Hamid Garba »,
  prénom « Aminata » (adresse `aminata.diop@uam.edu.ne` conservée) ; sept
  collègues ajoutés dans « Groupe MPI-2 » (2403103-2403109) avec noms à
  deux/trois mots et prénoms composés longs. Le groupe MPI-2 compte donc
  8 étudiants ; la liste « Mes enseignements » affiche l'effectif 8.
  Aucun grade/notes touché : les notes de démonstration de 2403101 restent
  rattachées au même compte.

### 17.5 Vérification navigateur (après correctif)
Détail du groupe, 576x572 : 8 lignes de 36/55/55/36/36/55/36/54 px ;
« Hamid Garba » en Nom (116 px, retour à la ligne), « Aminata » en Prénom ;
noms à trois mots (« Hamidou Garba Souleymane ») et prénoms composés
(« Aminatou Ramatou ») sur deux lignes ; Formation « L2 MPI » centrée ;
matricules centrés ; fonds alternés blanc / `rgb(250,249,246)` ;
largeurs corps = en-tête (90/116/116/108 px) ; aucun scroll horizontal
(`scrollWidth` 576) ; pied « 8 sur 8 étudiant(s) » ; en-tête fixe.
Détail à 1280 px : lignes de 40 px, colonnes 159/228/228/198/179 px,
colonne Niveau visible, aucun scroll horizontal.
Liste « Mes enseignements » à 576 px : lignes de 61/60 px, Matière 112 px,
effectif 8, alternance blanc / `#faf9f6`, aucun scroll horizontal.
À 1280 px : lignes de 65/64 px, colonnes 119/89/278/159/119/228 px.
Les 96 tests automatisés passent, `tsc` 0 erreur, build OK.

### 17.6 Captures de cette passe
- `45-detail-groupe-8-etudiants-576.png` : huit étudiants, « Hamid Garba » /
  « Aminata », formation centrée, alternance crème, traits jusqu'en bas.
- `46-detail-groupe-8-etudiants-1280.png` : même tableau à 1280 px.
- `45bis-liste-enseignements-tableau-576.png` : liste à 576 px, effectif 8.
- `47-liste-enseignements-tableau-1280.png` : liste à 1280 px.
57 images au total, 0 doublon MD5.

### 17.7 Reste à confirmer / limites
- Le renommage de 2403101 et les sept nouveaux étudiants sont des données
  de démonstration du seed UAM ; en production, nom/prénom viendront de la
  plateforme centrale (le retour à la ligne suit automatiquement la longueur
  du texte, rien à changer dans l'affichage).
- Relecture et re-vérification à 1280 px et 375 px par l'équipe dev avant
  validation définitive. Aucune fusion du code enseignant sur `main` n'a
  été faite par le vérificateur.
