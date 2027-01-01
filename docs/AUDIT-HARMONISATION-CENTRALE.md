# Audit d'harmonisation avec le système central

- Branche : `fix/sync-conflict-preserves-db`
- Commit de départ : `c81f434` (`docs: restaurer suivi de cloture`)
- Date : 30/12/2026
- Portée : audit statique du code de l'application web. Aucun test d'exécution n'a été lancé pour cet audit.
- Limite importante : le code source C# du système central n'est pas présent dans ce dépôt. La colonne « C# » de la matrice est donc marquée « non fourni » ; la correspondance est établie entre le contrat documenté (`docs/openapi-central.yaml`, `docs/INTEGRATION-CENTRALE.md`) et Prisma.
- Aucun fichier de code n'a été modifié. Aucun commit, push ou fusion n'a été effectué.

## 1. Synthèse

L'application possède déjà une bonne base d'intégration : API entrante authentifiée, journal des événements, déduplication, file sortante, copies locales versionnées, configuration centralisée et adaptateur HTTP étudiant.

Cependant, l'audit confirme plusieurs incompatibilités bloquantes avec l'objectif « le central est la seule source de vérité » :

1. **Le référentiel pédagogique hiérarchique n'existe pas dans le contrat ni dans Prisma** : pas de modèles Formation, Niveau, Semestre, UE, ECUE, Groupe, InscriptionAnnuelle. `cours` est une table plate et la hiérarchie UE/ECUE est déduite par une expression régulière sur le code (`src/lib/modules.ts:37`).
2. **Les crédits sont des entiers** (`Course.credits Int`, `Grade.credits Int`) et les crédits décimaux sont tronqués par `Number(...)` (`src/features/synchronisation/server/sync-service.ts:427,436`).
3. **Le coefficient est porté par le résultat**, pas par le référentiel, et vaut `1` par défaut (`sync-service.ts:551`, `src/lib/matieres.ts:98`).
4. **Les matières étudiantes sont filtrées uniquement par `year` et `semester`** (`src/lib/matieres.ts:115-121`) : une formation ou un niveau différent partageant la même année et le même semestre reçoit les mêmes matières.
5. **L'espace enseignant dépend encore des données de démonstration en production** : `DEMO_EVALUATIONS`, `DEMO_STUDENTS`, `eval_tp_1`, `EVAL_TP_DEMO_ID`.
6. **L'inscription n'est pas un modèle** : l'événement `inscription` écrase directement les champs de `Student` (`sync-service.ts:396-416`), ce qui perd l'historique annuel.
7. **Le calendrier et les semestres restent locaux dans de nombreux écrans** : `SEMESTRE_COURANT = "S3"`, `anneeScolaireEnCours()` sur l'horloge locale, `"2026/2027"` et `"S3"` en repli, dérivation des semestres par regex sur le niveau.
8. **Les semaines sont bornées arbitrairement** : `numero` 1..60 (`src/app/api/v1/central/sync/route.ts:317`) et `emploiDuTemps.week` 1..53 (`route.ts:335-336`).
9. **Les annulations ne sont pas homogènes** : `campagne` supprime physiquement la campagne et ses filières (`sync-service.ts:370,384`), `semaine` supprime l'ancien doublon naturel (`sync-service.ts:345`), `cours` ignore l'annulation (`sync-service.ts:419`).
10. **La configuration centrale est ignorée si elle arrive sous `extra.regles`** : le web lit `extra.reglesNotation` (`src/lib/modules.ts:337`), alors que le contrat documente `extra.regles` avec `ponderation` (`docs/INTEGRATION-CENTRALE.md` §5.1).
11. **Deux clients centraux coexistent sans politique clairement documentée** : les services doctorant/enseignant/surveillances appellent `getLocalCentralClient()`, et `getCentralClient()` n'est appelé nulle part (`src/features/doctorant/server/central-client.ts:567-581`). Le client local est un choix local-first assumé (`docs/APPELS-CENTRAL-RESTANTS.md`, `tests/consultation-sans-central.test.ts`). Le rôle des deux clients doit être clarifié avant toute évolution (voir `docs/PHASE1-MATRICE-CONTRACTUELLE.md`).
12. **La page Notes étudiant recalcule les notes côté web** : `computeFinal` et `modulesAffichage` réappliquent 40/20/40 et le seuil 10 (`src/lib/adapter.ts:70-102`, `src/lib/modules.ts:360-520`), même si le central a déjà fourni `final`, `status` et `validationCode`.

## 2. Phase A — Inventaire des données codées en dur

### 2.1 Données académiques et pédagogiques

