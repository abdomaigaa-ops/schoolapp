# Rapport final — Espace enseignant U-Connect (lot ENS-04 / ENS-05)

Ce rapport résume tout le travail déjà fait et validé. **Rien n'est à implémenter par l'équipe réceptrice** : les corrections sont déjà appliquées, testées et poussées. Ce document sert à comprendre ce qui a été fait, comment on travaille désormais, et ce qui reste à faire plus tard.

Date de rédaction : 15 décembre 2026.
Dépôt : `git@github.com:abdomaigaa-ops/schoolapp.git`.
Branche de travail : `feat/teacher-space-foundations`.
Branche `main` et branche de travail sont alignées au commit `43feeefc`.

---

## 1. Objectif du lot

Adapter l'application au responsive tablette/ordinateur et aux universités publiques LMD (sans changer les écrans école), puis vérifier et corriger les lots enseignant ENS-04/ENS-05 selon le paradigme étudiant.

L'école reste inchangée : on ne change que les libellés, les règles, les statuts, les messages et la façon de compter. « Tous les écrans restent les mêmes. »

---

## 2. Politique responsive (à respecter partout, y compris à l'avenir)

- Mobile < 768 px : strictement identique à l'école. Preuve : 0 pixel différent aux largeurs 320/375/430/1440.
- Uniquement des media queries `min-width` (768, 1024, 1280).
- Pas de JavaScript de mise en page, sauf pour déplier/replier.
- Jetons `:root` : `--content-max:1200px`, `--page-pad:clamp(16px,3vw,32px)`, `--tap-min:44px`, `--sidebar-w:288px`, `--topbar-h:56px`, `--bottom-clear`.
- Coquille `.phone` max 430 px mobile ; sidebar ≥ 1024 ; pop-ups ≥ 768 centrées 520 px.
- Aucune couleur venue de la configuration.
- Maquette fait foi ; conserver U-connect / Université Abdou Moumouni ; jamais « SchoolApp » en dur.

---

## 3. LMD (université publique)

- LMD notes : `UNIVERSITE_LMD` → `notes-modules-view.tsx` ; sinon école inchangée. DEF explicite seulement ; pondérations seulement si activées.
- Absences LMD : comptage PAR MATIÈRE (ECUE) et par modalité, jamais global ; évaluation serveur à l'écriture.
- Politique `absences-rules.ts`, écran séparé `absences-lmd-view.tsx`, traitement serveur séparé, seul dépôt exposé `actions-lmd.ts` (403 si école).
- Chaque page/action/route serveur vérifie les droits côté serveur.
- Cookies toujours `await cookies()` (Next.js 16.5.1).
- Vérifications visuelles systématiques sur navigateur (1280 px et 375 px, aussi 576 px) après chaque lot.

---

## 4. Paradigme enseignant (patron étudiant)

- Pas de cadres/cartes partout (exception : carte de connexion).
- En-têtes de tableaux fixes.
- Colonnes séparées et bien alignées, lisibles sur ordinateur ET téléphone.
- Filtres / barres de recherche.
- Tiroir enseignant sur patron étudiant `nav-drawer.tsx` (portail sous `<body>`, focus piégé, Échap, `inert`).
- Pieds enseignants : classe `teacher-shell` scopée ; `.teacher-shell .app-main{padding-bottom:0}` et `.teacher-shell .page-foot{margin-top:auto}`.
- Séparateurs enseignants : module CSS force `--grid:rgba(22,45,75,0.16)` sur th/td et `box-shadow:inset 1px 0 0 var(--grid)` sur toutes cellules.
- Accueil enseignant reprend les classes étudiant `dash-hero brand-head`, `dash-title`, `dash-sub`, `dash-year` ; seul l'accueil change.
- Rattachement enseignant lu côté serveur par `getTeacherAffiliation` (faculté depuis groupes des affectations actives, département dérivé du préfixe du code cours).

---

## 5. Titre académique

