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
| 4.2 | Options, séances, surveillances en base | Partiel | séances `ScheduleSlot`, surveillances `SurveillanceCentrale`, affectations `AffectationCentrale` déjà en base ; restent les options d'accueil codées en dur (`OPTIONS_DEMO_LOCAL` dans `central-client.ts`) et les séances hebdomadaires TP/TD codées en dur (`getSeancesMoi`) |
| 4.3 | Comptes en base (aucun compte en dur) | Non fait | — |
| 4.4 | Valeurs identiques en démo | Non fait | — |
| 5.1 | API entrante authentifiée | Non fait | — |
| 5.2 | Identifiant central, version, date ; import sans doublon | Non fait | — |
| 5.3 | Annulations et ordre d'arrivée | Non fait | — |
| 5.4 | Journal des synchronisations | Non fait | — |
| 6.1 | File sortante persistante | Non fait | — |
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
| 9.6 | « Prochain cours » déjà passé | Partiel | `prochain-cours.ts` : cours passé, terminé ou annulé exclu, date du calendrier actif ; utilisé par l'accueil étudiant et l'accueil enseignant ; test `tests/prochain-cours.test.ts` ; reste l'espace doctorant (`getSeancesMoi` sans dates) ; CI 52046839266, captures 52046839236 |
| 9.7 | « Supports de cours » | Non fait | — |
| 9.8 | Tiret ambigu des absences | Non fait | — |
| 10.1 | Recette des trois espaces | Non fait | — |
| 10.2 | Coupures, doublons, doubles envois, central indisponible | Non fait | — |
| 10.3 | Charge (normal, pic, rupture) avec hypothèses écrites | Non fait | — |
| C.1 | Contrat réécrit (`docs/INTEGRATION-CENTRALE.md`) + OpenAPI | Non fait | — |
| C.2 | Règles métier à faire valider par la scolarité | Fait | `docs/REGLES-A-VALIDER.md` (R1 à R8) ; validation par la scolarité à obtenir |

## B. Problèmes relevés à l'état des lieux

| ID | Problème | Statut | Preuve / commit |
|---|---|---|---|
| P1.1 | Lecture directe de la base hors services de domaine | Partiel | dette `src/app` à 0 ; restent les services partagés `src/lib/*` |
| P1.2 | Frontière floue pages, `src/lib` et API interne | Non fait | — |
| P2.1 | SQLite sans migrations versionnées | Fait | PostgreSQL + migrations (2.1, 2.2) |
| P2.2 | Index et contraintes d'unicité manquants | Fait | étape 2.3 |
| P2.3 | Données de démo en dur hors base | Partiel | marque, calendrier, règles et seed de configuration en base (4.1) ; restent options, séances hebdomadaires doctorant et `moi.ts` |
| P2.4 | Pas de tables pour configuration, calendrier, règles, options, séances | Partiel | `ConfigurationEtablissement` ; séances `ScheduleSlot`, surveillances `SurveillanceCentrale` ; restent les options (4.2) |
| P3.1 | `getConfigurationCentrale` sur toutes les pages (mode http) | Non fait | — |
| P3.2 | `adapter-http.ts` dans le chemin étudiant | Non fait | — |
| P3.3 | `CentralClient` HTTP dans le chemin doctorant et enseignant | Non fait | — |
| P3.4 | `relais.ts` pendant une consultation | Non fait | — |
| P4.1 | PDF officiels générés localement | Non fait | — |
| P4.2 | Aucune copie locale versionnée ni annulation | Non fait | — |
| P4.3 | Contrôle de propriété sauté en mode http | Fait | contrôle local avant relais ; tests parcours-droits-http et droits-web-http |
| P4.4 | Pas d'empreinte SHA-256 ; en-têtes incomplets | Fait | `X-Content-SHA256`, `private, no-store`, `nosniff` ; test integration-centrale |
| P5.1 | Aucune file sortante | Non fait | — |
| P5.2 | Aucune reprise ni nouvelle tentative | Non fait | — |
| P5.3 | Aucune déduplication | Non fait | — |
| P5.4 | Aucune gestion de version, date ou conflit | Non fait | — |
| P5.5 | Aucun journal de synchronisation | Non fait | — |
| P5.6 | Aucune annulation synchronisée | Non fait | — |
| P5.7 | Aucune API entrante authentifiée | Non fait | — |
| P6.1 | Cookie étudiant en clair | Fait | session opaque StudentSession |
| P6.2 | Session enseignant : jeton opaque, empreinte, révocation | Non fait | — |
| P6.3 | Limite des tentatives en mémoire | Fait | table LoginAttempt + repli mémoire |
| P6.4 | Droits par fichier non vérifiés en mode http | Fait | étape 1.2 ; test `tests/droits-web-http.test.ts` |
| P6.5 | Aucun test d'accès croisé | Fait | tests/parcours-droits.test.ts |
| P6.6 | Mots de passe de démo dans seeds et historique | Fait | seeds via variables ; `docs/SECRETS-ROTATION.md` |
| P7.1 | Tests central sur serveur simulé | Non fait | — |
| P7.2 | 4 tests en échec sur `main` | Fait | corrigés |
| P7.3 | Pas de tests de parcours et de droits | Fait | tests/parcours-droits.test.ts |
| P7.4 | Pas de tests de coupure, doublon, double envoi, charge | Non fait | — |
| P8.1 | Mots de passe en clair dans les seeds | Fait | variables d'environnement |
| P8.2 | Mots de passe dans l'historique Git | Non fait | rotation à faire |
| P9.1 | Deux dépôts à synchroniser | Non fait | — |
| P9.2 | Écart du miroir : `teacher-notes.tsx` | Non fait | — |
| P10.1 | Écrans de détail sans bouton retour | Non fait | — |
| P10.2 | Pieds de page incohérents | Non fait | — |
| P10.3 | Fenêtres d'appel et de notes à harmoniser | Non fait | — |
| P10.4 | « Prochain cours » peut afficher un cours déjà passé | Partiel | corrigé pour étudiant (LMD) et enseignant via `prochain-cours.ts` ; reste doctorant ; test `tests/prochain-cours.test.ts` |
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
| X4 | Limite des tentatives conservée après redémarrage | Fait | table LoginAttempt + repli mémoire |

## D. Journal des lots (branche `harmonisation`)

| ID | Lot | Statut | Preuve / commit |
|---|---|---|---|
| R.1 | Restauration `prisma/harmoniser.mjs` + mot de passe via variable | Fait | `046837c` |
| R.2 | Schéma : `StudentSession`, `LoginAttempt` | Fait | `46b31c5`, `265b4d1` |
| R.3 | `actions.ts` : helpers de tentatives, logout | Fait | `19b6e5d` |
| R.4 | Seeds : mots de passe via variables | Fait | `87e8d8e` |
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
- Prochain point : finir 4.2 (options et séances hebdomadaires doctorant en base), puis 4.3 → 10.3 et C.1 dans l'ordre.
- Synchronisation (5.x, 6.x, 7.x, 10.2) : tests de coupure, reprise, doublon, ordre d'arrivée, annulation et concurrence à écrire.
