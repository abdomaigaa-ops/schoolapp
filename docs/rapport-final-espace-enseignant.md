# Rapport final — Espace enseignant U-Connect (lot ENS-04 / ENS-05)

Ce rapport résume tout le travail déjà fait et validé. **Rien n'est à implémenter par l'équipe réceptrice** : les corrections sont déjà appliquées, testées et poussées. Ce document sert à comprendre ce qui a été fait, comment on travaille désormais, et ce qui reste à faire plus tard.

Date de rédaction : 15 décembre 2026.
Dépôt : `git@github.com:abdomaigaa-ops/schoolapp.git`.
Branche de travail : `feat/teacher-space-foundations`.
Branche `main` alignée avec la branche de travail.

> **Référence unique à retenir :** le dernier commit de `feat/teacher-space-foundations` (= `main`). Ne pas utiliser un ancien commit comme référence courante. Les anciennes références sont conservées dans le journal (§12) uniquement pour l'historique.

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

## 4.1 Profil (enseignant et étudiant) — finalisé

- **Profil enseignant** (`/enseignant/profil`) repris exactement du modèle étudiant : mêmes classes (`page bg-white`, `page-head prof-head`, `page-scroll > ul > li.prof-row`, `prof-avatar`, `prof-cta-block`, `prof-mail`), même grille 2 colonnes sur ordinateur (≥ 1024 px), même avatar rond avec initiales.
- Titre de page : « Mon profil » (identique au menu et à l'étudiant).
- 9 lignes, libellé à gauche avec deux-points, valeur à droite :

| Libellé affiché | Source |
| --- | --- |
| `Nom :` | `teacher.lastName` |
| `Prénom :` | `teacher.firstName` |
| `Matricule professionnel :` | `teacher.teacherNumber` |
| `Adresse professionnelle :` | `teacher.email` |
| `Grade :` | libellé complet du `gradeCode` (ex. « Professeur titulaire ») |
| `Statut professionnel :` | non fourni par la plateforme centrale → `—` |
| `Faculté :` | `getTeacherAffiliation().faculte` |
| `Département(s) :` | `getTeacherAffiliation().departements` (ex. « Mathématiques ») |
| `Responsabilités administratives :` | non fourni par la plateforme centrale → `—` |

- Valeurs absentes : tiret long `—` (tiret cadratin), pas « non communiqué ».
- Supprimés : bandeau « Informations en lecture seule », texte « Le rattachement affiché est indicatif… », lignes Titre académique, État du compte U-Connect, Université.
- Pied de page centré identique à l'étudiant : « Une donnée est incorrecte ? » + bouton « Écrire à la scolarité » (`mailto:` vers `brand.contactScolarite.email`, objet `Correction de données – <matricule>`, corps pré-rempli avec le matricule professionnel).
- **Profil étudiant** (`/profil`) : libellés avec deux-points aussi (`Nom :`, `Prénom :`, `Matricule :`, `Courriel :`, …). Aucun autre changement.
- Décisions à conserver :
  - **Grade** : on garde le libellé complet « Professeur titulaire » dans le profil. Le profil n'utilise pas le sigle « Pr. » (le sigle reste sur le tableau de bord et les listes, cf. §5).
  - **Département** : on affiche « Mathématiques » et non « Département de mathématiques », car le libellé de la ligne est déjà « Département(s) : ». Idem pour les autres départements.
- Vérifié : `npx tsc --noEmit` = 0, `npm test` = 96/96, navigateur 375 px (enseignant et étudiant) : aucun débordement horizontal, rendu conforme.

---

## 5. Titre académique

- Sigle devant le nom : « Pr. » pour les professeurs (P majuscule, r minuscule, point), « Dr. » (D majuscule, r minuscule, point) pour tous les autres grades.
- Défaut « Dr. » sans grade.
- Lu depuis `gradeCode` via la table `TITRES` (sigles).
- Champ `gradeCode` nullable ajouté au modèle `Teacher` (Prisma) et à la session.
- Vérifié au navigateur : « Bonjour, Pr. Moussa Garba ».
- Dans le profil enseignant, le grade est affiché en libellé complet (« Professeur titulaire »), sans sigle (voir §4.1).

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

### 9.1 Pieds de page de l'espace étudiant (harmonisés avec l'enseignant)

- Même principe que l'enseignant : coquille `.student-shell`, `app-main` sans réserve basse de 80 px, premier pied de page collé en bas de l'écran (`margin-top: auto`), y compris sur mobile.
- Style commun : bande `#eef2f7`, bordure haute, texte centré, petites tailles (comme `U-Connect · Espace professionnel enseignant`).
- Informations conservées (utiles) : synthèses (moyenne, modules validés, crédits), totaux (séances, annonces, notifications, demandes, convocations/sanctions, semestres), légende des statuts de notes, alertes colorées (seuil d'absences, sanction active, annonce/notification importante non lue), bouton « Tout marquer comme lu », lien « Documents › ».
- Informations supprimées (notes grises explicatives) : « Les données officielles restent celles de la scolarité », « Le cumul compte les absences… », « Annulée : séance annulée… », « Les annonces officielles sont publiées… », « Les notifications sont conservées 90 jours… », « Les documents délivrés restent téléchargeables… », « Besoin d'un relevé de notes… », « La source officielle reste la scolarité » (profil), note de démonstration de `/cours`.
- Tableau de bord étudiant : ligne légale (U-Connect, université, CNDP) transformée en pied de page centré identique à l'enseignant.
- Profil étudiant : bordure haute du bloc « Une donnée est incorrecte ? », bouton centré avec largeur maximale comme l'enseignant, note grise retirée.
- Vérifié : `npx tsc --noEmit` = 0, `npm test` = 96/96, `npm run build` OK ; navigateur 375 / 576 / 1280 px sur les 10 écrans étudiants : pieds de page au bas exact de l'écran, aucun débordement horizontal, aucune régression des tableaux.

---

## 10. Comptes de test (seed UAM fictif)

- Enseignants :
  - `ENS240001` Moussa Garba, grade PROFESSEUR_TITULAIRE → « Pr. Moussa Garba ».
  - `ENS240002` Aïssata Mahamadou, grade null → « Dr. Aïssata Mahamadou ».
  - Mot de passe défini par `DEMO_TEACHER_PASSWORD`, `roleCode="ENSEIGNANT"`.
- Étudiants : `ETU2400001` … `ETU2400009`, mot de passe défini par
  `DEMO_PASSWORD`.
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

## 12. Journal des références (historique)

Toutes ces références sont poussées sur `feat/teacher-space-foundations` et `main`. **La référence courante est toujours le dernier commit de la branche** ; les lignes ci-dessous servent à comprendre l'évolution.

| Référence | Contenu |
| --- | --- |
| `e74970b7` | Guides Next.js locaux (`docs/nextjs-local-guides/`) |
| `e90b7f03` | Correction import bloquant connexion enseignant |
| `74ae9d7a`, `ed834a6f`, `1745a4b5`, `56860e82`, `603e686c`, `0ade6fa4`, `6ce14b54`, `280b5e95`, `2db99059`, `a5c401e4` | Passes de vérification et corrections ENS-04/ENS-05, preuves |
| `a979d21c` | Matricules étudiants à 5 chiffres, bas de page groupe affecté |
| `fd531ccf` | Titre académique en sigle majuscule |
| `9c2e6b95` | Sigle « Pr. » / « Dr. » (P/D majuscule, r minuscule) |
| `63111988` | Pieds de page centrés, en-tête « U-Connect », sous-titre sans « U-Connect » |
| `db37f9c4` | Centrage réel des pieds de page (`justify-center`) |
| `43feeefc` | Logo retiré des en-têtes (sauf tiroir hamburger), deux lignes centrées |
| `1cea1241` | Ajout de ce rapport final |
| `73f6b2e6` | Profil enseignant livré par l'équipe implémentation, vérifié et aligné sur `main` |
| `a05d85f9` | Profil enseignant réécrit en tableau clé/valeur type étudiant (avatar, pied de page, note) |
| `10c30565` | Profil enseignant : bandeau et note supprimés, lignes retirées, tirets `-`, pied de page centré |
| `d419bec0` | Profil enseignant : tiret long `—` pour les données non fournies |
| `340f7bce` | Deux-points sur les libellés des profils enseignant et étudiant + rapport |
| `23101ec3` | Pieds de page de l'espace étudiant harmonisés avec l'enseignant (collés en bas, centrés, notes inutiles retirées) |
| `87f0786b` | Ancrage en bas des pieds de page étudiants garanti (mt-auto explicite, sans marge basse) |
| Dernier commit de la branche | Tableau de bord étudiant : moyenne retirée, pied « U-Connect Université Abdou Moumouni © 2026 » sans CNDP ; alertes Absences et Sanctions centrées |

Autres repères :
- Dossier `capture preuves/` créé, commité et poussé à chaque passe ; exception `.gitignore` (`!capture preuves/images/*.png`).
- Captures : `48-tableau-bord-titre-professeur-1280.png`, `49-groupe-detail-recherche-icone-1280.png`.
- État distant : `main` = `feat/teacher-space-foundations`.

---

## 13. Points d'attention / non faits (à faire plus tard, sur demande)

- Profil enseignant : fait et validé (voir §4.1). Restent à venir de la plateforme centrale : statut professionnel et responsabilités administratives (affichés `—` en attendant).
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

- `src/app/enseignant/page.tsx` : titre `TITRES` en sigles `Pr.`/`Dr.`, sous-titre « Votre espace professionnel. », pied de page centré, footer « U-Connect · Espace professionnel enseignant ».
- `src/app/enseignant/teacher-app-shell.tsx` : topbar nom centré, `brand.appName` affiché, logo retiré de l'en-tête.
- `src/app/enseignant/enseignements/teacher-tables.tsx` : deux pieds de page centrés.
- `src/lib/brand.ts` : `DEFAULT_BRAND.appName` = « U-Connect ».
- `prisma/seed-uam.mjs` : matricules étudiants `ETU2400001`…`ETU2400009`, enseignants `ENS240001`/`ENS240002`, `gradeCode`.
- `prisma/schema.prisma` : ajout `gradeCode String?` au modèle `Teacher`.
- `src/lib/teacher-session.ts` : sélection `gradeCode` dans `getCurrentTeacher`.
- `src/app/(app)/layout.tsx` : en-tête étudiant, logo retiré, texte centré.
- `src/app/enseignant/profil/page.tsx` : profil enseignant en tableau clé/valeur (`TIRET = "—"`, `rows` 9 lignes, `mailto` scolarité, pied de page centré).
- `src/app/(app)/profil/page.tsx` : profil étudiant de référence (mêmes classes, libellés avec `:`).
- `docs/enseignant/ENS-PROFIL-CONTRAT.md` : contrat de données du profil enseignant.

---

Fin du rapport. Tout est commité et poussé sur `feat/teacher-space-foundations` et `main`. L'équipe réceptrice n'a rien à refaire sur le profil : il est validé. Elle peut continuer le travail à partir de l'état actuel (prochaine étape : workflow des notes ENS-06).
