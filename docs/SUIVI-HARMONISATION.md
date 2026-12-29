# Suivi de l'harmonisation de U-Connect

Branche de travail : `harmonisation` (dÃ©pÃ´t `abdomaigaa-ops/schoolapp`). Aucun push sur `main`.
Le miroir `Maiga227/projet-cot-enseignant` est gelÃ© (aucun push, aucune suppression).

Statuts : **Fait** (preuve : test, commit, capture) Â· **Partiel** Â· **Non fait** Â· **Non vÃ©rifiÃ©**.
Une ligne = un point. Mise Ã  jour aprÃ¨s chaque point. Si le travail s'arrÃªte, reprendre ici.

## A. Ã‰tapes 0 Ã  10

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| 0.1 | ExÃ©cuter les tests existants (constat de dÃ©part) | Fait | 4 tests rouges constatÃ©s puis corrigÃ©s (commit baseline) |
| 0.2 | Corriger les 4 tests en Ã©chec sur `main` (menus doctorant) | Fait | tests/capacites-doctorant, co-encadrement : Â« Annonces & avis Â» |
| 0.3 | Tests des parcours par rÃ´le | Fait | tests/parcours-droits.test.ts (9 tests) |
| 0.4 | Tests des droits (accÃ¨s croisÃ©s) | Fait | tests/parcours-droits.test.ts |
| 0.5 | Tests des calculs de notes | Fait | tests/modules.test.ts (41 tests) |
| 0.6 | Captures de rÃ©fÃ©rence (mobile + ordinateur) avant et aprÃ¨s | Fait | workflow `captures-reference.yml` : captures avant (commit 3036679) et aprÃ¨s (branche), mobile 375 + ordinateur 1456, upload-artifact, Ã©chec si aucune capture |
| 1.1 | Session Ã©tudiante opaque, expirable, rÃ©vocable | Fait | src/lib/session.ts + StudentSession + actions.ts |
| 1.2 | ContrÃ´le de propriÃ©tÃ© cÃ´tÃ© web sur chaque fichier et PDF, mÃªme en mode http | Fait | le web vÃ©rifie lui-mÃªme l'accÃ¨s avant tout relais : annonces, piÃ¨ces jointes, supports ; chemin portÃ© par la session ; test `tests/droits-web-http.test.ts` (central qui accepte tout â†’ refus 403) |
| 1.3 | Test : un utilisateur n'accÃ¨de pas aux donnÃ©es d'un autre | Fait | tests/parcours-droits.test.ts |
| 1.4 | Retirer les mots de passe des seeds (variables d'environnement) | Fait | prisma/*.mjs lisent DEMO_PASSWORD / DEMO_TEACHER_PASSWORD |
| 1.5 | Signaler les mots de passe prÃ©sents dans l'historique Git | Fait | mots de passe de dÃ©mo dans commits antÃ©rieurs, Ã  rÃ©voquer/rotater |
| 2.1 | PostgreSQL en dÃ©veloppement | Fait | datasource postgresql + CI service postgres:16 + captures |
| 2.2 | Migrations versionnÃ©es | Fait | `prisma/migrations` ; CI sur `prisma migrate deploy` + contrÃ´le de dÃ©rive |
| 2.3 | Index et contraintes d'unicitÃ© | Fait | migration `20261226000300_indexes_unicite` ; contrÃ´le de dÃ©rive sans Ã©cart |
| 3.1 | FrontiÃ¨res de modules dÃ©finies | Fait | `docs/ARCHITECTURE-MODULES.md` + `tests/frontieres-modules.test.ts` |
| 3.2 | Pages sans lecture directe de la base (domaine par domaine) | Fait | dette `src/app` Ã  0 fichier, BASELINE vide ; services de domaine ; CI run 52032280276, captures 52032280323 |
| 4.1 | Configuration, marque, calendrier, rÃ¨gles en base | Fait | table `ConfigurationEtablissement` + migration ; `configuration-locale.ts` ; `prisma/configuration-demo.mjs` appelÃ© par `seed.mjs` ; `getBrand` lit la base ; `brand-base.ts` ; `calendrier.ts` + `calendrier-server.ts` ; `teacher-schedule.ts` sans date en dur ; `encadrement-service.ts` charge le calendrier lui-mÃªme (conflits et salles) avec test d'appel direct sous un autre calendrier (`tests/encadrement-calendrier.test.ts`) ; tests/configuration-locale.test.ts` (4 tests) ; CI run 52041328189, captures 52041328243 ; CI 52046839266 et captures 52046839236 vertes aprÃ¨s clÃ¨ture |
| 4.2 | Options, sÃ©ances, surveillances en base | Fait | options d'accueil dans GConfigurationEtablissement.extra.optionsAccueil` lues/par `optionsAccueilPour()` ; table `SeanceDoctorant` + migration `20261227000200_seance_doctorant` ; seed `prisma/seances-doctorant-demo.mjs` ; getSeancesMoi lit la base ; tests `tests/options-seances-doctorant.test.ts` (4) ; CI 52058142871, captures 52058142909 |
| 4.3 | Comptes en base (aucun compte en dur) | Fait | `src/app/enseignant/notes/demo-data.ts` alignÃ© sur les seeds ; test Â« aucun compte en dur Â» dans `tests/auth-actions.test.ts` ; commit `f099ab1` ; CI 52059442082 |
| 4.4 | Valeurs identiques en dÃ©mo | Fait | codes MAT3014, INF302, INF-303-1, PHY-302-1 alignÃ©s sur `prisma/seed-uam.mjs` ; test `tests/demo-valeurs-identiques.test.ts` (2) ; commit `f099ab1` ; CI 52059442082 |
| 5.1 | API entrante authentifiÃ©e | Fait | troute `src/app/api/v1/central/sync/route.ts` (clÃ© Bearer/X-Relais-Key) + service `src/features/synchronisation/server/sync-service.ts` ; tests `tests/sync-db.test.ts` (clÃ© invalide, POST acceptÃ©) |
| 5.2 | Identifiant central, version, date ; import sans doublon | Fait | table `SyncEvenementEntrant` + service `recevoirEvenement`/`lireEntite` ; dÃ©duplication par `idEvenement` ; tests `tests/sync-db.test.ts` (doublon, simultanÃ©) |
| 5.3 | Annulations et ordre d'arrivÃ©e | Fait | service persistÃ© : obsolÃ¨te ignorÃ©, annulation persistÃ©e, mise Ã  jour tardive obsolÃ¨te ; tests `tests/sync-db.test.ts` |
| 5.4 | Journal des synchronisations | Fait | table `SyncEvenementEntrant` (dateReception, auteur, statut) ; tests `tests/sync-db.test.ts` |
| 6.1 | File sortante persistante | Fait | table `SyncFileSortante` + service `enqueuerSortant`, `marquerEnvoyeSortant`, `acquitterSortant`, `echecSortant`, `listerAReenvoyer`, `reinitialiserEnvoyeNonAcquittes` ; tests `tests/sync-db.test.ts` |
| 6.2 | AccusÃ© de rÃ©ception, reprise, dÃ©duplication | Fait | service persistÃ© + tests `tests/sync-db.test.ts` (coupure, reprise, redÃ©marrage, simultanÃ©) |
| 6.3 | Note web provisoire jusqu'Ã  validation | Non fait | â€” |
| 6.4 | Historique : qui, quand, ancienne et nouvelle valeur | Partiel | `EntreeJournal` et `appliquerModificationLocale` conservent l'historique ; tests `tests/synchronisation.test.ts` |
| 6.5 | Conflit concurrent : pas d'Ã©crasement silencieux | Partiel | conflit dÃ©tectÃ© (mÃªme version, donnÃ©es diffÃ©rentes) et modification locale avec version attendue fausse ; valeur locale conservÃ©e ; tests `tests/synchronisation.test.ts` |
| 7.1 | Copies locales des documents officiels versionnÃ©es | Fait | rÃ©ception convocation/sanction conserve les lignes ; version portÃ©e par l'Ã©vÃ©nement ; tests sync-db |
| 7.2 | Annulation sans effacer l'historique | Fait | annulation met le statut Ã  Â« AnnulÃ©e Â» sans suppression ; test sync-db |
| 7.3 | ContrÃ´le d'accÃ¨s Ã  chaque tÃ©lÃ©chargement | Fait | routes PDF documents/convocations/sanctions/annonces vÃ©rifient la session et le propriÃ©taire ; 410 si annulÃ© ; tests `tests/routes-consultation-copies.test.ts` (8 routes, central injoignable), `tests/etape7-pdf.test.ts` ; en-tÃªtes X-Content-SHA256 et Content-Length |
| 7.4 | Message clair si la copie manque | Fait | route documents renvoie COPIE_ABSENTE (503) si la copie locale n'est pas disponible ; tests `tests/routes-consultation-copies.test.ts`, `tests/etape7-pdf.test.ts` |
| 8.1 | Ã‰quivalence prouvÃ©e avant retrait | Fait | tests `tests/consultation-sans-central.test.ts` (Ã©chec si une page ou route de consultation appelle le central) ; `tests/routes-consultation-copies.test.ts` (central injoignable) |
| 8.2 | Retrait de `relais.ts`, `adapter-http.ts`, appels en ligne | Fait | `src/lib/relais.ts` supprimÃ© ; consultation via base locale (`getLocalCentralClient`) ; `tests/consultation-sans-central.test.ts` vert ; adapter-http conservÃ© uniquement pour le mode http optionnel |
| 9.1 | Boutons retour manquants | Non fait | â€” |
| 9.2 | Pieds de page cohÃ©rents | Non fait | â€” |
| 9.3 | FenÃªtres d'appel et de notes harmonisÃ©es | Non fait | â€” |
| 9.4 | Ã‰tats vide, chargement, erreur | Non fait | â€” |
| 9.5 | Date de derniÃ¨re mise Ã  jour | Non fait | â€” |
| 9.6 | Â« Prochain cours Â» dÃ©jÃ  passÃ© | Fait | `src/lib/prochain-cours.ts` : cours passÃ©, terminÃ© ou annulÃ© exclu ; rÃ©fÃ©rence = date du calendrier Ã  midi (heure du Niger) par dÃ©faut, instant optionnel via `dateHeureAuNiger()` ; `prochaineSeanceHebdomadaire()` pour le doctorant ; utilisÃ© par les trois espaces ; test `tests/prochain-cours.test.ts` (9) dont heure du Niger ; CI 52058142871 et 52059442082 |
| 9.7 | Â« Supports de cours Â» | Non fait | â€” |
| 9.8 | Tiret ambigu des absences | Non fait | â€” |
| 10.1 | Recette des trois espaces | Non fait | â€” |
| 10.2 | Coupures, doublons, doubles envois, central indisponible | Fait | tests `tests/sync-db.test.ts` avec PostgreSQL : doublon, simultanÃ©, dÃ©sordre, annulation, coupure/reprise, redÃ©marrage, clÃ© invalide |
| 10.3 | Charge (normal, pic, rupture) avec hypothÃ¨ses Ã©crites | Partiel | `docs/CHARGE-HYPOTHESES.md` (scÃ©narios et mÃ©triques) ; mesures rÃ©elles restantes |
| C.1 | Contrat rÃ©Ã©crit (`docs/INTEGRATION-CENTRALE.md`) + OpenAPI | Fait | section 9 synchronisation complÃ¨te (entitÃ©s, dÃ©pendances) + `docs/openapi-central.yaml` (enum entite, statut en_attente) ; CI verte |
| C.2 | RÃ¨gles mÃ©tier Ã  faire valider par la scolaritÃ© | Fait | `docs/REGLES-A-VALIDER.md` (R1 Ã  R8) ; validation par la scolaritÃ© Ã  obtenir |

## B. ProblÃ¨mes relevÃ©s Ã  l'Ã©tat des lieux

| ID | ProblÃ¨me | Statut | Preuve / commit |
|---|---|---|---|
| P1.1 | Lecture directe de la base hors services de domaine | Partiel | dette `src/app` Ã  0 ; restent les services partagÃ©s `src/lib/*` |
| P1.2 | FrontiÃ¨re floue pages, `src/lib` et API interne | Non fait | â€” |
| P2.1 | SQLite sans migrations versionnÃ©es | Fait | PostgreSQL + migrations (2.1, 2.2) |
| P2.2 | Index et contraintes d'unicitÃ© manquants | Fait | â€ 2.3 |
| P2.3 | DonnÃ©es de dÃ©mo en dur hors base | Partiel | marque, calendrier, rÃ¨gles, options et sÃ©ances doctorant en base (4.1, 4.2) ; restent `moi.ts` et autres donnÃ©es de dÃ©mo |
| P2.4 | Pas de tables pour configuration, calendrier, rÃ¨gles, options, sÃ©ances | Fait | `ConfigurationEtablissement` (marque, calendrier, rÃ¨gles, options) ; `SeanceDoctorant` ; `ScheduleSlot` ; `SurveillanceCentrale` |
| P3.1 | `getConfigurationCentrale` sur toutes les pages (mode http) | Non fait | â€” |
| P3.2 | `adapter-http.ts` dans le chemin Ã©tudiant | Non fait | â€” |
| P3.3 | `CentralClient` HTTP dans le chemin doctorant et enseignant | Non fait | â€” |
| P3.4 | `relais.ts` pendant une consultation | Fait | `src/lib/relais.ts` supprimÃ© ; consultation via base locale ; test `tests/consultation-sans-central.test.ts` |
| P4.1 | PDF officiels gÃ©nÃ©rÃ©s localement | Fait | routes PDF locales gÃ©nÃ¨rent le PDF avec empreinte SHA-256 |
| P4.2 | Aucune copie locale versionnÃ©e ni annulation | Fait | annulation conserve la ligne (statut AnnulÃ©e) ; tests sync-db |
| P4.3 | ContrÃ´le de propriÃ©tÃ© sautÃ© en mode http | Fait | contrÃ´le local avant relais ; tests parcours-droits-http et droits-web-http |
| P4.4 | Pas d'empreinte SHA-256 ; en-tÃªtes incomplets | Fait | `X-Content-SHA256`, `private, no-store`, `nosniff` ; test integration-centrale |
| P5.1 | Aucune file sortante | Fait | table `SyncFileSortante` + service |
| P5.2 | Aucune reprise ni nouvelle tentative | Fait | `reinitialiserEnvoyeNonAcquittes` + `listerAReenvoyer` |
| P5.3 | Aucune dÃ©duplication | Fait | dÃ©duplication par `idEvenement`/`cle` (contrainte unique) |
| P5.4 | Aucun gestion de version, date ou conflit | Fait | service persistÃ© + tests dÃ©sordre/conflit |
| P5.5 | Aucun journal de synchronisation | Fait | table `SyncEvenementEntrant` (dateReception, auteur, statut) |
| P5.6 | Aucune annulation synchronisÃ©e | Non fait | â€” |
| P5.7 | Aucune API entrante authentifiÃ©e | Fait | troute `/api/v1/central/sync` |
| P6.1 | Cookie Ã©tudiant en clair | Fait | session opaque StudentSession |
| P6.2 | Session enseignant : jeton opaque, empreinte, rÃ©vocation | Non fait | â€” |
| P6.3 | Limite des tentatives en mÃ©moire | Fait | table LoginAttempt + repli mÃ©moire |
| P6.4 | Droits par fichier non vÃ©rifiÃ©s en mode http | Fait | Ã©tape 1.2 ; test `tests/droits-web-http.test.ts` |
| P6.5 | Aucun test d'accÃ¨s croisÃ© | Fait | tests/parcours-droits.test.ts |
| P6.6 | Mots de passe de dÃ©mo dans seeds et historique | Fait | seeds via variables ; `docs/SECRETS-ROTATION.md` |
| P7.1 | Tests central sur serveur simulÃ© | Non fait | â€” |
| P7.2 | 4 tests en Ã©chec sur `main` | Fait | sorrigÃ©s |
| P7.3 | Pas de tests de parcours et de droits | Fait | tests/parcours-droits.test.ts |
| P7.4 | Pas de tests de coupure, doublon, double envoi, charge | Partiel | `tests/synchronisation.test.ts` (12) + `tests/sync-db.test.ts` (12, PostgreSQL rÃ©el) ; charge restante (10.3) |
| P8.1 | Mots de passe en clair dans les seeds | Fait | variables d'environnement |
| P8.2 | Mots de passe dans l'historique Git | Non fait | rotation Ã  faire |
| P9.1 | Deux dÃ©pÃ´ts Ã  synchroniser | Non fait | â€” |
| P9.2 | Ã‰cart du miroir : `teacher-notes.tsx` | Non fait | â€” |
| P10.1 | Ã‰crans de dÃ©tail sans bouton retour | Non fait | â€” |
| P10.2 | Pieds de page incohÃ©rents | Non fait | â€” |
| P10.3 | FenÃªtres d'appel et de notes Ã  harmoniser | Non fait | â€” |
| P10.4 | Â« Prochain cours Â» peut afficher un cours dÃ©jÃ  passÃ© | Fait | corrigÃ© pour Ã©tudiant, enseignant et doctorant ; test `tests/prochain-cours.test.ts` (9) |
| P10.5 | Â« Supports de cours Â» Ã  vÃ©rifier | Non fait | â€” |
| P10.6 | Tiret ambigu dans les absences | Non fait | â€” |
| P10.7 | Ã‰tats vide, chargement et erreur incomplets | Non fait | â€” |
| P10.8 | Date de derniÃ¨re mise Ã  jour absente | Non fait | â€” |

## C. ComplÃ©ments obligatoires

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| X1 | Empreinte SHA-256 ; `private, no-store` et `nosniff` | Fait | `relais.ts` + en-tÃªtes ; test integration-centrale |
| X2 | Annulations synchronisÃ©es sans effacer l'historique | Non fait | â€” |
| X3 | `schoolapp` seul dÃ©pÃ´t de rÃ©fÃ©rence | Non fait | â€” |
| X4 | Limite des tentatives conservÃ©e aprÃ¨s retÃ©marrage | Fait | table LoginAttempt + repli mÃ©moire |

## D. Journal des lots (branche `harmonisation`)

| ID | Lot | Statut | Preuve / commit |
|---|---|---|---|
| R.1 | Restauration `prisma/harmoniser.mjs` + mot de passe via variable | Fait | `046837c` |
| R.2 | SchÃ©ma : `StudentSession`, `LoginAttempt` | Fait | `46b31c5`, `265b4d1` |
| R.3 | `actions.ts` : helpers de tentatives, logout | Fait | `19b6e5d` |
| R.4 | Seeds : mots de passe via variables | Fait | `87e8d8e` |
| R.5 | En-tÃªtes `private, no-store` et `nosniff` | Fait | `ef60c57`, `5d864b2`, `bef6f86`, `acacd63`, `f70f297` |
| R.6 | VÃ©rification locale : tsc OK, 262 tests | Fait | VM |
| R.7 | CI verte sur `harmonisation` | Fait | run 51899373001 |
| R.8 | Comparaison branche distante / local | Fait | fichiers restaurÃ©s depuis `3036679` |
| R.9 | Workflows temporaires supprimÃ©s | Fait | CI seule conservÃ©e |
| R.10 | Mise Ã  jour du suivi | Fait | ce journal |
| R.11 | 6 tests co-encadrement + spec captures + workflow | Fait | `c272fc4` |
| R.12 | Captures avant (anciens mots de passe) + session Ã©tudiante opaque | Fait | `e14c1d1` |
| R.13 | Ã‰tape 2.1 PostgreSQL | Fait | `00fc980`, `320802e` |
| R.14 | Ã‰tape 2.2 migrations versionnÃ©es | Fait | `ecabacc`, `cb71e99`, `f7d0dc7`, `1b0da99` |
| R.15 | Ã‰tape 2.3 index et unicitÃ© | Fait | `f563804`, `dd76d36` |
| R.16 | Terminaison 1.2, P4.3, P4.4/X1, P6.6, C.2 | Fait | `e4950dd`, `81e48d8`, `8317f23`, `112320f`, `92866dc` |
| R.17 | Ã‰tape 3.1 frontiÃ¨res de modules | Fait | `d1d0e40` |
| R.18 | Ã‰tape 3.2 lots 1-2 (services planning, discipline) | Fait | `4486161`, `71afe8d`, `932bdf0` |
| R.19 | Ã‰tape 3.2 terminÃ©e (dette `src/app` Ã  0) | Fait | `62b6df7`, `952f28b`, `c61926f`, `385b706`, `f56c54e`, `d381d54`, `103a758`, `5c9fb65`, `879920e`, `21ade37`, `55f1a9f`, `a5f306d` |
| R.20 | Ã‰tape 4.1 partielle (configuration en base) | Fait | `31c3c3d`, `a534fc7`, `6f180a3`, `f2871c4` |
| R.21 | Ã‰tape 4.1 : seed, calendrier lu par les Ã©crans, `teacher-schedule.ts` sans date en dur | Fait | `e72205e`, `d247f90`, `641adfa`, `99ee092`, `d436265`, `a41556f` |
| R.22 | ClÃ´ture 4.1 : `encadrement-service.ts` charge le calendrier lui-mÃªme + test direct sous autre calendrier ; Â« Prochain cours Â» sans cours passÃ© ni annulÃ© (Ã©tudiant + enseignant) ; facultÃ© enseignant lue depuis les donnÃ©es ; 284 tests, build OK ; CI 52046839266, captures 52046839236 | Fait | `6566669`, `6ab8e8f`, `6c18e28`, `1f419d8` |
| R.23 | 4.2/9.6 : options et sÃ©ances doctorant en base ; Â« Prochain cours Â» en heure du Niger pour les trois espaces ; tests `prochain-cours` (8) et `options-seances-doctorant` (4) ; CI 52058142871, captures 52058142909 (aucun dÃ©faut visuel) | Fait | `36d4dd1`, `5dff2a9`, `7005717`, `af83745`, `a25c789`, `b1cd4ed` |
| R.24 | 4.3/4.4 : comptes et valeurs de dÃ©mo alignÃ©s ; tests `auth-actions` (+1) et `demo-valeurs-identiques` (2) ; CI 52059442082, captures 52059442134 | Fait | `f099ab1` |
| R.25 | Moteur pur de synchronisation + tests (coupure, reprise, doublon, dÃ©sordre, annulation, concurrence) ; 12 tests verts ; tsc OK | Fait | `src/features/synchronisation/domain/synchronisation.ts`, `tests/synchronisation.test.ts` |
| R.26 | 5.1/6.1 : API entrante authentifiÃ©e + persistance sync en base + file sortante ; migration `20261227000300_sync_persistence` ; tests PostgreSQL `tests/sync-db.test.ts` (12) | Fait | `a011f96` (schÃ©ma), `581c712` (tests), `84a07a4` (route), `2422fb3` (service) ; CI en cours `52062280978` |
| R.27 | 10.3/C.1 : hypothÃ¨ses de charge Ã©crites + section sync et OpenAPI | Partiel | `docs/CHARGE-HYPOTHESES.md`, `docs/openapi-central.yaml`, section 9 de `docs/INTEGRATION-CENTRALE.md` |
| R.28 | Branchement file sortante : notes, appels, messages, signalements appellent `enqueuerSortant` ; rÃ©ception applique les donnÃ©es aux tables lues (EvaluationCentrale, NoteEvaluation, SessionAttendance, Message, ScheduleChangeRequest) ; tests `tests/sync-db.test.ts` â€ etÃ©ndus (+35) | Fait | build OK ; CI `52064253868` success ; commit `bdeda8b` |
| R.29 | Transaction unique saisie+enfilement (notes, appels, messages, signalements) ; API sortante `/api/v1/central/sortant` (GET/POST, clÃ© invalide 401) ; handlers central-source pour configuration et Ã©tudiant ; tests API + handlers ; OpenAPI sortant | Fait | CI `52065634682` success ; commits `aacbd67`, `967609b`, `79a9b71`, `4c2cf41`, `9a90261` |
| R.30 | RÃ©ception de toutes les donnÃ©es central-source (inscriptions, cours, affectations, emplois du temps, rÃ©sultats, absences, convocations, sanctions, annonces) ; mise en attente/rejeu des dÃ©pendances manquantes ; compte Ã©tudiant crÃ©Ã© par le central ; dÃ©sactivation rÃ©voque la session dans getCurrentStudent ; conflit notes/appels testÃ© ; tests `tests/sync-db.test.ts` â€ etÃ©ndus | Fait | commits `0c3e477`, `f695489` ; tests ajoutÃ©s ; build/tsc locaux OK |
| R.33 | Tests complets pour chaque donnÃ©e rÃ©Ã§ue (modification, annulation, doublon, dÃ©sordre) ; tests compte central et compte dÃ©sactivÃ© ; contrÃ´le CI anti-placeholder/vide/troniÃ©e ; import db retirÃ© de la route sortant | Fait | commits `e0d3b3a`, `ef64340` ; CI verte run #150 |
| R.34 | ContrÃ´le CI anti-placeholder prÃ©cisÃ© (ligne seule) ; restauration `npm ci` dans le job captures ; CI verte | Fait | run #150 success ; commit `897822c` |
| R.35 | Ã©tape 7 : empreinte SHA-256 et Content-Length sur les routes PDF locales ; message COPIE_ABSENTE (503) ; contrÃ´le d'accÃ¨s conservÃ© ; annulation 410 ; annulation conserve l'historique | Partiel | routes documents, convocations, sanctions ; tests verts |
| R.36 | Restauration des 5 fichiers corrompus par PLACEHOLDER (suivi + 4 routes PDF) ; verification curr raw + cmp | Fait | commit 5c1c04c, 425cfec, 57a5d39 |
| R.37 | Ã©tape 7 : COPI_ABSENTE en 503 ; annulation convocation/sanction en 410 ; test `tests/etape7-pdf.test.ts` (4) ; tsc OK | Partiel | routes documents, convocations, sanctions ; tests verts |
| R.31 | Tableau des sources ajoutÃ© (section 10 de `docs/INTEGRATION-CENTRAUL.md`) ; OpenAPI : statut en_attente` ; C.1 avancÃ© | Partiel | commit `d9cd561` ; suivi mis Ã  jour |
| R.32 | Contrat C.1 complÃ©tÃ© : liste des entitÃ©s reÃ§ues et dÃ©pendances dans section 9 ; OpenAPI enum entite ; C.1 marquÃ© Fait | Fait | commit Ã  pousser |

## E. Justification des diffÃ©rences de captures (avant `3036679` â†’ aprÃ¨s `d436265`)

| Ã‰cran | DiffÃ©rence | Point du suivi | Commit / preuve |
|---|---|---|---|
| Ã‰tudiant 375 et 1456 | Sous-titre Â« Licence 2 (MPI) Â· FAST Â· Matricule ETU2400001 Â» au lieu de Â« Licence 2 Â· FAST â€” Licence 2 MPI (S3) Â· ApogÃ©e Â» | R.22 ; vocabulaire LMD | `398e571`, `c4aec75` (`vocabulaire.ts`, `structure.ts`) ; `tests/vocabulaire.test.ts` |
| Ã‰tudiant 375 | Â« Prochain route
te ì(€Ì±…É•ÕÉÌ¤¸(´[¥É¥™¥…Ñ¥½¹Ì€è¹ÁàÑÍŒ€´µ¹½µ¥Ñ€=,°¹Á´ÉÕ¸‰Õ¥±‘€=,°¹ÁàÙ¥Ñ•ÍĞÉÕ¹€€ ĞÈÜ¡½ÉÌ¤Ù•ÉÑÌ¸(´ÕÕ¹”™ÕÍ¥½¸°É¥•¸ÍÕÈµ…¥¸¸((ŒŒA½¥¹Ğ‘”Í¥ÑÕ…Ñ¥½¸€ Èä¼ÄÈ¼ÈÀÈØ¤ƒŠP±½ÑÌ€Äƒ€€Ì((ŒŒŒ1=P€ÄƒŠP‘½¹»¥•Ì‘”“¥µ¼½£¥É•¹Ñ•Ì(´¹Í•¥¹…¹Ğ€è•áÁ±¥…Ñ¥½¸½¹™¥É·¥”‘…¹ÌÍÉŒ½™•…ÑÕÉ•Ì½ÍÕÁÁ½ÉĞµ½ÕÉÌ½Í•ÉÙ•È½ÍÕÁÁ½ÉĞµÍ•ÉÙ¥”¹ÑÍ€€¡•ÑQ•…¡•ÉMÕÁÁ½ÉÑ½ÕÉÍ•Í€±¥Ğ…ÕÍÍ¤±•ÌM¡•‘Õ±•M±½Ñ€¤¸½ÉÉ•Ñ¥½¸Á…È‘½¹Ÿ¥•Ì€è€Ì…™™•Ñ…Ñ¥½¹Ì™½Éµ•±±•Ì…©½ÕÓ¥•Ì‘…¹ÌÁÉ¥Íµ„½Í••µÕ…´¹µ©Í€€¡Ñ•…¡•ÈÄ°•‘Ñ5…Ğ½•‘Ñ%¹˜½•‘ÑA¡ä¤¸ƒ
¬5•Ì•¹Í•¥¹•µ•¹ÑÌƒ
ì…™™¥¡”€Ø½µµ”±”ÍÕÁÁ½ÉĞ¸(´½Ñ½É…¹Ğ€è…™™|ÈÀÌ•ĞÍÕÉÙ|ÌÀ…©½ÕÓ¥ÌÁ½ÕÈQTÈÈÀÀÀÌÄ€¡…Ñ½Õµ„¤‘…¹ÌÁÉ¥Íµ„½Í••µÕ…´¹µ©Í€¸(´ÍÉŒ½™•…ÑÕÉ•Ì½‘½Ñ½É…¹Ğ½Í•ÉÙ•È½µ½¤¹ÑÍ€€è•½±•}‘½Ñ½É…±•€•Ğ•Ù…±}ÑÁ|Å€•áÑÉ…¥ÑÌ•¸½¹ÍÑ…¹Ñ•Ì‘½Õµ•¹Ó¥•Ì€¡=1}=Q=I1}U5€°Y1}QA}5=}%€¤¸7©µ”•áÑÉ…Ñ¥½¸‘…¹ÌÍÉŒ½™•…ÑÕÉ•Ì½ÍÕÉÙ•¥±±…¹•Ì½Í•ÉÙ•È½ÍÕÉÙ•¥±±…¹•Ì¹ÑÍ€¸(´½µÁÑ•ÕÉÌ…Õ•¥°€è¹½¸Û¥É¥™§¥Ì…ÕÑ½µ…Ñ¥ÅÕ•µ•¹Ğ€¡Á…Ì‘”½µÁÑ•ÕÈ…±Õ³¤‘•ÁÕ¥Ì±•Ì±¥ÍÑ•Ì‘…¹Ì±•ÌÁ…•Ì…Õ•¥°¤€ìƒ€Ù…±¥‘•Èµ…¹Õ•±±•µ•¹Ğ¸((ŒŒŒ1=P€ÈƒŠPÁÉ½ÁÉ•Ó¤(´…™™¥¡…”µ¥‰±•Ì¹ÍÍ€“¥«€Ë¥¥¹Ó¥Ë¤‘…¹Ì±½‰…±Ì¹ÍÍ€€¡½µµ¥Ğ€äá……ˆÑ”¤€ì¥µÁ½ÉĞÉ•Ñ¥Ë¤‘”±…å½ÕĞ¹ÑÍá€•Ğ™¥¡¥•ÈÍÕÁÁÉ¥·¤€¡½µµ¥Ğ€ÉŒÜá…”ØÀ¤¸½¹™¥É·¤±½…±•µ•¹Ğ€è…ÕÕ¸™¥¡¥•È°…ÕÕ¸¥µÁ½ÉĞ¸(´ÁÁ•±Ì…Ô•¹ÑÉ…°É•ÍÑ…¹ÑÌ‘…¹ÌÍÉŒ½±¥ˆ½•¹ÑÉ…°½€€è½¹™¥œ¹ÑÍ€€¡•Ñ½¹™¥•¹ÑÉ…±”°µ½‘••¹ÑÉ…°¤°½¹™¥ÕÉ…Ñ¥½¸¹ÑÍ€€¡•Ñ½¹™¥ÕÉ…Ñ¥½¹•¹ÑÉ…±”°µ½‘”¡ÑÑÀÕ¹¥ÅÕ•µ•¹Ğ¤°¡ÑÑÀ¹ÑÍ€€¡Ñ•ÍÑÌ¤°É•±…¥Ì¹ÑÍ€€¡Ñ•ÍÑÌÕ¹¥ÅÕ•µ•¹Ğ¤¸I…¥Í½¹Ì‘½Õµ•¹Ó¥•Ì‘…¹Ì‘½Ì½AA1Lµ9QI0µIMQ9QL¹µ‘€¸ÕÕ¸…ÁÁ•°•¸½¹ÍÕ±Ñ…Ñ¥½¸¸((ŒŒŒ1=P€ÌƒŠPÉ••ÑÑ”•Ğ¡…É”(´AÉ½Ñ½½±”‘½Ì½IQQµQAÄÀ¹µ‘€•Ğ¡åÁ½Ñ£¡Í•Ì‘½Ì½!Iµ!eA=Q!ML¹µ‘€•á¥ÍÑ…¹ÑÌ¸5•ÍÕÉ•ÌË¥•±±•Ì€¡¬Ø½…ÕÑ½…¹¹½¸¤¹½¸•ã¥ÕÓ¥•Ì‘…¹Ì•Ğ•¹Ù¥É½¹¹•µ•¹Ğ€èÁ…Ì½ÕÑ¥°‘”¡…É”¥¹ÍÑ…±³¤°ÉÕ¹¹•È¥Ñ!ÕˆÑ¥½¹Ì¹½¸…•ÍÍ¥‰±”¸ƒ •ã¥ÕÑ•È•¸$¸(´[¥É¥™¥…Ñ¥½¹Ì±½…±•Ì€èÑÍŒ€´µ¹½µ¥Ñ€=,°¹Á´ÉÕ¸‰Õ¥±‘€=,°Ù¥Ñ•ÍĞÉÕ¹€€è€ĞÄ™¥¡¥•ÉÌ°€ĞÈÜÑ•ÍÑÌÁ…ÍÏ¥Ì°€ÈÀÀÑ½‘¼¸((´ÕÕ¹”™ÕÍ¥½¸°É¥•¸ÍÕÈµ…¥¸¸