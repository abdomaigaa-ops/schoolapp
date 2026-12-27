# Suivi de l'harmonisation de U-Connect

Branche de travail : `harmonisation` (dépôt `abdomaigaa-ops/schoolapp`). Aucun push sur `main`.
Le miroir `Maiga227/projet-cot-enseignant` est gelé (aucun push, aucune suppression).

Statuts : **Fait** (preuve : test, commit, capture) · **Partiel** · **Non fait** · **Non vérifié**.
Une ligne = un point. Mise à jour après chaque point. Si le travail s'arrête, reprendre ici.

## A. Étapes 0 à 10

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| 0.1 | Exécuter les tests existants (constat de départ) | Fait | 4 tests rouges constatés puis corrigés (commit baseline) |
| 0.2 | Corriger les 4 tests en échec sur `main` (menus doctorant) | Fait | tests/capacites-doctorant, co-encadrement : « Annonces & avis » |
| 0.3 | Tests des parcours par rôle | Fait | tests/parcours-droits.test.ts (9 tests) |
| 0.4 | Tests des droits (accès croisés) | Fait | tests/parcours-droits.test.ts |
| 0.5 | Tests des calculs de notes | Fait | tests/modules.test.ts (41 tests) |
| 0.6 | Captures de référence (mobile + ordinateur) avant et après | Fait | workflow `captures-reference.yml` : captures avant (commit 3036679) et après (branche), mobile 375 + ordinateur 1456, upload-artifact, échec si aucune capture ; runs 51908009485 (succès, 2 artifacts) et 51908009469 (succès) |
| 1.1 | Session étudiante opaque, expirable, révocable | Fait | src/lib/session.ts + StudentSession + actions.ts |
| 1.2 | Contrôle de propriété côté web sur chaque fichier et PDF, même en mode http | Fait | le web vérifie lui-même l'accès avant tout relais, y compris en mode http : annonces (`annonce-service.verifierAccesAnnonce`), pièces jointes de messagerie (`fichierService` + `fichierAccessible`) et fichiers de support (`support-access`) ; chemin porté par l'identité de session pour documents, convocations et sanctions, en-têtes `X-Acteur-*` en complément ; test `tests/droits-web-http.test.ts` : central simulé qui accepte tout → le web refuse 403 sans appel au central ; CI run 52032280276 (succès), captures run 52032280323 |
| 1.3 | Test : un utilisateur n'accède pas aux données d'un autre | Fait | tests/parcours-droits.test.ts |
| 1.4 | Retirer les mots de passe des seeds (variables d'environnement) | Fait | prisma/*.mjs lisent DEMO_PASSWORD / DEMO_TEACHER_PASSWORD |
| 1.5 | Signaler les mots de passe présents dans l'historique Git | Fait | noté : mots de passe de démo dans commits antérieurs, à révoquer/rotater |
| 2.1 | PostgreSQL en développement | Fait | datasource postgresql + CI service postgres:16 + captures ; run 51909097437 (succès) et 51909097455 (succès) |
| 2.2 | Migrations versionnées | Fait | `prisma/migrations` (tables, index, clés étrangères) générées depuis le schéma ; CI et captures sur `prisma migrate deploy` + contrôle de dérive (`migrate diff --from-migrations`) ; CI run 52006954059 (succès), captures run 52006954052 (succès) |
| 2.3 | Index et contraintes d'unicité | Fait | migration `20261226000300_indexes_unicite` : email étudiant unique, index sur `Resource(courseId)`, `DocumentDownload(studentId)`, `Filiere(campagneId)` ; contrôle de dérive sans écart ; CI run 52010201897 (succès), captures run 52010201903 (succès) |
| 3.1 | Frontières de modules définies | Fait | `docs/ARCHITECTURE-MODULES.md` (couches, règles d'import, ordre de réduction) + `tests/frontieres-modules.test.ts` (4 tests : présentation/actions sans base, client sans base ni service serveur, domaine pur, dette gelée) ; CI run 52018597503 (succès), captures run 52018597523 (succès) |
| 3.2 | Pages sans lecture directe de la base (domaine par domaine) | Fait | dette gelée `src/app` ramenée de 17 à 0 fichier : services `planning`, `discipline`, `annonces`, `fichiers`, `absences`, `documents`, `notes`, `comptes`, `etudiants` ; `tests/frontieres-modules.test.ts` avec BASELINE vide ; reste hors périmètre les services partagés `src/lib/*` (P1.1) ; contrôle local tsc OK et 272 tests passés ; CI run 52032280276 (succès), captures run 52032280323 |
| 4.1 | Configuration, marque, calendrier, règles en base | Fait | table `ConfigurationEtablissement` (document JSON) + migration `20261227000100_configuration_etablissement` ; `configuration-locale.ts` (lire/enregistrer) ; `prisma/configuration-demo.mjs` appelé par `prisma/seed.mjs` remplit marque, calendrier et règles (deux profils) ; `getBrand` lit la base (après BRAND_CONFIG_JSON, avant PROFIL_ETABLISSEMENT) ; partie client-safe `brand-base.ts` ; `calendrier.ts` + `calendrier-server.ts`, `BrandProvider` et services/actions/routes posent le calendrier de la base ; `teacher-schedule.ts` sans dates en dur ; test `tests/configuration-locale.test.ts` (4 tests : lecture, décalage des dates par un autre calendrier, repli, base indisponible) ; CI run 52041328189 (succès), captures run 52041328243 (succès) ; comparaison des captures : seuls des libellés déjà harmonisés diffèrent, aucune date changée |
| 4.2 | Options, séances, surveillances en base | Non fait | — |
| 4.3 | Comptes en base (aucun compte en dur) | Non fait | — |
| 4.4 | Valeurs identiques en démo | Non fait | — |
| 5.1 | API entrante authentifiée | Non fait | — |
| 5.2 | Identifiant central, version, date ; import sans doublon | Non fait | — |
| 5.3 | Annulations et ordre d'arrivée | Non fait | — |
| 5.4 | Journal des synchronisations | Non fait | — |
| 6.1 | File sortante persistante (notes, appels, messages, signalements) | Non fait | — |
| 6.2 | Accusé de réception, reprise, déduplication | Non fait | — |
| 6.3 | Note web provisoire jusqu'à validation | Non fait | — |
| 6.4 | Historique : qui, quand, ancienne et nouvelle valeur | Non fait | — |
| 6.5 | Conflit concurrent : pas d'écrasement silencieux | Non fait | — |
| 7.1 | Copies locales des documents officiels versionnées | Non fait | — |
| 7.2 | Annulation sans effacer l'historique | Non fait | — |
| 7.3 | Contrôle d'accès à chaque téléchargement | Non fait | — |
| 7.4 | Message clair si la copie manque | Non fait | — |
| 8.1 | Équivalence prouvée avant retrait | Non fait | — |
| 8.2 | Retrait de `relais.ts`, `adapter-http.ts`, appels en ligne | Non fait | — |
| 9.1 | Boutons retour manquants | Non fait | — |
| 9.2 | Pieds de page cohérents | Non fait | — |
| 9.3 | Fenêtres d'appel et de notes harmonisées | Non fait | — |
| 9.4 | États vide, chargement, erreur | Non fait | — |
| 9.5 | Date de dernière mise à jour | Non fait | — |
| 9.6 | « Prochain cours » déjà passé | Non fait | — |
| 9.7 | « Supports de cours » | Non fait | — |
| 9.8 | Tiret ambigu des absences | Non fait | — |
| 10.1 | Recette des trois espaces | Non fait | — |
| 10.2 | Coupures, doublons, doubles envois, central indisponible | Non fait | — |
| 10.3 | Charge (normal, pic, rupture) avec hypothèses écrites | Non fait | — |
| C.1 | Contrat réécrit (`docs/INTEGRATION-CENTRALE.md`) + OpenAPI | Non fait | — |
| C.2 | Règles métier à faire valider par la scolarité | Fait | `docs/REGLES-A-VALIDER.md` : R1 email étudiant unique (cas sans email et adresse partagée), R2 email obligatoire, R3 rotation des mots de passe de démo, R4 autres unicités, R5 à R8 règles de calcul et d'absences ; validation par la scolarité à obtenir |

## B. Problèmes relevés à l'état des lieux (sections 1 à 10)

| ID | Problème | Statut | Preuve / commit |
|---|---|---|---|
| P1.1 | Lecture directe de la base depuis 34 fichiers hors services de domaine | Partiel | frontières définies (3.1) ; 17 fichiers `src/app` sortis vers des services de domaine (dette `src/app` vide, BASELINE vide) ; restent les services partagés `src/lib/*` qui lisent encore la base (étape 5 de l'ordre de réduction) |
| P1.2 | Frontière floue entre pages serveur, `src/lib` et API interne `/api/v1` | Non fait | — |
| P2.1 | SQLite sans migrations versionnées | Fait | PostgreSQL + migrations versionnées (étape 2.1 et 2.2), run 52006954059 |
| P2.2 | Index et contraintes d'unicité métier manquants | Fait | étape 2.3 : migration `20261226000300_indexes_unicite`, run 52010201897 |
| P2.3 | Données de démo en dur hors base (`demo-data.ts`, `teacher-schedule.ts`, `moi.ts`, `central-client.ts`…) | Non fait | — |
| P2.4 | Pas de tables pour configuration, calendrier, règles, options, séances | Partiel | table `ConfigurationEtablissement` créée (marque, calendrier, règles en JSON) ; restent les tables options, séances et surveillances (4.2) |
| P3.1 | `getConfigurationCentrale` appelé par `brand.ts` sur toutes les pages (mode http) | Non fait | — |
| P3.2 | `adapter-http.ts` dans le chemin des pages étudiant | Non fait | — |
| P3.3 | `CentralClient` HTTP dans le chemin des pages doctorant et enseignant | Non fait | — |
| P3.4 | `relais.ts` (PDF et fichiers) appelé pendant une consultation | Non fait | — |
| P4.1 | PDF officiels générés localement (documents, convocations, sanctions, annonces) | Non fait | — |
| P4.2 | Aucune copie locale versionnée ni annulation | Non fait | — |
| P4.3 | Contrôle de propriété sauté en mode http (relais) | Fait | le web contrôle l'accès lui-même avant le relais (annonces, pièces jointes, supports) ; chemin porté par l'étudiant pour documents, convocations, sanctions ; en-têtes acteur en complément ; tests parcours-droits-http et droits-web-http |
| P4.4 | Pas d'empreinte SHA-256 ; en-têtes `no-store`/`nosniff` incomplets | Fait | en-têtes `private, no-store` + `nosniff` + `Content-Length` + `X-Content-SHA256` (SHA-256 du contenu exact relayé) ; test integration-centrale |
| P5.1 | Aucune file sortante | Non fait | — |
| P5.2 | Aucune reprise ni nouvelle tentative | Non fait | — |
| P5.3 | Aucune déduplication (identifiant central, unicité) | Non fait | — |
| P5.4 | Aucune gestion de version, de date ou de conflit | Non fait | — |
| P5.5 | Aucun journal de synchronisation | Non fait | — |
| P5.6 | Aucune annulation ou suppression synchronisée | Non fait | — |
| P5.7 | Aucune API entrante authentifiée pour le central | Non fait | — |
| P6.1 | Cookie étudiant = identifiant en clair, non signé, non révocable | Fait | session opaque StudentSession |
| P6.2 | Session enseignant : jeton opaque, empreinte, révocation (référence) | Non fait | — |
| P6.3 | Limite des tentatives de connexion en mémoire (perdue au redémarrage) | Fait | table LoginAttempt + repli mémoire |
| P6.4 | Droits par fichier non vérifiés en mode http | Fait | étape 1.2 : contrôle local de propriété avant relais (annonces, pièces jointes, supports), identité de session dans le chemin, en-têtes acteur en complément ; test `tests/droits-web-http.test.ts` (central qui accepte tout → refus 403 du web) |
| P6.5 | Aucun test d'accès croisé entre utilisateurs | Fait | tests/parcours-droits.test.ts |
| P6.6 | Mots de passe de démonstration dans les seeds et l'historique Git | Fait | seeds neutralisés (variables d'environnement) ; rotation et historique documentés dans `docs/SECRETS-ROTATION.md` ; réécriture de l'historique non faite par choix (comptes de démo uniquement) |
| P7.1 | 8 tests central sur serveur simulé, sans routes réelles ni base | Non fait | — |
| P7.2 | 4 tests en échec sur `main` (menu doctorant) | Fait | corrigés |
| P7.3 | Pas de tests de parcours par rôle et de droits | Fait | tests/parcours-droits.test.ts |
| P7.4 | Pas de tests de coupure, doublon, double envoi, charge | Non fait | — |
| P8.1 | Mots de passe en clair dans `prisma/harmoniser.mjs`, `prisma/seed.mjs`, `prisma/seed-uam.mjs` | Fait | variables d'environnement |
| P8.2 | Ces mots de passe restent dans l'historique Git | Non fait | à signaler / rotation |
| P9.1 | Deux dépôts à synchroniser (`schoolapp` et `projet-cot-enseignant`) | Non fait | — |
| P9.2 | Écart du miroir : `src/app/enseignant/notes/teacher-notes.tsx` | Non fait | — |
| P10.1 | Écrans de détail sans bouton retour | Non fait | — |
| P10.2 | Pieds de page incohérents (écarts entre espaces et pages) | Non fait | — |
| P10.3 | Fenêtres d'appel et de notes à harmoniser | Non fait | — |
| P10.4 | « Prochain cours » peut afficher un cours déjà passé | Non fait | — |
| P10.5 | « Supports de cours » : libellé et comportement à vérifier | Non fait | — |
| P10.6 | Tiret ambigu dans les absences | Non fait | — |
| P10.7 | États vide, chargement et erreur incomplets | Non fait | — |
| P10.8 | Date de dernière mise à jour absente | Non fait | — |

## C. Compléments obligatoires

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| X1 | Empreinte SHA-256 des documents reçus ; en-têtes `private, no-store` et `nosniff` sur les fichiers | Fait | empreinte SHA-256 calculée sur le contenu reçu (`X-Content-SHA256`, `empreinteSha256` dans `relais.ts`) + en-têtes sur PDF et fichiers ; test integration-centrale |
| X2 | Suppressions et annulations synchronisées sans effacer l'historique | Non fait | — |
| X3 | `schoolapp` seul dépôt de référence ; écart `teacher-notes.tsx` noté, sans push au miroir | Non fait | — |
| X4 | Limite des tentatives de connexion conservée après redémarrage | Fait | table LoginAttempt + repli mémoire |

## D. Réparation de la branche `harmonisation` (décembre 2026)

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| R.1 | Restauration de `prisma/harmoniser.mjs` depuis le commit `3036679` puis réapplication de la modification (`MOT_DE_PASSE = process.env.DEMO_PASSWORD`) | Fait | commit `046837c` |
| R.2 | Envoi des changements manquants de `prisma/schema.prisma` (`StudentSession`, `LoginAttempt`, relation `sessions StudentSession[]` dans `Student`) | Fait | commit `46b31c5`, `265b4d1` puis fix final |
| R.3 | Envoi des changements manquants de `src/app/actions.ts` (helpers `getAttempt`/`setAttempt`/`clearAttempt`, import, logout) | Fait | commit `19b6e5d`, correctif `clearAttempt` |
| R.4 | Envoi des changements manquants de `prisma/seed.mjs` et `prisma/seed-uam.mjs` (mots de passe via `process.env`) | Fait | commit `87e8d8e` |
| R.5 | En-têtes `private, no-store` et `nosniff` sur les routes PDF et fichiers | Fait | commits `ef60c57`, `5d864b2`, `bef6f86`, `acacd63`, `f70f297` |
| R.6 | Vérification locale : `npx tsc --noEmit` OK, `npx vitest run` = 19 fichiers passés + 1 ignoré, 262 tests passés, 0 échec | Fait | exécuté dans la VM |
| R.7 | Vérification distante : GitHub Actions (typecheck, build, tests) sur la branche `harmonisation` | Fait | run `51899373001` : tous les pas verts |
| R.8 | Comparaison branche distante / travail local fichier par fichier | Fait | fichiers restaurés depuis `3036679` puis patchés |
| R.9 | Suppression des workflows temporaires de réparation (CI conservée) | Fait | seul `.github/workflows/harmonisation-ci.yml` reste |
| R.10 | Mise à jour de ce fichier | Fait | ce commit |
| R.11 | Restauration des 6 tests perdus de `tests/co-encadrement.test.ts` (262 tests réussis) + spec Playwright `captures-reference.spec.ts` + workflow de captures | Fait | commit `c272fc4` |
| R.12 | Correction captures avant (mots de passe seed ancien `SchoolApp2026` / `TeacherDemo2026!`) + cohérence session étudiante opaque (`loginAction` utilise `createStudentSession`) ; CI verte (run 51908009469) et captures (run 51908009485, artifacts avant/après) | Fait | commit `e14c1d1` |
| R.13 | Étape 2.1 PostgreSQL en développement : schema provider postgresql, CI et captures sur service postgres:16, compatibilité SQLite désactivée sur Postgres ; CI run 51909097437 (succès) et captures run 51909097455 (succès) | Fait | commits `00fc980`, `320802e` |
| R.14 | Étape 2.2 migrations versionnées : `prisma/migrations` (4 migrations : tables en 2 parties, index, clés étrangères) ; CI et captures sur `prisma migrate deploy`, base shadow + contrôle de dérive sans écart ; CI run 52006954059 (succès) et captures run 52006954052 (succès) | Fait | commits `ecabacc`, `cb71e99`, `f7d0dc7`, `1b0da99` |
| R.15 | Étape 2.3 index et contraintes d'unicité : migration `20261226000300_indexes_unicite` (email étudiant unique, index `Resource(courseId)`, `DocumentDownload(studentId)`, `Filiere(campagneId)`) ; contrôle de dérive sans écart ; CI run 52010201897 (succès) et captures run 52010201903 (succès) | Fait | commits `f563804`, `dd76d36` |
| R.17 | Étape 3.1 frontières de modules : `docs/ARCHITECTURE-MODULES.md` + `tests/frontieres-modules.test.ts` (dette d'accès direct à la base gelée, 17 fichiers `src/app`) | Fait | commit `d1d0e40` |
| R.18 | Étape 3.2 lots 1-2 : services `planning` et `discipline`, routes et action appelantes sans accès base (dette gelée réduite à 11 fichiers) ; alias `server-only` pour vitest (corrige CI) ; contrôle local tsc OK, 269 tests passés ; CI run 52018597503 (succès) et captures run 52018597523 (succès) ; aucun écran modifié | Fait | commits `4486161`, `71afe8d`, `932bdf0` |
| R.16 | Terminaison des points partiels : 1.2/P6.4/P4.3 contrôle de propriété en mode http (chemin porté par l'étudiant, en-têtes acteur vérifié, supports relayés), P4.4/X1 empreinte SHA-256 et taille relayées, P6.6 rotation documentée, C.2 règles à valider (dont email étudiant unique) ; CI run 52013852016 (succès) et captures run 52013852019 (succès) | Fait | commits `e4950dd`, `81e48d8`, `8317f23`, `112320f`, `92866dc` |
| R.19 | Étape 3.2 terminée : dette `src/app` ramenée de 11 à 0 fichier (services annonces, fichiers, absences, documents, notes, comptes, étudiants ; actions, pages et routes appelantes migrées ; BASELINE vide) ; 1.2/P6.4 renforcés : le web vérifie lui-même les droits sur les annonces, les pièces jointes et les supports avant tout relais http, avec test où le central simulé accepte tout et le web refuse 403 ; contrôle local tsc OK, 272 tests passés ; CI run 52032280276 (succès), captures run 52032280323 ; aucun écran modifié visuellement | Fait | commits `62b6df7`, `952f28b`, `c61926f`, `385b706`, `f56c54e`, `d381d54`, `103a758`, `5c9fb65`, `879920e`, `21ade37`, `55f1a9f`, `a5f306d` |
| R.20 | Étape 4.1 (partiel) : configuration en base (`ConfigurationEtablissement`, migration, service, lecture par `getBrand`, partie client-safe `brand-base.ts`), test 3 cas, build Next vérifié ; CI run 52035967335 (succès), captures run 52035967283 (succès) ; reste seeds + calendrier lu par les écrans | Fait | commits `31c3c3d`, `a534fc7`, `6f180a3`, `f2871c4` |
| R.21 | Étape 4.1 terminée : seed de configuration (`configuration-demo.mjs` appelé par `seed.mjs`), calendrier en base lu par les écrans (`calendrier.ts`, `calendrier-server.ts`, `BrandProvider`, services, actions, routes, sélecteur de semaines), `teacher-schedule.ts` sans aucune date en dur ; test 4 cas ; contrôle local tsc OK, 276 tests passés, build OK ; CI run 52041328189 (succès), captures run 52041328243 (succès) ; comparaison pixel des captures avant/après : 375 étudiant 16,4 % (sous-titre harmonisé + « Prochain cours » visible), 1456 étudiant 1,1 % (sous-titre, « Choix de parcours », « MAT3011 (Amphi 1) »), 375 enseignant 0,07 % (« + FAST »), 1456 enseignant 2,3 % (« FAST » dans le sous-titre) — écarts voulus de l'harmonisation, aucune régression ni date modifiée | Fait | commits `e72205e`, `d247f90`, `641adfa`, `99ee092`, `d436265` |
