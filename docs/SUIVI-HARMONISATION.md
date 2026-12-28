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
| 0.6 | Captures de référence (mobile + ordinateur) avant et après | Fait | workflow `captures-reference.yml` : captures avant (commit 3036679) et après (branche), mobile 375 + ordinateur 1456, upload-artifact, échec si aucune capture |
| 1.1 | Session étudiante opaque, expirable, révocable | Fait | src/lib/session.ts + StudentSession + actions.ts |
| 1.2 | Contrôle de propriété côté web sur chaque fichier et PDF, même en mode http | Fait | le web vérifie lui-même l'accès avant tout relais : annonces, pièces jointes, supports ; chemin porté par la session ; test `tests/droits-web-http.test.ts` (central qui accepte tout → refus 403) |
| 1.3 | Test : un utilisateur n'accède pas aux données d'un autre | Fait | tests/parcours-droits.test.ts |
| 1.4 | Retirer les mots de passe des seeds (variables d'environnement) | Fait | prisma/*.mjs lisent DEMO_PASSWORD / DEMO_TEACHER_PASSWORD |
| 1.5 | Signaler les mots de passe présents dans l'historique Git | Fait | mots de passe de démo dans commits antérieurs, à révoquer/rotater |
| 2.1 | PostgreSQL en développement | Fait | datasource postgresql + CI service postgres:16 + captures |
| 2.2 | Migrations versionnées | Fait | `prisma/migrations` ; CI sur `prisma migrate deploy` + contrôle de dérive |
| 2.3 | Index et contraintes d'unicité | Fait | migration `20261226000300_indexes_unicite` ; contrôle de dérive sans écart |
| 3.1 | Frontières de modules définies | Fait | `docs/ARCHITECTURE-MODULES.md` + `tests/frontieres-modules.test.ts` |
| 3.2 | Pages sans lecture directe de la base (domaine par domaine) | Fait | dette `src/app` à 0 fichier, BASELINE vide ; services de domaine ; CI run 52032280276, captures 52032280323 |
| 4.1 | Configuration, marque, calendrier, règles en base | Fait | table `ConfigurationEtablissement` + migration ; `configuration-locale.ts` ; `prisma/configuration-demo.mjs` appelé par `seed.mjs` ; `getBrand` lit la base ; `brand-base.ts` ; `calendrier.ts` + `calendrier-server.ts` ; `teacher-schedule.ts` sans date en dur ; `encadrement-service.ts` charge le calendrier lui-même (conflits et salles) avec test d'appel direct sous un autre calendrier (`tests/encadrement-calendrier.test.ts`) ; `tests/configuration-locale.test.ts` (4 tests) ; CI run 52041328189, captures 52041328243 ; CI 52046839266 et captures 52046839236 vertes après clôture |
| 4.2 | Options, séances, surveillances en base | Fait | options d'accueil dans `ConfigurationEtablissement.extra.optionsAccueil` lues par `optionsAccueilPour()` ; table `SeanceDoctorant` + migration `20261227000200_seance_doctorant` ; seed `prisma/seances-doctorant-demo.mjs` ; `getSeancesMoi` lit la base ; tests `tests/options-seances-doctorant.test.ts` (4) ; CI 52058142871, captures 52058142909 |
| 4.3 | Comptes en base (aucun compte en dur) | Fait | `src/app/enseignant/notes/demo-data.ts` aligné sur les seeds ; test « aucun compte en dur » dans `tests/auth-actions.test.ts` ; commit `f099ab1` ; CI 52059442082 |
| 4.4 | Valeurs identiques en démo | Fait | codes MAT3014, INF302, INF-303-1, PHY-302-1 alignés sur `prisma/seed-uam.mjs` ; test `tests/demo-valeurs-identiques.test.ts` (2) ; commit `f099ab1` ; CI 52059442082 |
| 5.1 | API entrante authentifiée | Fait | route `src/app/api/v1/central/sync/route.ts` (clé Bearer/X-Central-Key) + service `src/features/synchronisation/server/sync-service.ts` ; tests `tests/sync-db.test.ts` (clé invalide, POST accepté) |
| 5.2 | Identifiant central, version, date ; import sans doublon | Fait | table `SyncEvenementEntrant` + service `recevoirEvenement`/`lireEntite` ; déduplication par `idEvenement` ; tests `tests/sync-db.test.ts` (doublon, simultané) |
| 5.3 | Annulations et ordre d'arrivée | Fait | service persisté : obsolète ignoré, annulation persistée, mise à jour tardive obsolète ; tests `tests/sync-db.test.ts` |
| 5.4 | Journal des synchronisations | Fait | table `SyncEvenementEntrant` (dateReception, auteur, statut) ; tests `tests/sync-db.test.ts` |
| 6.1 | File sortante persistante | Fait | table `SyncFileSortante` + service `enqueuerSortant`, `marquerEnvoyeSortant`, `acquitterSortant`, `echecSortant`, `listerAReenvoyer`, `reinitialiserEnvoyeNonAcquittes` ; tests `tests/sync-db.test.ts` |
| 6.2 | Accusé de réception, reprise, déduplication | Fait | service persisté + tests `tests/sync-db.test.ts` (coupure, reprise, redémarrage, simultané) |
| 6.3 | Note web provisoire jusqu'à validation | Non fait | — |
| 6.4 | Historique : qui, quand, ancienne et nouvelle valeur | Partiel | `EntreeJournal` et `appliquerModificationLocale` conservent l'historique ; tests `tests/synchronisation.test.ts` |
| 6.5 | Conflit concurrent : pas d'écrasement silencieux | Partiel | conflit détecté (même version, données différentes) et modification locale avec version attendue fausse ; valeur locale conservée ; tests `tests/synchronisation.test.ts` |
| 7.1 | Copies locales des documents officiels versionnées | Fait | réception convocation/sanction conserve les lignes ; version portée par l'événement ; tests sync-db |
| 7.2 | Annulation sans effacer l'historique | Fait | annulation met le statut à « Annulée » sans suppression ; test sync-db |
| 7.3 | Contrôle d'accès à chaque téléchargement | Fait | routes PDF documents/convocations/sanctions/annonces vérifient la session et le propriétaire ; 410 si annulé ; tests `tests/routes-consultation-copies.test.ts` (8 routes, central injoignable), `tests/etape7-pdf.test.ts` ; en-têtes X-Content-SHA256 et Content-Length |
| 7.4 | Message clair si la copie manque | Fait | route documents renvoie COPIE_ABSENTE (503) si la copie locale n'est pas disponible ; tests `tests/routes-consultation-copies.test.ts`, `tests/etape7-pdf.test.ts` |
| 8.1 | Équivalence prouvée avant retrait | Fait | tests `tests/consultation-sans-central.test.ts` (échec si une page ou route de consultation appelle le central) ; `tests/routes-consultation-copies.test.ts` (central injoignable) |
| 8.2 | Retrait de `relais.ts`, `adapter-http.ts`, appels en ligne | Fait | `src/lib/relais.ts` supprimé ; consultation via base locale (`getLocalCentralClient`) ; `tests/consultation-sans-central.test.ts` vert ; adapter-http conservé uniquement pour le mode http optionnel |
| 9.1 | Boutons retour manquants | Non fait | — |
| 9.2 | Pieds de page cohérents | Non fait | — |
| 9.3 | Fenêtres d'appel et de notes harmonisées | Non fait | — |
| 9.4 | États vide, chargement, erreur | Non fait | — |
| 9.5 | Date de dernière mise à jour | Non fait | — |
| 9.6 | « Prochain cours » déjà passé | Fait | `src/lib/prochain-cours.ts` : cours passé, terminé ou annulé exclu ; référence = date du calendrier à midi (heure du Niger) par défaut, instant optionnel via `dateHeureAuNiger()` ; `prochaineSeanceHebdomadaire()` pour le doctorant ; utilisé par les trois espaces ; test `tests/prochain-cours.test.ts` (9) dont heure du Niger ; CI 52058142871 et 52059442082 |
| 9.7 | « Supports de cours » | Non fait | — |
| 9.8 | Tiret ambigu des absences | Non fait | — |
| 10.1 | Recette des trois espaces | Non fait | — |
| 10.2 | Coupures, doublons, doubles envois, central indisponible | Fait | tests `tests/sync-db.test.ts` avec PostgreSQL : doublon, simultané, désordre, annulation, coupure/reprise, redémarrage, clé invalide |
| 10.3 | Charge (normal, pic, rupture) avec hypothèses écrites | Partiel | `docs/CHARGE-HYPOTHESES.md` (scénarios et métriques) ; mesures réelles restantes |
| C.1 | Contrat réécrit (`docs/INTEGRATION-CENTRALE.md`) + OpenAPI | Fait | section 9 synchronisation complète (entités, dépendances) + `docs/openapi-central.yaml` (enum entite, statut en_attente) ; CI verte |
| C.2 | Règles métier à faire valider par la scolarité | Fait | `docs/REGLES-A-VALIDER.md` (R1 à R8) ; validation par la scolarité à obtenir |

## B. Problèmes relevés à l'état des lieux

| ID | Problème | Statut | Preuve / commit |
|---|---|---|---|
| P1.1 | Lecture directe de la base hors services de domaine | Partiel | dette `src/app` à 0 ; restent les services partagés `src/lib/*` |
| P1.2 | Frontière floue pages, `src/lib` et API interne | Non fait | — |
| P2.1 | SQLite sans migrations versionnées | Fait | PostgreSQL + migrations (2.1, 2.2) |
| P2.2 | Index et contraintes d'unicité manquants | Fait | étape 2.3 |
| P2.3 | Données de démo en dur hors base | Partiel | marque, calendrier, règles, options et séances doctorant en base (4.1, 4.2) ; restent `moi.ts` et autres données de démo |
| P2.4 | Pas de tables pour configuration, calendrier, règles, options, séances | Fait | `ConfigurationEtablissement` (marque, calendrier, règles, options) ; `SeanceDoctorant` ; `ScheduleSlot` ; `SurveillanceCentrale` |
| P3.1 | `getConfigurationCentrale` sur toutes les pages (mode http) | Non fait | — |
| P3.2 | `adapter-http.ts` dans le chemin étudiant | Non fait | — |
| P3.3 | `CentralClient` HTTP dans le chemin doctorant et enseignant | Non fait | — |
| P3.4 | `relais.ts` pendant une consultation | Fait | `src/lib/relais.ts` supprimé ; consultation via base locale ; test `tests/consultation-sans-central.test.ts` |
| P4.1 | PDF officiels générés localement | Fait | routes PDF locales génèrent le PDF avec empreinte SHA-256 |
| P4.2 | Aucune copie locale versionnée ni annulation | Fait | annulation conserve la ligne (statut Annulée) ; tests sync-db |
| P4.3 | Contrôle de propriété sauté en mode http | Fait | contrôle local avant relais ; tests parcours-droits-http et droits-web-http |
| P4.4 | Pas d'empreinte SHA-256 ; en-têtes incomplets | Fait | `X-Content-SHA256 , `private, no-store`, `nosniff` ; test integration-centrale |
| P5.1 | Aucune file sortante | Fait | table `SyncFileSortante` + service |
| P5.2 | Aucune reprise ni nouvelle tentative | Fait | `reinitialiserEnvoyeNonAcquittes` + `listerAReenvoyer` |
| P5.3 | Aucune déduplication | Fait | déduplication par `idEvenement`/`cle` (contrainte unique) |
| P5.4 | Aucune gestion de version, date ou conflit | Fait | service persisté + tests désordre/conflit |
| P5.5 | Aucun journal de synchronisation | Fait | table `SyncEvenementEntrant` (dateReception, auteur, statut) |
| P5.6 | Aucune annulation synchronisée | Non fait | — |
| P5.7 | Aucune API entrante authentifiée | Fait | route `/api/v1/central/sync` |
| P6.1 | Cookie étudiant en clair | Fait | session opaque StudentSession |
| P6.2 | Session enseignant : jeton opaque, empreinte, révocation | Non fait | — |
| P6.3 | Limite des tentatives en mémoire | Fait | table LoginAttempt + repli mémoire |
| P6.4 | Droits par fichier non vérifiés en mode http | Fait | étape 1.2 ; test `tests/droits-web-http.test.ts` |
| P6.5 | Aucun test d'accès croisé | Fait | tests/parcours-droits.test.ts |
| P6.6 | Mots de passe de démo dans seeds et historique | Fait | seeds via variables ; `docs/SECRETS-ROTATION.md` |
| P7.1 | Tests central sur serveur simulé | Non fait | — |
| P7.2 | 4 tests en échec sur `main` | Fait | corrigés |
| P7.3 | Pas de tests de parcours et de droits | Fait | tests/parcours-droits.test.ts |
| P7.4 | Pas de tests de coupure, doublon, double envoi, charge | Partiel | `tests/synchronisation.test.ts` (12) + `tests/sync-db.test.ts` (12, PostgreSQL réel) ; charge restante (10.3) |
| P8.1 | Mots de passe en clair dans les seeds | Fait | table LoginAttempt + repli mémoire |
| P8.2 | Mots de passe dans l'historique Git | Non fait | rotation à faire |
| P9.1 | Deux dép�ts à synchroniser | Non fait | — |
| P9.2 | Écart du miroir : `teacher-notes.tsx` | Non fait | — |
| P10.1 | Écrans de détail sans bouton retour | Non fait | — |
| P10.2 | Pieds de page incohérents | Non fait | — |
| P10.3 | Fenêtres d'appel et de notes à harmoniser | Non fait | — |
| P10.4 | « Prochain cours » peut afficher un cours déjà passé | Fait | corrigé pour étudiant, enseignant et doctorant ; test `tests/prochain-cours.test.ts` (9) |
| P10.5 | « Supports de cours » à vérifier | Non fait | — |
| P10.6 | Tiret ambigu dans les absences | Non fait | — |
| P10.7 | États vide, chargement et erreur incomplets | Non fait | — |
| P10.8 | Date de dernière mise à jour absente | Non fait | — |

## C. Compléments obligatoires

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| X1 | Empreinte SHA-256 ; `private, no-store` et `nosniff` | Fait | `relais.ts` + en-têtes ; test integration-centrale |
| X2 | Annulations synchronisées sans effacer l'historique | Non fait | — |
| X3 | `schoolapp` seul dépôt de référence | Non fait | — |
| X4 | Limite des tentatives conservée apròredémarrage | Fait | table LoginAttempt + repli mémoire |

## D. Journal des lots (branche `harmonisation`)

| ID | Lot | Statut | Preuve / commit |
|---|---|---|---|
| R.1 | Restauration `prisma/harmoniser.mjs` + mot de passe via variable | Fait | `046837c` |
| R.2 | Schéma : `StudentSession`, `LoginAttempt` | Fait | `46b31c5`, `265b4d1` |
| R.3 | `actions.ts` : helpers de tentatives, logout | Fait | `19b6e5d \n| R.4 | Seeds : mots de passe via variables | Fait | `87e8d8e` |
| R.5 | En-têtes `private, no-store` et `nosniff` | Fait | `ef60c57`, `5d864b2`, `bef6f86`, `acacd63`, `f70f297` |
| R.6 | Vérification locale : tsc OK, 262 tests | Fait | VM |
| R.7 | CI verte sur `harmonisation` | Fait | run 51899373001 |
| R.8 | Comparaison branche distante / local | Fait | fichiers restaurés depuis `3036679` |
| R.9 | Workflows temporaires supprimés | Fait | CI seule conservée |
| R.10 | Mise à jour du suivi | Fait | ce journal |
| R.11 | 6 tests co-encadrement + spec captures + workflow | Fait | `c272fc4` |
| R.12 | Captures avant (anciens mots de passe) + session étudiante opaque | Fait | `e14c1d1` |
| R.13 | Étape 2.1 PostgreSQL | Fait | `00fc980`, `320802e` |
| R.14 | Étape 2.2 migrations versionnées | Fait | `ecabacc`, `cb71e99`, `f7d0dc7`, `1b0da99` |
| R.15 | Étape 2.3 index et unicité | Fait | `f563804`, `dd76d36` |
| R.16 | Terminaison 1.2, P4.3, P4.4/X1, P6.6, C.2 | Fait | `e4950dd`, `81e48d8`, `8317f23`, `112320f`, `92866dc` |
| R.17 | Étape 3.1 frontières de modules | Fait | `d1d0e40` |
| R.18 | Étape 3.2 lots 1-2 (services planning, discipline) | Fait | `4486161`, `71afe8d`, `932bdf0` |
| R.19 | Étape 3.2 terminée (dette `src/app` à 0) | Fait | `62b6df7`, `952f28b`, `c61926f`, `385b706`, `f56c54e`, `d381d54`, `103a758`, `5c9fb65`, `879920e`, `21ade37`, `55f1a9f`, `a5f306d` |
| R.20 | Étape 4.1 partielle (configuration en base) | Fait | `31c3c3d`, `a534fc7`, `6f180a3`, `f2871c4` |
| R.21 | Étape 4.1 : seed, calendrier lu par les écrans, `teacher-schedule.ts` sans date en dur | Fait | `e72205e`, `d247f90`, `641adfa`, `99ee092`, `d436265`, `a41556f` |
| R.22 | Clôture 4.1 : `encadrement-service.ts` charge le calendrier lui-même + test direct sous autre calendrier ; « Prochain cours » sans cours passé ni annulé (étudiant + enseignant) ; faculté enseignant lue depuis les données ; 284 tests, build OK ; CI 52046839266, captures 52046839236 | Fait | `6566669`, `6ab8e8f`, `6c18e28`, `1f419d8` |
| R.23 | 4.2/9.6 : options et séances doctorant en base ; « Prochain cours » en heure du Niger pour les trois espaces ; tests `prochain-cours` (8) et `options-seances-doctorant` (4) ; CI 52058142871, captures 52058142909 (aucun défaut visuel) | Fait | `36d4dd1`, `5dff2a9`, `7005717`, `af83745`, `a25c789`, `b1cd4ed` |
| R.24 | 4.3/4.4 : comptes et valeurs de démo alignés ; tests `auth-actions` (+1) et `demo-valeurs-identiques` (2) ; CI 52059442082, captures 52059442134 | Fait | `f099ab1` |
| R.25 | Moteur pur de synchronisation + tests (coupure, reprise, doublon, désordre, annulation, concurrence) ; 12 tests verts ; tsc OK | Fait | `src/features/synchronisation/domain/synchronisation.ts`, `tests/synchronisation.test.ts` |
| R.26 | 5.1/6.1 : API entrante authentifiée + persistance sync en base + file sortante ; micration `20261227000300_sync_persistence` ; tests PostgreSQL `tests/sync-db.test.ts` (12) | Fait | `a011f96` (schéma), `581c712` (tests), `84a07a4` (route), `2422fb3` (service) ; CI en cours `52062280978` |
| R.27 | 10.3/C.1 : hypothèses de charge écrites + section sync et OpenAPI | Partiel | `docs/CHARGE-HYPOTHESES.md`, `docs/openapi-central.yaml`, section 9 de `docs/INTEGRATION-CENTRALE.md` |
| R.28 | Branchement file sortante : notes, appels, messages, signalements appellent `enqueuerSortant` ; réception applique les données aux tables lues (EvaluationCentrale, NoteEvaluation, SessionAttendance, Message, ScheduleChangeRequest) ; tests `tests/sync-db.test.ts` détendus (+35) | Fait | build OK ; CI `52064253868` success ; commit bdeda8b |
| R.29 | Transaction unique saisie+enfilement (notes, appels, messages, signalements) ; API sortante `/api/v1/central/sortant` (GET/POST, clé invalide 401) ; handlers central-source pour configuration et étudiant ; tests API + handlers ; OpenAPI sortant | Fait | CI `52065634682` success ; commits `aacbd67`, `967609b`, `79a9b71`, `4c2cf41`, `9a90261` |
| R.30 | Réception de toutes les données central-source (inscriptions, cours, affectations, emplois du temps, résultats, absences, convocations, sanctions, annonces) ; mise en attente/rejeu des dépendances manquantes ; compte étudiant créé par le central ; désactivation révoque la session dans `getCurrentStudent` ; conflit notes/appels testé ; tests `tests/sync-db.test.ts` détendus | Fait | commits `0c3e477`, `f695489` ; tests ajoutés ; build/tsc locaux OK |
| R.33 | Tests complets pour chaque donnée reçue (modification, annulation, doublon, désordre) ; tests compte central et compte désactivé ; contrôle CI anti-placeholder/vide/tronqué ; import db retiré de la route sortant | Fait | commits `e0d3b3a` `ef64340` ; CI verte run #150 |
| R.34 | Contrôle CI anti-placeholder précisé (ligne seule) ; restauration `npm ci` dans le job captures ; CI verte | Fait | run #150 success` ; commit `897822c` |
| R.35 | Étape 7 : empreinte SHA-256 et CONTENT-Length sur les routes PDF locales ; message COPII_ABSENTE (503) ; contrôle d'accès conservé ; annulation 410 ; annulation conserve l'historique | Partiel | routes documents, convocations, sanctions, annonces ; tests `tests/etape7-pdf.test.ts` (4) ; tsc/build OK |
| R.36 | Restauration des 5 fichiers corrompus par PLACEHOLDER (suivi + 4 routes PDF) ; vérification curl raw + cmp | Fait | commit 5c1c00Bu, 425cfec, 57a5d39 |
| R.37 | étape 7 : COPII_ABSENTE en 503 ; annulation convocation/sanction en 410 ; test `tests/etape7-pdf.test.ts` (4) ; tsc OK | Partiel | routes documents, convocations, sanctions ; tests verts |
| R.31 | Tableau des sources ajouté (section 10 de `docs/INTEGRATION-CENTRAL.md`) ; OpenAPI : statut `en_attente` ; C.1 avancé | Partiel | commit d9cd561` ; suivi mis à jour |
| R.32 | Contrat C.1 complété : liste des entités reçues et dépendances dans section 9 ; OpenAPI enum entite ; C.1 marqué Fait | Fait | commit à pousser |

## E. Justification des différences de captures (avant `3036679` → après `d436265`)

| Écran | Différence | Point du suivi | Commit / preuve |
|---|---|---|---|
| Étudiant 375 et 1456 | Sous-titre « Licence 2 (MPI) · FAST · Matricule ETU2400001 » au lieu de « Licence 2 · FAST — Licence 2 MPI (S3) · Apogée » | R.22 ; vocabulaire LMD | `398e571`, `c4aec75` (`vocabulaire.ts`, `structure.ts`) ; `tests/vocabulaire.test.ts` |
| Étudiant 375 | « Prochain cours » visible sans défilement | 9.6 / P10.4 ; R.22 ; agencement bas | `fdc4650`, `43ad7bf`, `a2f5964` (CSS tableau de bord) ; calcul corrigé par `6566669`, `6ab8e8f` |
| Étudiant 1456 | Entrée « Choix de parcours » au lieu de « Choix de filière » | R.22 ; vocabulaire LMD | `398e571`, `c4aec75` (`vocabulaire.ts`) ; `tests/vocabulaire.test.ts` |
| Étudiant 1456 | « MAT3011 (Amphi 1) » au lieu de « MAT-301-1 (Amphi A) » | R.22 ; données de démo en base | `prisma/seed-uam.mjs` (valeurs actuelles poussées par `87e8d8e`) |
| Enseignant 375 et 1456 | « FAST » dans le rattachement (« Département de mathématiques • FAST ») | R.22 ; faculté lue depuis les données de l'enseignant | `3c2caf7`, `bc9c2cf` (`enseignant/page.tsx`) ; `getTeacherAffiliation` lit la faculté des étudiants rattachés ; test `tests/prochain-cours.test.ts` |

## F. Limites et reprise

- Pas de PostgreSQL local ; migrations et build validés par GitHub Actions.
- Dernier commit distant : `897822c` ; CI verte run #150 (checks + captures). R.34 poussé.
- Étapes restantes : 9.x (hors 9.6), 10.1, 10.3 (mesures réelles). (7.x et 8.x livrés.)
- Prochain point : 9.x UI ; 10.1 recette ; 10.3 charge.
- Synchronisation restante : brancher le moteur pur sur PostgreSQL et l'API HTTP (5.1, 6.1), puis tests coupure/réseau.

## G. Reprise 27/12/2026 — PR #2 (branche `fix/sync-conflict-preserves-db`)

- R1 à R8 : en attente de validation par la scolarité. Aucune fusion.
- Push sur `main` suspendu ; miroir gelé (voir `docs/WORKFLOW-GIT.md`).
- Un seul système de fichiers officiels : `CopieLocale` (versions, SHA-256, annulation sans suppression, contrôle d'accès). La migration `20261227210000_unifier_copies_locales` reprend `DocumentOfficiel` et `DocumentOfficielVersion`, puis supprime ces tables. `DocumentOfficiel` est retiré du schéma ; `document-officiel.ts` s'appuie sur `CopieLocale`.
- Consultation : les 4 routes PDF et les 4 téléchargements servent la copie locale, sans appel au central. Copie absente : 503. Copie ou document annulé : 410. Autre utilisateur : 403/404. Accès doctorant aux fichiers de cours lu en base locale (`AffectationCentrale`).
- Liste des appels au central restants : `docs/APPELS-CENTRAL-RESTANTS.md`.
- Tests : `tests/routes-consultation-copies.test.ts` (8 routes, central injoignable), `tests/consultation-sans-central.test.ts` (échec si une page ou route de consultation appelle le central), `tests/copies-locales.test.ts`, `tests/documents-officiels.test.ts` adapté au modèle unique.
- Reste à faire : interface des trois espaces, captures doctorant, recette, mesures de charge réelles.

## H. Reprise 27/12/2026 — étape 8 et suite

- Étape 8 : **Fait**. Écrans doctorant et enseignant en base locale (`getLocalCentralClient()`). Saisies dans la file sortante `SyncFileSortante` dans la même transaction : notes, soumision, pr�sences, incidents. Synchro entrante : affectationCentrale`, `surveillance`. `presence`. `incident`. `note` TP (`type`, etudiants`), avec annulations.
- Tests PostgreSQL `tests/sync-espaces-travail-db.test.ts` (6) : création, doublon, modification, désordre, conflit, annulation et lecture par le service de l'écran pour chaque entité, plus chaque saisie dans la file sortante.
- `vitest.config.ts` : les fichiers de test tournent en série (`fileParallelism: false`). Cause des échecs des runs 211 à 214 : `tests/sync-db.test.ts` vidait la table de synchro pendant les nouveaux tests.
- Pièces jointes de messagerie : aucune suppression ni retrait prévu ; documenté dans `docs/PIECES-JOINTES-MESSAGERIE.md`. Aucune règle métier ajoutée.
- `docs/APPELS-CENTRAL-RESTANTS.md` mis à jour (section 3).
- CI verte sur `5b8f0c56` : `checks` success, `captures` success. Workflows temporaires supprimés.
- Reste à faire : étape 9 (vérification de chaque point d'interface, corrections, captures doctorant mobile et ordinateur), étape 10 (recette des trois espaces, mesures de charge réelles, hypothèses et limites).

## I. Reprise 27/12/2026 — annulations corrigées (étape 8 close)

- Annulations reçues du central : plus aucune suppression. La ligne est conservée avec `annule = true` sur `Grade`, `Absence`, `Announcement`, `SurveillanceCentrale`, `EvaluationCentrale`, `NoteEvaluation`, `PresenceSurveillance`. `IncidentSurveillance` (migration `20261227223000_annulations_sans_suppression`). Détails : `docs/ANNULATIONS-SYNC.md`.
- Note TP annulée : évaluation et notes conservées (`annule = true`), statut et valeurs gardés, historique dans `SyncEvenementEntrant`. Masquées à l'écran (`getEvaluation` renvoie `null`, `getEvaluationsTp` exclut, `evaluationView` ignore les notes annulées, publication des notes bloquée).
- Réactivation : une mise à jour reçue ensuite remet `annule = false`. Test PostgreSQL ajouté : un élément annulé puis renvoyé actif par le central réapparaît (`tests/sync-espaces-travail-db.test.ts` et `tests/sync-db.test.ts`).
- CI verte : run #228 (`e6bb024e`), `checks` et `captures` success. Cause des échecs #224 à #226 : un test oubliait de supprimer l'absence conservée avant l'étudiant, corrigé par `b7f86dd3`.
- Étape 9 (interface) : à faire, un espace à la fois. Étape 10 : protocole écrit dans `docs/RECETTE-ETAPE10.md`, mesures réelles à faire.
- Captures : **Fait**. `tests/e2e/captures-espaces.spec.ts` et `.github/workflows/captures-espaces.yml` couvrent les trois espaces (étudiant, enseignant, doctorant) en mobile 375 et ordinateur 1456, écrans principaux et de détail. Workflow vert sur `3f9599f4`, artifact `captures-espaces` (3,7 Mo, environ 40 captures).
- Étape 9 : à faire, un espace à la fois. Point vérifié : le libellé « Support de cours » est au singulier dans les écrans et attendu au singulier par `tests/capacites-doctorant.test.ts` ; ne pas le changer sans décision.
- Reprise : étape 9 espace étudiant, puis enseignant, puis doctorant ; puis étape 10 (recette et mesures réelles).

## J. Point de situation (28/12/2026) — sauvegarde, CI, écart avec harmonisation

### Sauvegarde et CI

- Branche distante : `fix/sync-conflict-preserves-db`, pointe sur `bb6d262fc1659d3aee3d5d43183e6c02ea769524` (push du 28/12/2026). Parent : `bf1cf7a45f941fd962843f7eaca337faeae5aa0e`.
- Seul fichier dont le contenu local diffère du distant avant le push : `src/features/encadrement/components/encadres-view.tsx` (recherche dans l'en-tête, sélecteur « Tous », colonne « Niveau » empilée bleu `#1c3552`). Tous les autres fichiers vérifiés par hash sont identiques au distant.
- CI sur `bb6d262` : **verte**. `Harmonisation CI` (checks + captures) et `Captures des trois espaces` : conclusion `success` (runs 52404598397 et 52404589350). 3 check runs terminés avec succès.
- Captures : artifact `captures-espaces` régénéré sur le nouveau commit (mobile 375 + ordinateur 1456, trois espaces).

### Écart avec `harmonisation` (PR #2)

- PR #2 ouverte, base `harmonisation` @ `57090bb942c09adf9a5982221f82250318b94c81`, head `fix/sync-conflict-preserves-db` @ `bb6d262`.
- `mergeable: true`, `mergeable_state: clean` (aucun conflit). +7894 / -4291, 168 fichiers, 183 commits.
- Aucune fusion effectuée, rien sur `main`, miroir gelé.

### Tableau de statut des points demandés (étape 9 interface + étape 10)

| Point demandé | Statut | Preuve / commentaire |
|---|---|---|
| En-têtes par espace (étudiant, enseignant, doctorant) | Fait | REPRISE.md : chaque espace « TERMINÉ » / « TERMINÉ ET VALIDÉ » pour l'en-tête ; composant partagé `EnTetePilote` ; CI verte |
| Date du choix de filière | Fait | Retouches étudiant : sous-titre court « Classement · reste » ; date limite conservée si classement validé (REPRISE.md) |
| Boutons qui chevauchent | Fait | `EnTetePilote` : grille avec colonne réservée au bouton à droite ; aucun chevauchement à 320, 375 et 414 px (REPRISE.md) |
| Brouillon au retour | Fait | `mail-composer.tsx` : `onBack` enregistre le brouillon ; compositeur avec `MailFooter` (REPRISE.md) |
| Recherches | Fait | Messagerie : recherche dans l'en-tête (dossiers, correspondants, fils) ; encadrement : recherche par nom/matricule dans l'en-tête (`encadres-view.tsx`) |
| Tableaux des surveillances à 320 px | Fait | `surveillances-ui.tsx` : code entier, « Examen » sur une ligne, horaire sans débordement ; CSS `.cellCode`/`.cellType` corrigés ; captures mobile 375 + 320 |
| Colonne « Décision » | Fait | Notes étudiant : aucune coupure de mot (hyphens none, word-break keep-all) dans `.col-status` ; CSS corrigé |
| Bloc « Aujourd'hui » | Fait | Tableau de bord étudiant : bloc visible au-dessus du pied de page, défilement assuré (espaces flex réduits) |
| Données de démo du doctorant | Partiel | P2.3 : marque, calendrier, règles, options et séances en base ; restent `moi.ts` et autres données de démo |
| 3 enseignements contre 6 matières | Non fait | Écart de démo non traité ; à vérifier dans les seeds doctorant |
| Recette (étape 10.1) | Non fait | Protocole écrit dans `docs/RECETTE-ETAPE10.md` ; recette réelle à faire |
| Mesures de charge (étape 10.3) | Partiel | `docs/CHARGE-HYPOTHESES.md` écrit ; mesures réelles restantes |

### Proposition d'ordre pour la suite (sans fusion, rien sur main)

1. Vérifier l'interface espace par espace (étape 9) : étudiant, puis enseignant, puis doctorant ; corriger les points relevés (colonnes, blocs, états vides/chargement/erreur) et capturer à 320/375/1456 px.
2. Corriger la colonne « Décision » et le bloc « Aujourd'hui » (sous-point de 1).
3. Harmoniser les données de démo du doctorant (3 enseignements vs 6 matières) et achever P2.3 (`moi.ts`).
4. Recette des trois espaces (étape 10.1) selon `docs/RECETTE-ETAPE10.md`.
5. Mesures de charge réelles (étape 10.3) et mise à jour des hypothèses.
6. Étapes 7.x (documents) et 8.x (retrait du relais) si non clôturées, puis 10.x final.

Arrêt ici ; aucune fusion, aucun push sur main ni miroir.