| Fichier:ligne | Fonction / composant | Valeur ou règle codée en dur | Utilisation réelle | Donnée centrale attendue | Remplacement nécessaire | Risque de régression |
|---|---|---|---|---|---|---|
| `src/app/enseignant/notes/demo-data.ts:16-33` | `DEMO_EVALUATIONS` | 15 évaluations fixes (MAT3011, INF3031, etc.), groupe MPI-2 | Liste et feuilles enseignant, import CSV | Évaluations affectées à l'enseignant | Supprimer l'usage production ; lire `GET /enseignants/{id}/evaluations` ou la base synchronisée `EvaluationCentrale` | Élevé : liste vide, import et feuille sans données si le central ne fournit rien |
| `src/app/enseignant/notes/demo-data.ts:35-44` | `DEMO_STUDENTS` | 8 étudiants fixes (ETU2400001…) | Feuille enseignant, import CSV, `notes-service` | Étudiants du groupe/évaluation | Charger les étudiants de l'évaluation ou de l'affectation (`EvaluationCentrale.etudiants`, `TeachingAssignment` + inscription) | Élevé : notes enregistrées sur les mauvais matricules |
| `src/features/notes/server/notes-service.ts:5,30,42,51,68,100` | `getFeuillesEnseignant`, `etudiantsReels`, `getEtatFeuilleEnseignant`, `ecrireFeuille` | `DEMO_STUDENTS.length`, liste de matricules, présence dans `DEMO_EVALUATIONS` | Persistance réelle des notes enseignant | Évaluation et étudiants centraux | Remplacer par les étudiants de l'évaluation ; supprimer le filtre `DEMO_EVALUATIONS` | Élevé : blocage de l'enregistrement |
| `src/app/enseignant/notes/teacher-note-sheet.tsx:9,70,76,169-180,217,280,411-425,916,1005` | `TeacherNoteSheet` | `DEMO_STUDENTS`, évaluation de repli `demo-eval-01`, code `...-CC-2026S1` | Saisie, import, export, recherche | Étudiants de l'évaluation, code officiel, année/session centrales | Props `students` et `evaluation` issues du serveur ; code de feuille central | Élevé : toute la feuille est liée à la démo |
| `src/app/api/enseignant/notes/import-analysis/route.ts:3,50,60,65` | Route d'analyse d'import | `DEMO_EVALUATIONS`, `DEMO_STUDENTS`, `-CC-2026S1` | Import CSV enseignant | Évaluation, étudiants et code officiels | Lire l'évaluation en base/central ; supprimer `DEMO_*` | Élevé : import accepte des matricules hors évaluation |
| `src/app/api/enseignant/notes/[evaluationId]/import-analysis/[analysisId]/errors.csv/route.ts:3,45` | Téléchargement des erreurs d'import | `DEMO_EVALUATIONS` | Export CSV d'erreurs | Évaluation centrale | Lire l'évaluation en base/central | Moyen |
| `src/app/doctorant/notes/doctorant-note-sheet.tsx:221` | `DoctorantNoteSheet` | Suffixe `-TP-2026S1` | Nom du fichier CSV exporté | Année/semestre de l'évaluation | Utiliser année et semestre de l'évaluation | Faible |
| `src/app/api/doctorant/notes/import-analysis/route.ts:55` | Analyse d'import doctorant | Suffixe `-TP-2026S1` | Analyse CSV doctorant | Année/semestre de l'évaluation | Utiliser année et semestre de l'évaluation | Faible |
| `src/lib/modules.ts:37-67` | `analyserCode`, `normaliserCode` | Format `MAT301` / `MAT3011` ; semestre déduit du chiffre du code ; module parent déduit par suppression du dernier caractère | Regroupement UE/ECUE et calcul des notes | Identifiants UE/ECUE, code officiel, semestre et parent fournis par le central | Ne plus déduire la hiérarchie du code ; utiliser les identifiants et relations centraux | Élevé : regroupement faux si les codes centraux ne suivent pas ce format |
| `src/lib/modules.ts:52-58` | `semestreCompatibleCycle` | Licence 1..6, Master 1..4 | Validation de codes | Cycles et semestres configurés par le central | Lire la structure centrale | Moyen |
| `src/lib/modules.ts:256-275` | `REGLES_ECOLE_INGENIEUR`, `REGLES_UNIVERSITE_LMD` | 40 % CC, 20 % TP, 40 % examen, seuil 10, compensation, rattrapage, DEF | Calcul local des notes | Règles de notation de la configuration centrale | Lire les règles centrales ; en mode central, ne pas recalculer | Élevé |
| `src/lib/modules.ts:337` | `reglesDepuisMarque` | Lit `brand.extra.reglesNotation` | Surcharge des règles | Contrat documenté : `extra.regles` (`ponderation`, `seuilValidation`, `compensation`, `rattrapage`) | Aligner le nom et la forme du contrat avec le central | Élevé : les règles centrales sont ignorées |
| `src/lib/modules.ts:420-426` | `poidsEcue` | Coefficient puis crédits puis `1` par défaut | Moyenne des ECUE | Coefficient central de l'ECUE | Rendre le coefficient nullable et afficher une erreur si absent | Moyen : moyenne fausse avec un coefficient inventé |
| `src/lib/matieres.ts:98` | `lignesNotesEtudiant` | `coefficient: 1` pour une matière sans note | Affichage des matières sans résultat | Coefficient central indépendant du résultat | Lire le coefficient du référentiel ; ne pas inventer 1 | Moyen |
| `src/lib/matieres.ts:115-121` | `matieresInscrites` | `where: { year, semester }` | Liste des matières de l'étudiant | Inscription + formation + niveau + semestre + groupe | Filtrer par inscription/formation/niveau/UE/ECUE ; ajouter les modèles manquants | Élevé : matières d'une autre formation |
| `src/lib/matieres.ts:51-57` | `semestresDuNiveau` | Regex `(licence\|master\|doctorat)\s*(\d+)` puis S(2n-1), S(2n) | Choix des semestres de la page Notes | Semestres réellement configurés pour le niveau | Lire les semestres de l'inscription centrale | Élevé |
| `src/lib/matieres.ts:60-64` | `anneeScolaireEnCours` | Année calculée sur `new Date()` (septembre-août) | Année courante de la page Notes | Année universitaire centrale | Lire l'année de la configuration/inscription | Moyen |
| `src/lib/adapter.ts:70-102` | `computeFinal`, `statusOf`, `validationCodeOf` | 40/20/40, 40/60, seuil 10, meilleure session, jury | Adaptateur local et calcul client | `final`, `status`, `validationCode` centraux | En mode central, afficher les champs centraux sans recalcul | Élevé |
| `src/lib/adapter.ts:656-658` | `localAdapter.getCourses` | `where: { year, grades: { some: { studentId } } }` | Cours de l'étudiant | Cours inscrits, même sans note | Retirer la dépendance à l'existence d'une note ; filtrer par inscription | Élevé : matière invisible sans note |
| `src/lib/adapter.ts:703` | `average` | Seuil `>= 10` | Moyenne/validation locale | Décision centrale | En mode central, ne pas recalculer | Moyen |
| `src/lib/teacher-assignments.ts:34,65-67,174-176` | `getTeacherAssignments`, `getTeacherAssignmentStudents`, `getTeacherAffiliation` | `profilDonnees: "UNIVERSITE_LMD"`, `enrollmentStatus: "INSCRIT"`, filtre par `group` seul | Nombre d'étudiants, listes d'étudiants | Inscription, formation, niveau, groupe, année | Filtrer par inscription et affectation ; retirer le filtre de profil codé en dur | Élevé : étudiants d'autres formations comptés |
| `src/lib/teacher-assignments.ts:93-101` | `DEPARTEMENTS_PAR_PREFIXE` | Table MAT/STA/PHY/CHM/BIO/INF/GEO/ANG | Département de l'enseignant | Département central de l'enseignant | Lire `Teacher.departement`/référentiel central ; supprimer la table locale | Moyen |
| `src/lib/teacher-schedule-server.ts:22-24,84-86` | `getTeacherSchedule`, `getTeacherSlotDetail` | `profilDonnees: "UNIVERSITE_LMD"`, `enrollmentStatus: "INSCRIT"`, `group` seul | Effectifs et appel | Inscription et groupe centraux | Filtrer par inscription/affectation | Moyen |
| `src/lib/absences-rules.ts:195,199-217` | `POLITIQUE_ECOLE_INGENIEUR`, `POLITIQUE_UNIVERSITE_LMD` | Seuils 2/3/5, conseil 5, tolérances CM/TD/TP/CC/EXAMEN, délais | Politique d'absences et convocations | Paramètres académiques centraux | Lire la politique central ; ne pas appliquer les valeurs par défaut en production | Moyen |
| `src/lib/publication-notes.ts:46-50` | `publierNotesAuxEtudiants` | `coefficient: 1` | Fonction de publication locale | Validation/publication centrale | Fonction non utilisée actuellement ; la supprimer ou la brancher sur la validation centrale | Moyen (code mort dangereux) |