- Sigle devant le nom : « Pr. » pour les professeurs (P majuscule, r minuscule, point), « Dr. » (D majuscule, r minuscule, point) pour tous les autres grades.
- Défaut « Dr. » sans grade.
- Lu depuis `gradeCode` via la table `TITRES` (sigles).
- Champ `gradeCode` nullable ajouté au modèle `Teacher` (Prisma) et à la session.
- Vérifié au navigateur : « Bonjour, Pr. Moussa Garba ».

---

## 6. Matricules

- Étudiants : `ETU` + 2 chiffres d'année + 5 chiffres (ex. `ETU2400001`).
- Enseignants : `ENS` + 2 chiffres + 4 chiffres, sans tiret (ex. `ENS240001`).
- Matricules convention simulée dans le seed UAM.

---

## 7. Recherche repliable (détail groupe)

- Icône loupe en haut à droite du détail groupe.
- Ouvre la barre à la demande.
- Fermeture automatique à la vidange (`useEffect` + ref `hadTyped`).
- Capture de preuve : `49-groupe-detail-recherche-icone-1280.png`.

---

## 8. Suppressions / nettoyages

- Suppression des lignes de compteurs : « 8 sur 8 étudiants », « liste limitée… STUDENT_LIST_READ », « affectations sur N ».
- Pied de page groupe affecté : bandeau une ligne avec groupe, effectif et mention données fictives.

---

## 9. Pieds de page et en-tête