### 2.2 Données institutionnelles et configuration

| Fichier:ligne | Élément | Valeur codée en dur | Utilisation | Remplacement |
|---|---|---|---|---|
| `src/lib/brand-base.ts:48-67` | `DEFAULT_BRAND`, `SCHOOL_SIGLA` | « Université Abdou Moumouni », « UAM », CNDP, contacts | Repli de marque | `GET /configuration` ; en production centrale, ne pas retomber silencieusement sur ces valeurs |
| `src/lib/brand.ts:18-39` | `loadBrand` | Ordre central → `BRAND_CONFIG_JSON` → base locale → `PROFIL_ETABLISSEMENT` → défauts | Toutes les pages | Supprimer le repli local silencieux en mode central ; exposer un état « configuration indisponible » |
| `src/lib/central/configuration.ts:23-37` | `getConfigurationCentrale` | Retourne `null` et journalise un avertissement si le central échoue | Configuration | Journaliser et remonter une erreur explicite ; distinguer absente/incomplète/invalide/indisponible |
| `prisma/configuration-demo.mjs:19-45` | Configuration de démo | Année 2026/2027, S3, 16 semaines, semaine 11, options d'accueil, règles 40/20/40 | Seed de démonstration | Conservée pour les tests uniquement ; jamais source en production centrale |
| `src/lib/calendrier.ts:20-25` | `CALENDRIER_DEFAUT` | `2026-09-28`, 14 semaines, semaine 12, `2026-12-17` | Calendrier de repli | Calendrier central ; en prod centrale, erreur explicite si absent |
| `src/lib/calendrier.ts:48-55` | `parseCalendrier` | Nombre de semaines limité à 1..60 | Calendrier | Supprimer la limite arbitraire |
| `src/lib/options-accueil.ts:9-11` | `OPTIONS_ACCUEIL_DEFAUT` | `2026/2027`, `Semestre 1` | Options doctorant | Options centrales ; ne pas inventer l'année/semestre |
| `src/lib/semaines.ts:18` | `SEMESTRE_COURANT` | `"S3"` | Emploi du temps étudiant, enseignant, doctorant | Semestre de l'inscription/configuration centrale |
| `src/lib/notifications.ts:145` | `hrefFor` | Repli `targetSemester ?? "S3"` | Lien de notification de note | Semestre de la note/notification |
| `src/lib/teacher-dashboard.ts` + `prisma/seed-uam.mjs` | Données de tableau de bord | Effectifs et affectations lus en base locale | Accueil enseignant | Données centrales synchronisées |

### 2.3 Données utilisateurs et organisationnelles

| Fichier:ligne | Élément | Constat | Remplacement |
|---|---|---|---|
| `src/features/doctorant/server/moi.ts:22` | `ECOLE_DOCTORALE_UAM` | « École doctorale Sciences et Techniques — UAM » | Donnée institutionnelle centrale |
| `src/features/doctorant/server/moi.ts:25,295` | `EVAL_TP_DEMO_ID` | `eval_tp_1` sert de registre d'étudiants pour l'appel des surveillances | Liste d'étudiants de la surveillance ou du groupe centrale |
| `src/features/doctorant/server/moi.ts:48-49` | `faculteEtDepartement` | Repli `FAST`, `Mathématiques` ; département fabriqué à partir du texte | Faculté, département et formation centraux |
| `src/features/doctorant/server/moi.ts:469` | `getMaThese` | `ecole_doctorale` constante | Donnée de thèse/établissement centrale |
| `src/features/surveillances/server/surveillances.ts:11-12,31` | `EVAL_TP_DEMO_ID` | Même registre `eval_tp_1` pour l'appel enseignant | Liste d'étudiants de la surveillance/groupe |
| `src/app/enseignant/notes/demo-data.ts` | Listes fixes | 8 étudiants, 15 évaluations | Voir §2.1 |
| `src/lib/teacher-assignments.ts` | Permission locale | `ASSIGNMENT_READ`, `STUDENT_LIST_READ` lus dans `permissionCodes` local | `permissionCodes`/`evaluationScopes` centraux et validation du contrat |

### 2.4 Données temporelles et semestres

| Fichier:ligne | Constat | Remplacement |
|---|---|---|
| `src/app/(app)/layout.tsx:71,81` | `semester="S3"` et `semestreNum: "3"` | Semestre de l'inscription centrale |
| `src/app/(app)/notes/page.tsx:55,74,85,89` | Année locale, semestres déduits du niveau, repli `S3`, matières par `year`/`semester` | Inscription, formation, niveau, semestres et matières centraux |
| `src/app/(app)/tableau-de-bord/page.tsx:120,131` | Replis `2026/2027`, `S3` | Année/semestre centraux |
| `src/app/(app)/absences/page.tsx:32,94,105,107` | Repli `2026/2027`, `S3` | Année/semestre centraux |
| `src/app/(app)/sanctions/page.tsx:19,38,49` | Repli `2026/2027`, `S3` | Année/semestre centraux |
| `src/app/(app)/sanctions/[id]/page.tsx:20` | Repli `2026/2027` | Année centrale |
| `src/app/(app)/documents/page.tsx:19,38` | Repli `2026/2027`, `S3` | Année/semestre centraux |
| `src/app/(app)/annonces/page.tsx:14` | Repli `2026/2027` | Année centrale |
| `src/app/(app)/annonces/[id]/page.tsx:18` | Repli `2026/2027` | Année centrale |
| `src/app/(app)/emploi-du-temps/[slotId]/page.tsx:28` | Repli `2026/2027` | Année centrale |
| `src/app/api/v1/etudiant/emploi-du-temps/route.ts:35` | Repli `2026/2027` | Année centrale |
| `src/app/enseignant/page.tsx:140-141` | Replis `2026-2027`, `S1` | Année/semestre de l'affectation centrale |
| `src/app/enseignant/notes/teacher-notes.tsx:37-38` | « Année : 2026/2027 », « Semestre 3 » | Année/semestre centraux |
| `src/app/enseignant/emploi-du-temps/page.tsx:17` | `SEMESTRE_COURANT` | Semestre central |
| `src/app/doctorant/emploi-du-temps/page.tsx:17` | `SEMESTRE_COURANT` | Semestre central |
| `src/lib/teacher-schedule.ts:17-28,270` | Jours lun.-sam., grille 8 h–19 h, heures 8..18 | Grille horaire centrale (la grille dynamique existe déjà via `/api/v1/horaires/grille`, mais ces constantes restent utilisées) |
| `src/lib/teacher-schedule.ts:148-150` | `weekOptionLabel` utilise `isoWeekNumber` | Ne pas confondre semaine pédagogique et semaine ISO ; utiliser le libellé central |
| `src/app/api/v1/central/sync/route.ts:317` | `numero` 1..60 | Supprimer la borne arbitraire ou lire la borne centrale |
| `src/app/api/v1/central/sync/route.ts:335-336` | `emploiDuTemps.week` 1..53 | Ne pas limiter à 53 ; clarifier la sémantique |

### 2.5 Pages utilisant encore des données de démonstration

- `src/app/enseignant/notes/teacher-notes.tsx` : liste issue de `getFeuillesEnseignant`, mais en-tête codé en dur.
- `src/app/enseignant/notes/teacher-note-sheet.tsx` : étudiants fixes `DEMO_STUDENTS`, évaluation de repli.
- `src/features/notes/server/notes-service.ts` : évaluations et étudiants de démo.
- `src/app/api/enseignant/notes/import-analysis/route.ts` et route `errors.csv` : évaluations/étudiants de démo.
- `src/features/doctorant/server/moi.ts` et `src/features/surveillances/server/surveillances.ts` : registre `eval_tp_1` pour l'appel.
- `src/app/doctorant/notes/doctorant-notes.tsx` : options d'accueil issues de la configuration locale (repli `2026/2027`, `Semestre 1`).
- Les seeds (`prisma/seed.mjs`, `seed-uam.mjs`, `seed-uam-comptes.mjs`) sont interdits en `NODE_ENV=production` (`seed.mjs:21`, `seed-uam.mjs:12`, `seed-uam-comptes.mjs:12`). Ils restent acceptables pour les tests.

## 3. Phase A — Inventaire des modèles Prisma

Modèles présents dans `prisma/schema.prisma` (55 modèles) :

### Référentiel et scolarité
- `Student`, `Course`, `Grade`, `ScheduleSlot`, `SessionAttendance`, `ScheduleChangeRequest`, `Absence`, `CompteurAbsence`, `Convocation`, `Sanction`, `DocumentRequest`, `DocumentDownload`, `Notification`, `AuditJustificatif`.
- `Campagne`, `Filiere`, `ClassementValide`.

### Enseignement et encadrement
- `Teacher`, `TeachingAssignment`, `SupportItem`, `TeacherNotification`, `Encadrement`, `EncadrementMembre`, `EncadrementJalon`, `ReunionEncadrement`, `EncadrementDossier`, `EncadrementDocument`, `EncadrementDocumentVersion`, `EncadrementDocumentCommentaire`, `AuditEncadrement`.

### Messagerie interne (hors central)
- `Conversation`, `Message`, `BrouillonMessage`, `EnvoiProgramme`, `FichierMessage`.

### Synchronisation et données centrales locales
- `AffectationCentrale`, `SurveillanceCentrale`, `EvaluationCentrale`, `NoteEvaluation`, `AuditNote`, `PresenceSurveillance`, `IncidentSurveillance`, `SeanceDoctorant`, `PresenceSeanceDoctorant`.
- `SemainePedagogique`, `PeriodeSurveillance`, `ConfigurationEtablissement`, `SyncEvenementEntrant`, `SyncFileSortante`, `CopieLocale`.
- `DemandeReinitialisationMotDePasse`, `SessionChangementMotDePasse`, `EmailSimule`.

### Sessions et sécurité
- `TeacherSession`, `StudentSession`, `LoginAttempt`, `HoraireGrille`.

### Constats de modélisation
- Aucun modèle `Formation`, `Niveau`, `Semestre`, `UE`, `ECUE`, `Groupe`, `Inscription` / `InscriptionAnnuelle`.
- `Student.id` et `Teacher.id` et `Course.id` sont utilisés comme identifiants centraux ; il n'existe pas de champ `idCentral` distinct ni de contrainte d'unicité sur un identifiant central séparé.
- `Course.credits` est `Int` ; `Grade.credits` est `Int` ; `Grade.coefficient` est `Float` et obligatoire.
- `Grade` porte `coefficient` et `credits`, pas `Course`/`ECUE`.
- `Announcement` n'a pas de champ `idCentral` distinct (l'`id` est utilisé comme identifiant central).
- `Absence`, `Convocation`, `Sanction` n'ont pas de champ `idCentral` dédié ; l'annulation se fait par recherche de date/référence.
- `SemainePedagogique` a une contrainte unique `(semestre, numero)` qui peut entrer en conflit avec l'identité centrale.
- `SyncEvenementEntrant` stocke le journal complet, mais les tables métier ne conservent pas toutes l'historique des versions.

## 4. Phase A — Inventaire des entités de synchronisation

Entités acceptées par `POST /api/v1/central/sync` (`src/app/api/v1/central/sync/route.ts:11-36`) :

`configuration`, `etudiant`, `compte`, `inscription`, `cours`, `affectation`, `emploiDuTemps`, `resultat`, `absence`, `convocation`, `sanction`, `annonce`, `note`, `appel`, `message`, `signalement`, `affectationCentrale`, `surveillance`, `presence`, `incident`, `semaine`, `periodeSurveillance`, `campagne`, `enseignant`.