- Pieds de page centrés : texte centré réellement, `justify-center` car `.foot-note` est en `display: flex`.
- En-tête : « U-Connect » (C majuscule) centré ; sous-titre du tableau de bord « Votre espace professionnel. » (sans « U-Connect ») ; même capitalisation dans l'espace étudiant.
- Capitalisation « U-Connect » corrigée dans `src/lib/brand.ts` (`DEFAULT_BRAND.appName`).
- Dernière correction : logo retiré de tous les en-têtes (tableau de bord enseignant, tableau de bord étudiant, pages de connexion) ; les deux lignes (« U-Connect » et nom de l'université) sont centrées. Le logo reste dans le tiroir hamburger (barre latérale) uniquement.

---

## 10. Comptes de test (seed UAM fictif)

- Enseignants :
  - `ENS240001` Moussa Garba, grade PROFESSEUR_TITULAIRE → « Pr. Moussa Garba ».
  - `ENS240002` Aïssata Mahamadou, grade null → « Dr. Aïssata Mahamadou ».
  - Mot de passe : `TeacherDemo2026!`, `roleCode="ENSEIGNANT"`.
- Étudiants : `ETU2400001` … `ETU2400009`, mot de passe `SchoolApp2026`.
- Affectations seed :
  - ENS-001 → MAT3011 TD + MAT3012 CM (Groupe MPI-2, effectif 8).
  - ENS-002 → MAT3013 TP + PHY3011 TD (Groupe MPI-2B, effectif 1).
- Base de test : `/tmp/teacher-test3.db`.
- Lancement serveur : `DATABASE_URL="file:/tmp/teacher-test3.db" PROFIL_ETABLISSEMENT=UNIVERSITE_LMD npx next dev -H 0.0.0.0 -p 3000` (log `/tmp/next-teacher-fix.log`).

---

## 11. Vérifications effectuées

- `npx tsc --noEmit` : 0 erreur.
- `npm test` : 96/96 (tests étudiants).
- `npm run build` : OK.
- Navigation navigateur : connexion, périmètres ENS-DEMO-001/002, accès croisé 404, déconnexion, cloisonnement vérifiés.
- Piège navigateur cloud : hostname direct `w9vyyok4tf-3000.agent37.app` répond « Sign-in required » ; passer par `cloud_show_dev_server` puis URL `https://pv-e73305bbf964-a37l-a8dd742e-755a-4521-a563-672f051390ee.freebuff.site/...`. Viewport par défaut 576 px ; forcer 1280×900 et 375×812 via `setViewportSize`.

---

## 12. Commits (poussés sur `feat/teacher-space-foundations` et `main`)

- `74ae9d7a`, `ed834a6f`, `1745a4b5`, `56860e82`, `603e686c`, `0ade6fa4`, `6ce14b54`, `280b5e95`, `2db99059`, `a5c401e4`, `a979d21c`, `fd531ccf`, `9c2e6b95`, `63111988`, `db37f9c4`, `43feeefc`.
- Guides Next.js : dossier `docs/nextjs-local-guides/`, commité `e74970b7`, poussé branche + `main`.
- Dossier `capture preuves/` créé, commité et poussé à chaque passe ; exception `.gitignore` (`!capture preuves/images/*.png`).
- Captures : `48-tableau-bord-titre-professeur-1280.png`, `49-groupe-detail-recherche-icone-1280.png`.
- État distant final : `main` = `feat/teacher-space-foundations` = `43feeefc`.

---

## 13. Points d'attention / non faits (à faire plus tard, sur demande)

- Profil enseignant (y ranger faculté/département).
- Autres icônes du menu enseignant.
- ENS-06 : workflow des notes (en conception seulement).
- Tests automatisés enseignant (les 96 tests sont étudiants).
- Rattachement enseignant multi-facultés/départements et titre académique : vraies données absentes du modèle local ; devront venir de la plateforme centrale et se brancher dans `getTeacherAffiliation` / lecture du titre sans changer l'affichage.
- Variables vrai déploiement production école et UAM réel : à faire par l'utilisateur selon `README.md`.
- Pondérations/valeurs LMD officielles inconnues : défauts provisoires « À CONFIRMER ».
- Aucun rôle scolarité dans l'app : `traiterJustificatifLmd` non exposée à l'étudiant.
- API centrale .NET absente : adaptateur local refusé en production.
- Fusion de `feat/teacher-space-foundations` sur `main` : déjà alignée.
- Pas d'accès GitHub API authentifié (`gh` absent) : PR seulement par l'utilisateur via web.

---

## 14. Vision à venir (non encore fait)

Dès que l'espace enseignant est complètement terminé, on jumelle en une seule application : la personne se connecte une fois. Si elle est enseignante, elle voit son interface ; si elle est étudiante, elle voit son interface. Même application. Pour le moment, on continue le travail sur l'espace enseignant.

---

## 15. Fichiers clés

- `/tmp/teacher-fix/src/app/enseignant/page.tsx` : titre `TITRES` en sigles `Pr.`/`Dr.`, sous-titre « Votre espace professionnel. », pied de page centré, footer « U-Connect · Espace professionnel enseignant ».
- `/tmp/teacher-fix/src/app/enseignant/teacher-app-shell.tsx` : topbar nom centré, `brand.appName` affiché, logo retiré de l'en-tête.
- `/tmp/teacher-fix/src/app/enseignant/enseignements/teacher-tables.tsx` : deux pieds de page centrés.
- `/tmp/teacher-fix/src/lib/brand.ts` : `DEFAULT_BRAND.appName` = « U-Connect ».
- `/tmp/teacher-fix/prisma/seed-uam.mjs` : matricules étudiants `ETU2400001`…`ETU2400009`, enseignants `ENS240001`/`ENS240002`, `gradeCode`.
- `/tmp/teacher-fix/prisma/schema.prisma` : ajout `gradeCode String?` au modèle `Teacher`.
- `/tmp/teacher-fix/src/lib/teacher-session.ts` : sélection `gradeCode` dans `getCurrentTeacher`.
- `/tmp/teacher-fix/src/app/(app)/layout.tsx` : en-tête étudiant, logo retiré, texte centré.

---

Fin du rapport. Tout est commité et poussé. L'équipe réceptrice n'a rien à implémenter : elle peut continuer le travail à partir de l'état actuel.