### Entités manquantes par rapport à la mission
- `formation`
- `niveau`
- `semestre`
- `ue`
- `ecue` (ou `matiere` distincte de `cours`)
- `groupe`
- `inscriptionAnnuelle` / `inscriptionSemestrielle` (l'entité `inscription` actuelle n'est pas un modèle)
- `calendrier` (les semaines existent, mais pas l'année/semestre/périodes d'évaluation/inscription comme entités)
- `horaireGrille` (la grille est lue en base locale, sans entité de synchronisation)
- `documentOfficiel` / `copieLocale` (traités par des routes multipart séparées, pas par `/sync`)

### Entités annulables
Liste actuelle (`route.ts:80-94`) : `etudiant`, `compte`, `inscription`, `affectation`, `emploiDuTemps`, `resultat`, `absence`, `convocation`, `sanction`, `annonce`, `semaine`, `periodeSurveillance`, `campagne`.

Constats :
- `cours` n'est pas annulable et son handler d'annulation est un no-op (`sync-service.ts:419`).
- `campagne` est annulée par suppression physique (`sync-service.ts:370,384`).
- `semaine` supprime le doublon naturel (`sync-service.ts:345`).
- Les entités `note`, `presence`, `incident`, `surveillance`, `affectationCentrale` ne sont pas dans la liste annulable, alors que leurs handlers gèrent parfois `annulation`.

## 5. Phase A — Services de lecture et d'écriture

### Lecture
- Étudiant : `src/lib/adapter.ts` (local Prisma) et `src/lib/adapter-http.ts` (HTTP central pour les 13 opérations documentées).
- Configuration/marque/calendrier : `src/lib/brand.ts`, `src/lib/central/configuration.ts`, `src/lib/configuration-locale.ts`, `src/lib/calendrier-server.ts`.
- Enseignant : `src/lib/teacher-assignments.ts`, `src/lib/teacher-schedule-server.ts`, `src/lib/teacher-dashboard.ts`, `src/features/notes/server/notes-service.ts` (accès local direct).
- Doctorant : `src/features/doctorant/server/moi.ts` via `getLocalCentralClient()`.
- Surveillances : `src/features/surveillances/server/surveillances.ts` via `getLocalCentralClient()`.
- Synthese synchronisation : `src/features/synchronisation/server/sync-service.ts` (`lireEntite`).
- Copies locales : `src/features/documents/server/copie-locale.ts` et routes `api/v1/documents-officiels`, `api/v1/fichiers/[id]/contenu`.

### Écriture
- Notes enseignant : `src/features/notes/server/notes-service.ts` (`ecrireFeuille`) → transaction locale + `enqueuerSortant` (`note`).
- Notes TP doctorant : `src/features/doctorant/server/central-client.ts` (LocalCentralClient) → transaction locale + `enqueuerSortant` (`note`).
- Présences surveillance : `central-client.ts` + `surveillances.ts` → `enqueuerSortant` (`presence`).
- Incidents : `central-client.ts` + `surveillances.ts` → `enqueuerSortant` (`incident`).
- Soumission d'évaluation : `src/app/api/v1/evaluations/[id]/soumission/route.ts` → `getLocalCentralClient()`.
- Synchronisation entrante : `sync-service.ts` (`recevoirEvenement`).
- Accusés de réception / file sortante : `src/app/api/v1/central/sortant/route.ts` (`GET`, `POST`).
- Documents officiels et copies : `src/app/api/v1/central/documents/route.ts`, `.../copies/route.ts`.

## 6. Phase A — Adaptateurs et mode central

| Adaptateur | Emplacement | Mode local | Mode HTTP | Constat |
|---|---|---|---|---|
| Étudiant | `src/lib/adapter.ts` / `adapter-http.ts` | Prisma | Endpoints `/etudiants/{id}/…` | HTTP opérationnel ; mais la page Notes étudiant utilise encore des fonctions locales (`matieresInscrites`, `semestresDuNiveau`, `anneeScolaireEnCours`, `exigencesParMatiere`, `modulesAffichage`) |
| Configuration | `src/lib/brand.ts` / `central/configuration.ts` | JSON/base locale/défauts | `GET /configuration` | Repli local silencieux si le central est indisponible |
| Doctorant / TP / surveillances | `src/features/doctorant/server/central-client.ts` | `LocalCentralClient` | `HttpCentralClient` existe | Client local utilisé pour les écrans de travail ; HTTP existe mais n'est pas branché. Rôle à clarifier avant toute évolution. |
| Notes enseignant | `notes-service.ts` | Prisma + démo | Aucun | `DEMO_*` dans le chemin de production |
| Messagerie | services locaux | Prisma | non central | Conforme à la règle « conversations privées internes » ; à distinguer des annonces officielles |

## 7. Phase A — Règles métier locales à remplacer

1. Calcul de note finale : `src/lib/adapter.ts:70-102`, `src/lib/modules.ts:360-520`, `modulesAffichage`.
2. Poids des ECUE : `src/lib/modules.ts:420-426` (coefficient > crédits > 1).
3. Seuil de validation : 10 (`adapter.ts:703`, `modules.ts:258`).
4. Défaillance : `statutDefaillance` explicite (correct), mais `DEF` et décisions dépendent des règles locales.
5. Absences : `POLITIQUE_*` et `ABSENCES_RULES` (`src/lib/absences-rules.ts`), seuils 2/3/5, tolérances, délais.
6. Semestres du niveau : regex (`matieres.ts:51-57`).
7. Année scolaire : horloge locale (`matieres.ts:60-64`).
8. Jours et heures de la grille : `teacher-schedule.ts:17-28,270` en parallèle de la grille dynamique.
9. Filtre des étudiants : `profilDonnees = "UNIVERSITE_LMD"`, `enrollmentStatus = "INSCRIT"`, `group` seul (`teacher-assignments.ts`, `teacher-schedule-server.ts`).
10. Permissions : `permissionCodes` locaux avec `ASSIGNMENT_READ` / `STUDENT_LIST_READ`.

## 8. Phase B — Matrice de correspondance

Légende : **OK** = correspondance exploitable ; **Partiel** = champ présent mais incomplet ou détourné ; **Manquant** = absent du contrat web/Prisma ; **Incompatible** = type ou relation incompatible ; **À confirmer** = décision centrale requise.

| Entité centrale (contrat API) | Champs contrat principaux | Table Prisma | Correspondance | Écarts / décisions |
|---|---|---|---|---|
| `configuration` | `document` | `ConfigurationEtablissement` | OK | Un seul document JSON. Attention : `extra.regles` documenté vs `extra.reglesNotation` lu par le web. À confirmer : forme exacte, comportement si incomplet/invalide/indisponible |
| `etudiant` / `compte` | `studentNumber, firstName, lastName, email, program, level, group, startYear, enrollmentStatus` (+ `personalEmail`, `motDePasseProvisoire`, `motDePasseExpireLe`, `profilDonnees`) | `Student` | Partiel | `id` central = `Student.id` ; pas de `idCentral` distinct ; `program`/`level`/`group` sont du texte, pas des relations Formation/Niveau/Groupe ; email de repli inventé `${id}@example.com` ; `program`/`level`/`group`/`startYear` vides acceptés |
| `enseignant` | `teacherNumber, firstName, lastName, email, personalEmail, roleCode, gradeCode, accountStatus, profilDonnees, etablissement, faculte, departement, periode, motDePasseProvisoire, motDePasseExpireLe` | `Teacher` | Partiel | `id` central = `Teacher.id` ; pas de `idCentral` distinct ; grade/statut professionnel séparés (`gradeCode`, `accountStatus`, `roleCode`) mais à confirmer avec les statuts C# |
| `inscription` | `enrollmentStatus, program, level, group, startYear` (annulation : `studentId`) | Aucun modèle dédié ; champs `Student` mis à jour | Incompatible | Écrase `Student` ; pas d'historique par année ; pas d'identifiant central d'inscription ; pas de semestre/formation/niveau reliés ; annulation = `enrollmentStatus = "ANNULE"` |
| `cours` | `code, title, teacher, credits, semester, year, description` | `Course` | Partiel / Incompatible | `credits Int` (décimales perdues) ; pas de coefficient ; pas de `ueId`/`ecueId`/parent ; pas de formation/niveau/groupe ; code unique mais pas d'`idCentral` distinct ; annulation no-op |
| `affectation` | `teacherId, courseId, groupCode, modality, academicYear, semester` (+ `status`, `responsibility`, `permissionCodes`, `evaluationScopes`) | `TeachingAssignment` | Partiel | Pas de `idCentral` distinct ; `groupCode` texte sans modèle Groupe ; `evaluationScopes` non mis à jour par le handler ; valeurs par défaut `CM`, `RESPONSABLE`, `ACTIVE`, `[]` ; recherche par tuple, pas par identifiant central ; permissions locales |
| `emploiDuTemps` | `courseId, week, day, start, end, kind, room, teacher, group, semester, year` (+ `teacherId`, `cancelled`, etc.) | `ScheduleSlot` | Partiel | `week` par défaut 12 ; `day` par défaut 1 ; `08:00`–`10:00` ; validation 1..53 ; `week` Int sans lien avec `SemainePedagogique` ; pas de `idCentral` distinct ; groupe texte |
| `resultat` | `studentId, courseId, year, semester` + `cc, tp, value, retake, jury, coefficient, credits, statutDefaillance, motifDefaillance, sourceDefaillance, publishedAt` | `Grade` | Partiel / Incompatible | `coefficient` et `credits` portés par le résultat (pas le référentiel) ; défaut `coefficient = 1`, `credits = 0` ; `credits Int` ; pas de `idCentral` distinct ; `id` créé seulement si `idCentral` commence par `g` ; recherche par tuple ; `publishedAt` peut être fourni par le central (à vérifier avec le circuit de validation) |
| `note` | `teacherId, code, course, group, evaluation, statut, notes` (+ `type: TP`, `etudiants`) | `EvaluationCentrale`, `NoteEvaluation` | Partiel | `id` central = `EvaluationCentrale.id` ; `type` forcé à `TP` ou `EVAL` ; `etudiants` JSON texte ; notes par `etudiantId` ; pas de rattachement à une UE/ECUE structurée ; le statut local (`a_saisir`/`enregistre`/`soumis`) n'est pas le statut central de validation/publication |
| `appel` | `slotId, teacherId, entries` | `SessionAttendance` | Partiel | `slotId` référence `ScheduleSlot` ; `studentId` texte ; pas de validation de l'appartenance de l'étudiant au groupe ; statuts `PRESENT`/`ABSENT` |
| `absence` | `studentId, date, start, end, kind` (+ champs LMD) | `Absence` | Partiel | Pas de `idCentral` distinct ; recherche par `studentId, date, start, end` ; défauts `08:00`, `10:00`, `CM` ; annulation par date (pas d'identifiant central) ; `statutLmd` distinct de `justified`/`pending` |
| `convocation` | `studentId, date, location, object, status` (+ `reference`, etc.) | `Convocation` | Partiel | `reference` utilisée comme clé ; pas de `idCentral` distinct ; annulation par `reference` ; valeurs par défaut `Conseil de discipline`, `Programmée` |
| `sanction` | `studentId, date, motif, decision, status` (+ `reference`, etc.) | `Sanction` | Partiel | `reference` comme clé ; pas de `idCentral` distinct ; annulation par `reference` ; valeurs par défaut `Active` |
| `annonce` | `title, body, category, audience` (+ audience, programme, niveau, groupe, pièces, actions) | `Announcement` | Partiel | `id` central = `Announcement.id` ; `publishedAt` par défaut `new Date()` ; `category` `INFORMATION` et `audience` `STUDENT` par défaut ; pas de `idCentral` distinct ; `annule` présent |
| `semaine` | `semestre, numero, dateDebut, dateFin` (+ `affichee`) | `SemainePedagogique` | OK mais contraint | `id` central = `SemainePedagogique.id` ; unicité `(semestre, numero)` ; suppression de l'ancien doublon ; `numero` 1..60 |
| `periodeSurveillance` | `du, au` (+ `active`, `libelle`) | `PeriodeSurveillance` | OK | `id` central = `id` ; annulation `annule=true, active=false` ; pas de suppression |
| `campagne` | `ouvertureLe, clotureLe, niveauxConcernes, filieres` | `Campagne`, `Filiere` | Partiel | `id` central = `Campagne.id` ; `niveauxConcernes` texte concaténé ; `filiere` supprimées puis recréées ; annulation = suppression physique |
| `affectationCentrale` | `studentId, ue, ueTitre, type, groupes, responsableId, responsableNom, du, au, statut` | `AffectationCentrale` | Partiel | `id` central = `id` ; `groupes` JSON texte ; pas de clé étrangère vers Formation/Niveau/UE/ECUE/Teacher ; `studentId` non relié par FK ; champs texte |
| `surveillance` | `intitule, ue, ueTitre, date, debut, fin, salle, effectif, surveillants, consignes` (+ `studentId`, `teacherId`) | `SurveillanceCentrale` | Partiel | `id` central = `id` ; `surveillants` JSON texte ; `studentId`/`teacherId` sans FK ; `annule` présent |
| `presence` | `surveillanceId, etudiantId, statut` | `PresenceSurveillance` | Partiel | Pas de `idCentral` distinct ; clé `(surveillanceId, etudiantId)` ; statuts `PRESENT`/`ABSENT` ; `enregistrePar` texte |
| `incident` | `surveillanceId, texte, creePar` (+ `pieceJointeId`) | `IncidentSurveillance` | OK | `id` central = `id` ; `pieceJointeId` sans FK ; `annule` présent |
| `signalement` | `slotId, teacherId, type, motif` (+ `status`, propositions) | `ScheduleChangeRequest` | Partiel | `reference` comme clé ; `id` local auto ; pas de `idCentral` distinct ; statut local `EN_ATTENTE` |
| `message` | `conversationId, texte` (+ auteur, pièces) | `Conversation`, `Message` | Partiel | Messagerie locale ; un message central n'est inséré que si la conversation existe déjà ; à garder hors central pour les conversations privées. Clarifier le cas des messages officiels |
| `documents officiels` | multipart `id, studentId, type, titre, version, sha256, fichier` | `CopieLocale` | OK | Stockage versionné, SHA-256, annulation sans suppression ; route `DELETE` dédiée. Ne passe pas par `/sync` |
| `copies locales` | multipart `entite, idCentral, version, sha256, fichier` | `CopieLocale` | OK | Voir ci-dessus ; entités autorisées à vérifier dans le code |
| `HoraireGrille` | Non exposé dans `/sync` | `HoraireGrille` | Manquant | La grille est lue en base locale ; le contrat mentionne `GET /horaires/grille` mais aucune synchronisation de grille n'est définie |

### Champs/entités à confirmer avec l'équipe centrale

- Correspondance exacte entre les modèles C# et les noms de payload (`cours` vs UE/ECUE, `affectation` vs `affectationCentrale`).
- Identifiants centraux : est-ce que les identifiants C# sont déjà utilisés comme `id` locaux, ou faut-il ajouter `idCentral` partout ?
- Forme exacte de `extra.regles` et `extra.calendrier` (le document `INTEGRATION-CENTRALE.md` et le code divergent sur `regles` vs `reglesNotation`).
- Liste des statuts officiels : étudiants, enseignants, comptes, résultats, évaluations, campagnes, annulations.
- Portée des semestres et des semaines : `emploiDuTemps.week` est-il un numéro de semaine pédagogique, une semaine ISO ou un rang dans le semestre ?
- Règles d'annulation par entité : statut à poser, conservation de l'historique, réactivation.
- Emplacement du coefficient et précision des crédits (décimal, échelle).
- Rôle des permissions `permissionCodes`/`evaluationScopes` et leur format exact.

## 9. Incompatibilités classées

### Bloquantes
1. Absence de modèles Formation/Niveau/Semestre/UE/ECUE/Groupe/Inscription.
2. `Course.credits` et `Grade.credits` en `Int`.
3. Coefficient absent du référentiel et valeur par défaut `1`.
4. `matieresInscrites(year, semester)` ne respecte pas la formation, le niveau et l'inscription.
5. `DEMO_*` et `eval_tp_1` dans les chemins de production (notes enseignant, import, appel surveillances).
6. Deux clients centraux coexistents (`LocalCentralClient` et `HttpCentralClient`) sans politique d'usage unique documentée. Le local-first est le choix actuel des écrans de travail ; il ne faut pas le remplacer aveuglément.
7. Les écrans enseignant/doctorant lisent la base locale, y compris en mode `CENTRAL_CLIENT=http` ; ce comportement doit être assumé ou corrigé explicitement.
8. Annulations destructives (`campagne`, `semaine`) et absence d'historique d'inscription.
9. Configuration centrale `extra.regles` ignorée par `extra.reglesNotation`.
10. Recalcul local des notes côté étudiant en mode HTTP (`modulesAffichage`).

### Majeures
11. Limites arbitraires `numero <= 60` et `week <= 53`.
12. Année/semestre codés en dur ou dérivés localement (layout, pages, `SEMESTRE_COURANT`, `anneeScolaireEnCours`, `semestresDuNiveau`).
13. Repli silencieux sur la configuration locale/démo si le central est indisponible.
14. Filtres étudiants par `profilDonnees` et `group` seul.
15. `getCourses` dépend de l'existence d'une note.
16. Valeurs par défaut inventées dans les handlers de synchronisation (`email`, `program`, `week=12`, `08:00`, `coefficient=1`, `credits=0`, etc.).
17. Statut de validation/publication : le web passe à `soumis` localement ; il faut vérifier que seule la validation centrale publie.
18. `HoraireGrille` sans entité de synchronisation.

### Mineures / à nettoyer
19. Suffixes `-CC-2026S1` / `-TP-2026S1` dans les exports CSV.
20. En-têtes d'année/semestre codés en dur dans les listes de notes.
21. `publication-notes.ts` non utilisé mais dangereux (`coefficient: 1`).
22. `ECOLE_DOCTORALE_UAM`, `FAST`, `Mathématiques` dans le service doctorant.
23. Table `DEPARTEMENTS_PAR_PREFIXE` dans `teacher-assignments.ts`.

## 10. Phase C — Plan d'harmonisation proposé

### Phase 0 — Décisions à valider (bloquante)
Valider avec l'équipe centrale et la scolarité :
- le contrat des entités manquantes et des champs exacts ;
- la stratégie d'identifiants centraux ;
- la forme de `extra.regles`, du calendrier et des statuts ;
- les règles d'annulation et l'historique d'inscription ;
- la sémantique des semaines et le circuit de validation/publication.

### Phase 1 — Socle de données et contrat
- Ajouter les modèles manquants : Formation, Niveau, Semestre, UE, ECUE, Groupe, InscriptionAnnuelle/InscriptionSemestrielle.
- Ajouter `idCentral` (ou confirmer l'usage de l'`id` central) avec contraintes d'unicité.
- Passer les crédits en décimal (`Decimal` ou `Float`), rendre le coefficient nullable et le déplacer vers le référentiel.
- Ajouter les champs d'annulation/statut manquants et l'historique.
- Ajouter les entités de synchronisation manquantes, les schémas OpenAPI et la validation.
- Supprimer les limites arbitraires de semaines et les valeurs par défaut inventées.
- Tests : synchronisation, idempotence, annulations, conflits, migration.

### Phase 2 — Configuration, calendrier et institutionnel
- Une seule source de configuration centrale ; aligner `regles`/`reglesNotation`.
- Supprimer le repli local silencieux en production centrale ; ajouter des états explicites `disponible`, `incomplète`, `invalide`, `indisponible`.
- Rendre l'année, les semestres, les semaines et les périodes dynamiques.
- Supprimer les constantes `SEMESTRE_COURANT`, les replis `2026/2027` et `S3`, `CALENDRIER_DEFAUT` en production, `OPTIONS_ACCUEIL_DEFAUT`.
- Brancher ou synchroniser `HoraireGrille`.
- Tests : configuration changée sans redéploiement, central indisponible, semaines > 53.

### Phase 3 — Espace étudiant
- Page Notes : lire l'inscription, la formation, le niveau, le semestre et les UE/ECUE centraux.
- Supprimer `semestresDuNiveau`, `anneeScolaireEnCours`, `matieresInscrites(year, semester)`.
- Afficher les matières même sans résultat ; ne plus dépendre de `grades.some`.
- En mode HTTP, afficher `final`, `status`, `validationCode` centraux sans recalcul client.
- Gérer explicitement un coefficient manquant.
- Tests : deux formations partageant année/semestre, matière sans note, crédits décimaux, mode HTTP.

### Phase 4 — Espace enseignant
- Supprimer `DEMO_EVALUATIONS` et `DEMO_STUDENTS` des chemins de production.
- `getFeuillesEnseignant` / `getFeuilleEnseignant` / `getEtatFeuilleEnseignant` : partir des évaluations et étudiants centraux.
- `TeacherNoteSheet` : recevoir les étudiants de l'évaluation en props ; supprimer l'évaluation de repli ; code de feuille central.
- Import CSV : partir de l'évaluation/étudiants réels.
- Filtres enseignants : utiliser inscription, formation, niveau et groupe ; ne plus filtrer seulement par `group` et `profilDonnees`.
- Remplacer `DEPARTEMENTS_PAR_PREFIXE` par le département central.
- Brancher l'emploi du temps, les affectations et les évaluations sur le central (ou la base synchronisée) et non sur des listes locales.
- Tests : feuille d'un autre groupe, étudiant hors groupe, matière sans note, mode central.

### Phase 5 — Espace doctorant et surveillances
- Supprimer `EVAL_TP_DEMO_ID` ; utiliser les étudiants de la surveillance ou du groupe.
- Supprimer `ECOLE_DOCTORALE_UAM`, `FAST`, `Mathématiques` ; lire les données centrales.
- Clarifier le rôle de `getLocalCentralClient()` et `getCentralClient()`. Conserver le local-first si ce choix est validé ; ne pas remplacer le client de façon globale.
- Options d'accueil : central, sans repli silencieux.
- Tests : surveillance sans `eval_tp_1`, modes local et HTTP, options centrales.

### Phase 6 — Annulations, erreurs, validation et non-régression
- Annulations sans suppression physique ; journalisation ; réactivation.
- Erreurs explicites pour configuration invalide/incomplète, coefficient manquant, matière sans description, etc.
- Vérifier le circuit : brouillon → soumission → validation centrale → publication.
- Tests unitaires, intégration, synchronisation, non-régression, build, TypeScript.
- Conserver l'interface graphique existante (aucun changement de design).

## 11. Fichiers concernés par les phases (indicatif)

- Modèles/contrat : `prisma/schema.prisma`, `prisma/migrations/*`, `src/app/api/v1/central/sync/route.ts`, `src/features/synchronisation/server/sync-service.ts`, `docs/openapi-central.yaml`, `docs/INTEGRATION-CENTRALE.md`.
- Configuration/calendrier : `src/lib/brand.ts`, `src/lib/brand-base.ts`, `src/lib/central/configuration.ts`, `src/lib/calendrier.ts`, `src/lib/calendrier-server.ts`, `src/lib/options-accueil.ts`, `src/lib/semaines.ts`, `src/lib/modules.ts`, `src/lib/absences-rules.ts`.
- Étudiant : `src/lib/adapter.ts`, `src/lib/adapter-http.ts`, `src/lib/matieres.ts`, `src/app/(app)/notes/page.tsx`, `src/app/(app)/notes/notes-modules-view.tsx`, pages avec replis d'année/semestre.
- Enseignant : `src/features/notes/server/notes-service.ts`, `src/app/enseignant/notes/teacher-note-sheet.tsx`, `src/app/enseignant/notes/teacher-notes.tsx`, `src/app/enseignant/notes/demo-data.ts`, routes `import-analysis`, `src/lib/teacher-assignments.ts`, `src/lib/teacher-schedule-server.ts`, `src/lib/teacher-dashboard.ts`.
- Doctorant/surveillances : `src/features/doctorant/server/moi.ts`, `src/features/doctorant/server/central-client.ts`, `src/features/surveillances/server/surveillances.ts`, `src/app/api/v1/evaluations/[id]/soumission/route.ts`.
- Tests : `tests/sync-db.test.ts`, `tests/lot-central.test.ts`, `tests/configuration-locale.test.ts`, `tests/integration-centrale.test.ts`, tests e2e des trois espaces.

## 12. Tests non exécutés et limites

- Aucun test unitaire, d'intégration ou e2e n'a été exécuté pendant cet audit.
- Aucun test contre une instance réelle du système central C# n'est possible dans ce dépôt (pas de code C# ni d'URL centrale).
- Les constats sont issus de la lecture statique du code de la branche `fix/sync-conflict-preserves-db` au commit `c81f434`.
- Les documents `docs/INTEGRATION-CENTRALE.md` et `docs/openapi-central.yaml` décrivent le contrat côté web ; ils ne remplacent pas le code C#.
