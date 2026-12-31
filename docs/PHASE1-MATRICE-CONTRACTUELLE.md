# Phase 1 — Matrice contractuelle et adaptations proposées

- Branche : `fix/sync-conflict-preserves-db`
- Commit de référence : `c81f434`
- Statut : version 0.3. Réponses du central intégrées les 30/12/2026 (1re et 2e série). Aucun modèle, service, écran ou contrat n'est modifié par ce document.
- Source des constats : code de la branche, `prisma/schema.prisma`, `src/features/synchronisation/server/sync-service.ts`, `src/app/api/v1/central/sync/route.ts`, `src/features/doctorant/server/central-client.ts`, `src/lib/adapter.ts`, `src/lib/adapter-http.ts`, `docs/INTEGRATION-CENTRALE.md`, `docs/APPELS-CENTRAL-RESTANTS.md`, `docs/openapi-central.yaml`.
- Réponses du central : reprises du message du 30/12/2026 (questions 1 à 13). Le fichier `docs/Reponses-questions-web-phase1.md` est chez le central ; il n'est pas dans ce dépôt. Les noms C# confirmés, les formes exactes des règles et du calendrier et les statuts d'inscription sont repris ci-dessous. Le reste est marqué « à confirmer ».

> Errata par rapport au premier audit : le point 11 disait qu'il fallait remplacer `getLocalCentralClient()` par `getCentralClient()`. Cette formulation était trop directe. `docs/APPELS-CENTRAL-RESTANTS.md` et `tests/consultation-sans-central.test.ts` montrent que le client local est un choix d'architecture pour les écrans de travail : lecture de la base synchronisée, écriture locale et file sortante dans la même transaction. La comparaison des deux clients figure au §6.

## 1. Décisions validées qui encadrent la matrice

1. Le central possède la structure pédagogique : `Formation → Niveau → Semestre → UE → ECUE`.
2. Les groupes, inscriptions et affectations ont des relations réelles. Les identifiants centraux sont conservés et utilisés dans les relations.
3. Les crédits acceptent les décimales sans perte de précision. Les coefficients existent dans le référentiel, indépendamment des notes et résultats.
4. Aucune valeur de remplacement automatique : pas de coefficient `1`, pas de crédit `0`, pas de règle `40/20/40`, pas de seuil `10` inventé.
5. `Student` porte l'identité permanente. Les inscriptions académiques sont des objets successifs et historisés.
6. Les données de démonstration ne participent pas aux traitements de production.
7. Les règles de notation et le calendrier viennent du central. La divergence `extra.regles` / `extra.reglesNotation` doit être tranchée avec le central.
8. La soumission de l'enseignant n'est pas une validation. Le web ne publie qu'après le statut de validation ou de publication du central.
9. Une annulation n'est pas une suppression physique. Chaque entité garde son identifiant, son statut et sa trace.
10. Les semaines pédagogiques et l'année/semestre sont dynamiques. Le web ne fixe ni 53 semaines, ni 60 semaines, ni `2026/2027`, ni `S3`.
11. Les phases sont : contrat, modèles, synchronisation, interfaces, vérification. Aucune modification structurelle avant validation du contrat.

## 2. Règles générales du modèle cible

### 2.1 Identifiants

Deux options sont possibles. Elles ne sont pas équivalentes.

| Option | Principe | Avantage | Inconvénient | Recommandation |
|---|---|---|---|---|
| A | Pour les entités synchronisées, `id` est l'identifiant central. Les entités purement locales gardent un `id` local et un `idCentral` nullable. | Cohérent avec `Student`, `Teacher`, `Course`, `EvaluationCentrale`, etc. dans le code actuel. Relations directes avec les identifiants centraux. Moins de traduction. | Un identifiant central doit être stable et accepté partout. Les entités locales et synchronisées n'ont pas la même règle. | Option recommandée, à confirmer avec le central. |
| B | Toutes les tables ont un `id` local et un `idCentral` unique. Les relations utilisent l'`id` local. | Découple la base locale des identifiants centraux. Facile si un identifiant central change. | Migration plus lourde. Il faut traduire chaque identifiant à l'entrée et à la sortie. | À retenir si le central confirme que ses identifiants peuvent changer. |

Réponse du central : le contrat garde `idCentral`, un `Guid` stable et jamais réutilisé. Le web choisit sa clé primaire. Garder `idCentral` comme colonne unique est recommandé (proche de l'option B). Points d'attention : un étudiant et son compte ont deux identifiants distincts.

Dans tous les cas :

- une relation ne doit jamais être établie par un code texte, un matricule ou un libellé ;
- une relation doit utiliser l'identifiant central de l'entité référencée ;
- `studentNumber` et `teacherNumber` restent des identifiants métier uniques, mais pas des clés de relation ;
- les événements de synchronisation utilisent `idCentral` et `idEvenement` comme aujourd'hui.

### 2.2 Types

| Donnée | Type cible | Règle |
|---|---|---|
| Crédits | `Decimal` (PostgreSQL `numeric`), échelle à confirmer | Ne jamais convertir avec `Number()` avant stockage. Le contrat doit préciser si l'entrée est un nombre JSON, une chaîne décimale ou un entier. |
| Coefficient | `Decimal?` ou `Decimal` selon le central | Nullable tant que le central ne fournit pas la valeur. Jamais `1` par défaut. |
| Notes | `Decimal?` ou `Float?` | La précision officielle des notes doit être confirmée. Les notes sont déjà arrondies à 2 décimales dans le code actuel, mais ce n'est pas une décision du central. |
| Dates et heures | `DateTime` pour les instants ; `String` pour les dates et heures locales du contrat | Respecter les conventions du contrat : dates ISO, heures `HH:MM`. |
| Statuts | `String` ou énumération locale alignée sur les valeurs centrales | Les valeurs exactes viennent du central. Ne pas mélanger statut local de saisie et statut central de validation. |
| Relations | Clés étrangères | Remplacer les champs JSON `groupes`, `etudiants`, `surveillants` quand ils représentent des relations métier. Les listes réellement variables peuvent rester JSON si le contrat le confirme. |

### 2.3 Traçabilité et annulation

Chaque entité synchronisée doit pouvoir porter, selon le contrat :

- `id` central stable ;
- `annule Boolean @default(false)` ou un `statut` central explicite ;
- `annuleLe DateTime?` et `motifAnnulation String?` si le central les fournit ;
- l'identifiant de l'événement dans `SyncEvenementEntrant` ;
- la version reçue.

Une annulation ne supprime pas la ligne. Une deuxième annulation du même identifiant est un no-op idempotent ou une mise à jour de statut, pas une erreur ni une suppression. Une réactivation éventuelle doit être prévue par le contrat.

## 3. Matrice détaillée : référentiel pédagogique

Légende des statuts : **Principe validé** = orientation validée par vos soins ; **À confirmer** = le nom C# ou la forme exacte manque ; **Existant à migrer** = le web contient déjà un modèle proche.

### 3.1 Formation, Niveau, Semestre, UE, ECUE, Groupe

| Entité cible | Champs web proposés | Identifiant | Relations | Synchronisation et annulation | C# exact | Statut |
|---|---|---|---|---|---|---|
| `Formation` | `code`, `libelle`, `description?`, `statut?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `niveaux[]`, `inscriptions[]`, `groupes[]?` | Entité à ajouter à `/api/v1/central/sync` et à l'OpenAPI. Création/mise à jour par identifiant central. Annulation par statut, sans suppression. Un `Niveau` reçu avant sa `Formation` reste en attente. | C# : `AcademicProgram`, avec `ProgramVersion` et `ProgramVersionYear` (à créer). Q-J désigne la relation version ↔ année (`ProgramVersionYear`), pas le cas « UE sans ECUE ». | Confirmé par le central |
| `Niveau` | `formationId`, `versionProgrammeId`, `code`, `libelle`, `ordre`, `statut?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `formation`, `versionProgramme`, `semestres[]`, `inscriptions[]`, `groupes[]?` | Même mécanisme. Le niveau n'est plus déduit du texte `Student.level`. Aucun semestre n'est déduit par regex. Les deux semestres d'une année se trouvent par le niveau. | C# : `ProgramLevel`. Lien niveau-semestre : `LevelSemester` (à créer). | Confirmé par le central |
| `Semestre` | `anneeId`, `code`, `libelle`, `ordre`, `statut?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `annee`, `niveaux[]` via `NiveauSemestre`, `ues[]`, `semaines[]`, `evaluations[]` | Entité structurelle. Le semestre d'une année est porté par `AcademicPeriod` et le lien `LevelSemester` / `ProgramVersionYear`. Aucun `S1..S6` inventé. | C# : `AcademicPeriod` ; liens `LevelSemester` et `ProgramVersionYear` (à créer). | Confirmé par le central |
| `UE` | `semestreId`, `code`, `libelle`, `credits? Decimal`, `coefficient? Decimal`, `statut?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `semestre`, `ecues[]`, `resultats[]?`, `affectations[]?` | Entité à ajouter. Crédits et coefficient sont portés à la fois par l'UE et par l'ECUE, en `decimal?`. `null` est transmis tel quel, jamais `1`. Le `Course.teacher` plat n'est pas repris. | C# : `TeachingUnit`. Ajout validé : `TeachingUnit.PeriodId`. Crédits/coefficient `decimal?`. | Confirmé par le central ; `PeriodId` à créer |
| `ECUE` | `ueId`, `code`, `libelle`, `credits? Decimal`, `coefficient? Decimal`, `description?`, `statut?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `ue`, `evaluations[]`, `resultats[]`, `seances[]`, `notes[]`, `supports[]?` | Remplace `Course` comme unité pédagogique de référence. Le coefficient est disponible sans note et sans résultat. Les crédits sont décimaux. La ligne `cours` web actuelle correspond à une ECUE. L'UE parente est transmise par relation. | C# : `CourseElement`, rattachée par `UnitId`. Cas d'une UE sans ECUE : **non tranché (R-19)**. | Confirmé par le central ; R-19 ouvert |
| `Groupe` | `code`, `libelle`, `niveauId`, `versionProgrammeId`, `anneeId` obligatoire, `type` (`TD` ou `TP`), `statut?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable), unicité `(anneeId, versionProgrammeId, niveauId, type, code)` | `niveau`, `versionProgramme`, `annee`, `inscriptions[]?`, `affectationsEnseignant[]?`, `affectationsEtudiant[]?`, `evaluations[]?`, `seances[]?` | Remplace les textes `group`, `groupCode` et les JSON `groupes`. Groupes `TD` et `TP` = entités distinctes. Une inscription annuelle est liée aux deux groupes séparément. Pas de groupe CM ni administratif décidé. Proposition du central : un groupe appartient à un niveau (formation + niveau) et à une année ; partageable entre les ECUE de ce niveau, pas entre formations ou niveaux différents. | C# : référentiel central ; identifiant stable, code, libellé, rattachement pédagogique. Rattachement exact et partage : **non défini (R-15)**. | Confirmé pour TD/TP ; R-15 ouvert |

### 3.2 Ce que devient `Course`

`Course` est une table plate utilisée partout : `Course.title`, `Course.teacher`, `Course.credits`, `Course.semester`, `Course.year`, `Course.code`. Elle ne peut pas rester la seule représentation du référentiel.

Cible proposée :

- `Course` est remplacée par `UE` et `ECUE` (ou par `ECUE` seule si le central ne transmet pas les UE comme entités séparées ; décision à confirmer).
- Les écrans continuent à recevoir un DTO `CourseView` compatible, mais l'adaptateur construit ce DTO à partir de `ECUE` et de ses relations. Le design des écrans ne change pas.
- `Course.teacher` ne doit plus être la source de l'enseignant : la relation passe par `AffectationEnseignant`.
- `Course.year` et `Course.semester` ne doivent plus être les seuls filtres : une ECUE appartient à un semestre et une inscription.
- `Course.credits Int` devient un champ décimal sur l'entité que le central désigne.

Adaptation progressive : ne pas supprimer `Course` avant la migration des données, des clés et des écrans. Une période de compatibilité peut conserver une vue ou un adaptateur de lecture. Aucun nouvel écran ne doit dépendre de `Course` comme référentiel.

## 4. Matrice détaillée : identités, inscriptions, affectations

### 4.1 Étudiant, enseignant et inscriptions

| Entité cible | Champs web proposés | Identifiant | Relations | Synchronisation et annulation | C# exact | Statut |
|---|---|---|---|---|---|---|
| `Student` (identité permanente) | `studentNumber` unique, `firstName`, `lastName`, `email`, `personalEmail?`, `passwordHash`, `mustChangePassword`, `passwordExpiresAt?`, `photoUrl?`, `profileDonnees?`, `accountStatus?`, `annule?` | `id` = identifiant central | `inscriptions[]`, `results[]`, `notes[]`, `absences[]`, `convocations[]`, `sanctions[]` | `etudiant` / `compte` ne porte plus les champs académiques `program`, `level`, `group`, `startYear`, `enrollmentStatus`. Ces champs passent dans l'inscription. Le statut du compte (actif, suspendu, désactivé) reste sur l'identité. Une annulation de compte suspend les sessions, sans perte d'historique. | Champs d'identité et statut de compte : **à confirmer** | Principe validé ; champs à confirmer |
| `InscriptionAnnuelle` | `studentId`, `formationId`, `niveauId`, `anneeScolaire`, `groupeTdId?`, `groupeTpId?`, `statut`, `dateDebut?`, `dateFin?`, `annule`, `annuleLe?`, `motifAnnulation?` | `idCentral` (`Guid` stable) de l'inscription | `student`, `formation`, `niveau`, `groupeTd?`, `groupeTp?`, `inscriptionsSemestrielles[]?` | Entité nouvelle, distincte de la fiche permanente. Une nouvelle inscription annuelle crée une nouvelle ligne. Elle n'écrase jamais les inscriptions précédentes. L'historique est conservé. L'annulation pose un statut, sans suppression. Unicité proposée : (`StudentFileId`, `AcademicYearId`). Les deux semestres se trouvent par le niveau. Groupes TD et TP liés séparément. | C# : `StudentEnrollment`, avec `StudentFileId` et `AcademicYearId`. Statuts tranchés (D-INT-38) : `Active`, `Suspendue`, `Annulee`, `Cloturee`. | Confirmé par le central |
| `InscriptionSemestrielle` (optionnelle) | `inscriptionAnnuelleId`, `semestreId`, `groupeId?`, `statut`, `annule`, `annuleLe?` | `idCentral` | `inscriptionAnnuelle`, `semestre`, `groupe?` | Le central ne décrit qu'une inscription annuelle. Les deux semestres se trouvent par le niveau. Ne pas créer cette entité sans réponse explicite du central. | Existence et champs : **à confirmer** | À confirmer — ne pas créer pour l'instant |
| `Teacher` | `teacherNumber` unique, `firstName`, `lastName`, `email`, `personalEmail?`, `passwordHash`, `mustChangePassword`, `passwordExpiresAt?`, `roleCode`, `gradeCode?`, `accountStatus`, `profileDonnees?`, `etablissement?`, `faculte?`, `departement?`, `periode?` | `id` = identifiant central | `affectations[]`, `seances[]`, `evaluations[]`, `surveillances[]` | Le département, la faculté et l'établissement viennent du central. Ne plus déduire le département par préfixe de code. L'annulation du compte suspend les sessions. | Champs d'affiliation et statuts : **à confirmer** | Existant à migrer ; champs à confirmer |

### 4.2 Affectations

| Entité cible | Champs web proposés | Identifiant | Relations | Synchronisation et annulation | C# exact | Statut |
|---|---|---|---|---|---|---|
| `AffectationEnseignant` (remplace `TeachingAssignment`) | `teacherId`, `ueId?`, `ecueId?`, `groupeId`, `modalite`, `responsabilite`, `anneeScolaire`, `semestreId`, `statut`, `permissionCodes?`, `evaluationScopes?`, `validFrom?`, `validTo?`, `annule`, `annuleLe?` | `id` = identifiant central | `teacher`, `ue?`, `ecue?`, `groupe`, `semestre`, `evaluations[]?` | Les textes `groupCode`, `academicYear`, `semester` et `courseId` sont remplacés par des relations. `permissionCodes` et `evaluationScopes` restent fournis par le central, avec un format à valider. Une annulation passe le statut à `REVOQUEE` (ou le statut central équivalent), sans suppression. Aucun statut `ACTIVE`, `RESPONSABLE` ou `permissionCodes = []` inventé si le champ manque. | Entité et sémantique des permissions : **à confirmer** | Principe validé ; champs à confirmer |
| `AffectationEtudiant` (remplace `AffectationCentrale`) | `studentId`, `inscriptionId?`, `ueId?`, `ecueId?`, `groupeIds[]` (ou relation N:N), `type` (TD/TP), `responsableId`, `du`, `au`, `statut`, `annule`, `annuleLe?` | `id` = identifiant central | `student`, `inscription?`, `ue?`, `ecue?`, `groupes[]`, `responsable` | Les champs `ue`, `ueTitre`, `responsableNom` et le JSON `groupes` deviennent des relations ou des champs dérivés du référentiel. Une annulation passe le statut à `revoquee` (ou statut central), sans suppression. Le rôle exact de cette entité (affectation d'un doctorant, affectation pédagogique d'un étudiant) doit être nommé par le central. | Sémantique, champs et relations : **à confirmer** | Principe validé ; sémantique à confirmer |

## 5. Matrice détaillée : évaluations, notes, résultats, calendrier

### 5.1 Évaluations et notes

| Entité cible | Champs web proposés | Identifiant | Relations | Synchronisation et annulation | C# exact | Statut |
|---|---|---|---|---|---|---|
| `Evaluation` (remplace `EvaluationCentrale`) | `ueId?`, `ecueId?`, `groupeId?`, `type`, `intitule`, `semestreId`, `anneeScolaire`, `responsableId`, `statutLocal`, `statutCentral?`, `valideLe?`, `publieLe?`, `motifCorrection?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `ue?`, `ecue?`, `groupe?`, `semestre`, `responsable`, `etudiants[]`, `notes[]`, `resultat?` | Le type n'est plus forcé à `TP` ou `EVAL` ; il vient du central. La liste des étudiants se déduit de l'ECUE, du groupe et de l'inscription annuelle. Statuts proposés (non validés) : côté web `a_saisir`, `enregistre`, `soumis` ; côté central `recu`, `en_controle`, `valide`, `rejete`, `publie`. Une annulation conserve l'évaluation et ses notes. | M07 n'existe pas. Statuts proposés non validés. Identifiant d'évaluation : **non défini** ; option recommandée : le central crée les feuilles et transmet leur identifiant stable. Le contrat `note` accepte `TP` seulement ; extension à `EVAL` à valider, sans nouvelle route. | Principe validé ; statuts et identifiant à confirmer |
| `EvaluationEtudiant` (remplace le JSON `EvaluationCentrale.etudiants`) | `evaluationId`, `studentId`, `inscriptionId?` | clé composée ou identifiant central | `evaluation`, `student`, `inscription?` | La liste des étudiants vient du central ou de l'affectation. Interdiction de compléter avec `DEMO_STUDENTS` ou avec le groupe seul. Si un étudiant manque, erreur explicite. | Format et source de la liste : **à confirmer** | Principe validé ; modèle à confirmer |
| `NoteEvaluation` | `evaluationId`, `studentId`, `valeur?`, `statut?`, `updatedBy`, `updatedAt`, `annule`, `annuleLe?`, `idCentral?` | `id` local ; `idCentral?` unique si le central en fournit un | `evaluation`, `student`, `inscription?` | La note saisie par l'enseignant reste locale jusqu'à la transmission. La file sortante porte l'opération. Le central valide et renvoie le statut. Le web ne crée aucun résultat publié ici. | Identifiant de note, précision et statuts : **à confirmer** | Principe validé ; contrat à confirmer |
| `Resultat` (remplace `Grade`) | `studentId`, `ecueId`, `inscriptionId?`, `anneeScolaire`, `semestreId`, `cc?`, `tp?`, `value?`, `retake?`, `jury?`, `final?`, `status`, `validationCode?`, `publishedAt?`, `statutDefaillance`, `motifDefaillance?`, `sourceDefaillance?`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `student`, `ecue`, `inscription?`, `semestre` | Le résultat vient du central. `final`, `status`, `validationCode` et `publishedAt` ne sont pas recalculés par le web. `publishedAt` n'est accepté que si le central le fournit avec un statut validé/publié. Le coefficient et les crédits ne sont pas la propriété du résultat : ils restent dans le référentiel. Si le central les envoie dans le résultat, ils sont stockés seulement comme valeurs reçues, sans valeur par défaut. | Retour par l'événement `resultat` du sync (`final`, `status`, `validationCode`, `publishedAt`). Pas de nouvelle route. Statuts de résultat : **à définir avec M07**. Statuts proposés non validés : `recu`, `en_controle`, `valide`, `rejete`, `publie`. | Confirmé par le central ; statuts à confirmer |

### 5.2 Emploi du temps, semaines et campagne

| Entité cible | Champs web proposés | Identifiant | Relations | Synchronisation et annulation | C# exact | Statut |
|---|---|---|---|---|---|---|
| `SemainePedagogique` | `semestreId`, `numero`, `dateDebut`, `dateFin`, `affichee`, `annule`, `annuleLe?` | `idCentral` (`Guid` stable) | `semestre`, `seances[]` | Entité existante à adapter. Supprimer la limite `1..60`. Ne plus supprimer l'ancien doublon naturel : si le même `(semestreId, numero)` arrive avec un autre identifiant, traiter comme un conflit explicite ou une version à confirmer. La semaine pédagogique ne doit pas être confondue avec une semaine ISO. | Semaine pédagogique par semestre, à partir de 1, sans plafond 53/60. Ce n'est pas une semaine ISO. | Confirmé par le central |
| `Seance` (remplace `ScheduleSlot`) | `ecueId`, `groupeId`, `semainePedagogiqueId`, `jour`, `debut`, `fin`, `type`, `salle`, `teacherId?`, `semestreId`, `anneeScolaire`, `creneauId?`, `makeupInfo?`, `conductedAt?`, `statut`, `annule`, `annuleLe?` | `id` = identifiant central | `ecue`, `groupe`, `semaine`, `teacher?`, `semestre`, `presences[]` | `week` n'est plus un entier isolé avec `@default(12)` : il devient une relation vers la semaine pédagogique (ou un numéro accompagné de la semaine, selon contrat). `group` texte devient `groupeId`. `courseId` devient `ecueId`. Annulation par statut ou `annule`, sans suppression. Grille horaire : aucun modèle central aujourd'hui (M06-E6/E7 non commencés). Jours, créneaux et pauses officiels non définis. Transmission non décidée : nouvelle entité `HoraireGrille` par sync ou partie du document `configuration`. Le web ne code rien en dur. | Champs de séance à confirmer ; grille horaire et transmission ouvertes. | Existant à migrer |
| `Campagne` / `Filiere` | `ouvertureLe`, `clotureLe`, `statut`/`annule`, `annuleLe?`, relations vers les niveaux et formations concernés | `id` = identifiant central | `niveaux[]`, `formations[]` ou `filieres[]` | Remplacer `niveauxConcernes` texte et `Filiere.nom` si le central fournit des identifiants. L'annulation ne supprime ni la campagne ni ses filières : elle pose un statut et une trace. Une mise à jour de campagne ne doit pas recréer les filières par suppression physique. | Structure campagne/filière et statuts : **à confirmer** | Existant à corriger |

### 5.3 Configuration, règles et calendrier

| Objet | Contrat cible | Traitement web | Point à confirmer |
|---|---|---|---|
| `extra.regles` | Nom à abandonner. | Le central ne le transmet pas. `docs/INTEGRATION-CENTRALE.md` doit être corrigé. | Aucune. Le central garde `extra.reglesNotation`. |
| `extra.reglesNotation` | Clé centrale officielle. Forme exacte donnée par le central (voir §5.4). | Le web continue à lire `extra.reglesNotation`. Valider la structure. Si une clé manque ou est invalide, signaler « règles absentes ou incomplètes » et n'appliquer aucun calcul. | Aucune forme inventée. Utiliser les règles centrales, jamais `40/20/40`, `10` ou `1`. |
| `extra.calendrier` | Forme exacte donnée par le central (voir §5.4). | Le web lit les valeurs centrales. Aucun `2026/2027`, aucune semaine 12, aucun 14 ou 60 par défaut. Semaines pédagogiques par semestre, à partir de 1, sans plafond. Pas de semaine ISO. | Aucune forme inventée. |
| `extra.structure` | Faculté, département, parcours, niveau, formation. | Alimente les en-têtes et les filtres. Ne plus découper `program` et `level` en texte. | Champs exacts et relations. |

### 5.4 Formes exactes des règles et du calendrier

`extra.reglesNotation` (clé officielle ; `extra.regles` abandonné) :

```json
{
  "schema": { "poidsCc": 0, "poidsTp": 0, "poidsExamen": 0 },
  "seuilValidation": 0,
  "seuilCompensationSemestre": 0,
  "juryPeutRelever": true,
  "meilleureSessionRattrapage": true,
  "compensationModule": true,
  "compensationSemestre": true,
  "statutDefaillantActif": true,
  "affichePonderations": false
}
```

Les valeurs `0` et `true/false` ci-dessus sont des exemples de type, pas des valeurs par défaut. Le web ne les remplace jamais par ses propres valeurs.

`extra.calendrier` :

```json
{
  "semestreDebut": "AAAA-MM-JJ",
  "nombreSemaines": 0,
  "semaineCourante": 0,
  "dateReference": "AAAA-MM-JJ"
}
```

## 6. Comparaison fonctionnelle des deux clients centraux

### 6.1 Ce que fait chaque client

| Point | `getLocalCentralClient()` / `LocalCentralClient` | `getCentralClient()` / `HttpCentralClient` |
|---|---|---|
| Sélection | Retourne toujours une instance locale fixe (`src/features/doctorant/server/central-client.ts:574-581`). | Retourne un singleton stocké sur `globalThis`. Si `CENTRAL_CLIENT=http`, crée `HttpCentralClient`; sinon `LocalCentralClient` (`central-client.ts:565-572`). |
| Source des lectures | Tables Prisma synchronisées : `AffectationCentrale`, `SurveillanceCentrale`, `EvaluationCentrale`, `NoteEvaluation`, `PresenceSurveillance`, `IncidentSurveillance`, `Student`, `ConfigurationEtablissement`. | Appels HTTP directs : `/etudiants/{id}/options`, `/affectations`, `/surveillances`, `/evaluations-tp`, `/evaluations/{id}`, `/surveillances/{id}/presences`, `/incidents`, etc. |
| Écritures | Transaction Prisma locale, puis `enqueuerSortant` dans la même transaction. | `PUT /evaluations/{id}/notes`, `POST /evaluations/{id}/soumission`, `PUT /surveillances/{id}/presences`, `POST /surveillances/{id}/incidents`. Aucune écriture locale, aucune file sortante. |
| Panne du central | Les écrans de travail restent disponibles sur les données synchronisées. La file sortante garde les écritures à envoyer. Une panne se voit à l'envoi de la file, pas à la lecture. | Erreur immédiate : 502 `CENTRAL_INJOIGNABLE`, 503 `CENTRAL_INDISPONIBLE` ou 504 `CENTRAL_DELAI_DEPASSE`. Aucun repli local automatique. |
| Validation métier | Contrôles locaux limités : présence de l'évaluation, type, statut, notes entre 0 et 20. Les contrôles d'appartenance et de rôle sont dans les services et routes. Le central validera ensuite. | Les erreurs du central sont propagées telles quelles. La validation de propriété et de rôle doit avoir lieu côté web avant l'appel. |
| Audit et idempotence | Journal `AuditNote` et clé `SyncFileSortante` (par exemple `note:<evaluationId>:<uuid>`). Le rejeu local est possible. | Dépend du central. Le client actuel n'ajoute pas d'en-tête `Idempotency-Key` (`central-client.ts:450-560`) : ce point manque pour les écritures HTTP. |
| Utilisation actuelle | `moi.ts`, `surveillances.ts`, route de soumission, services de travail. C'est le chemin réel des écrans doctorant/enseignant. | Classe testée par `tests/central-http.test.ts`. `getCentralClient()` n'est pas utilisé dans les services de production. |
| Règle d'architecture | Autorisé dans les services de travail et les routes. | Interdit dans `src/app`, `src/features` et `src/lib` par `tests/consultation-sans-central.test.ts`, hors `central-client.ts` (et exception de la route de soumission). |

### 6.2 Conséquences d'une évolution

**Option 1 — Conserver le fonctionnement local-first pour les écrans de travail (recommandée).**

- Les écrans doctorant et enseignant lisent les données synchronisées et écrivent dans la file sortante.
- Le central reste la source de vérité : il envoie les référentiels, les affectations, les évaluations et les résultats validés.
- Le mode HTTP direct reste réservé aux usages déjà prévus : consultation étudiant et appels de validation ou de central explicites.
- Conséquence : il faut ajouter les nouvelles entités au flux entrant, pas remplacer le client dans tous les services.
- Conséquence : il faut clarifier la documentation, car `docs/INTEGRATION-CENTRALE.md` présente le doctorant comme déjà branché en HTTP, alors que `docs/APPELS-CENTRAL-RESTANTS.md` décrit le choix local-first.

**Option 2 — Basculer les écrans de travail sur `getCentralClient()` en mode HTTP.**

- Il faut modifier les tests d'architecture et la documentation.
- Il faut ajouter `Idempotency-Key` aux écritures HTTP et définir le comportement en cas de réponse perdue.
- Il faut accepter que les écrans ne fonctionnent plus si le central est indisponible.
- Il faut décider ce qui remplace la file sortante et le journal local.
- Il faut vérifier que le central couvre tous les besoins enseignant (évaluations de type `EVAL`, feuilles, groupes, étudiants) et pas seulement les TP doctorant.
- Risque : deux chemins d'écriture coexistent si certains services restent sur le client local. C'est dangereux.

**Option 3 — Architecture hybride par opération.**

- Exemple : lecture locale, écriture HTTP directe. Ou lecture HTTP, écriture locale.
- Cette option donne deux états de vérité et complique la reprise après panne. Elle n'est pas recommandée sans règle très explicite.
- Si elle est retenue, chaque opération doit avoir un seul chemin, une clé d'idempotence et un test de panne.

**Position proposée pour la suite :** conserver le local-first pour les écrans de travail, développer les entités manquantes et les adaptateurs de lecture, puis ajouter un chemin HTTP explicite seulement pour les opérations où le central doit répondre immédiatement. Ne pas remplacer `getLocalCentralClient()` de façon globale.

**Réponse du central :** le local-first est accepté pour les écrans de travail. Le client HTTP direct reste limité. Toute écriture directe doit porter un en-tête `Idempotency-Key` avant mise en service.

### 6.3 Cas particulier des notes enseignant

`notes-service.ts` n'utilise pas `CentralClient` : il lit et écrit directement Prisma, avec `DEMO_*`. Le remplacement du client ne suffit donc pas. Il faut :

- supprimer `DEMO_EVALUATIONS` et `DEMO_STUDENTS` des chemins de production ;
- charger les évaluations et les étudiants depuis les tables synchronisées ; aucun endpoint central ne fournit ces données (réponse Q12) ;
- déduire la liste des étudiants de l'ECUE, du groupe et de l'inscription annuelle ;
- créer une relation `EvaluationEtudiant` ou un équivalent ;
- transmettre les notes par la file sortante (le contrat `note` accepte `TP` seulement aujourd'hui ; l'extension à `EVAL` reste à valider, sans nouvelle route) ;
- recevoir le statut de validation par l'événement `resultat` du sync, sans publier localement.
- identifiant d'évaluation : non défini. Option recommandée par le central : le central crée les feuilles et transmet leur identifiant stable. Autre option : le web crée la feuille et le central renvoie un identifiant au premier envoi.

## 7. Adaptations proposées, phase par phase

### Phase 2 — Évolution des modèles (après validation du §3 à §5)

**État au 30/12/2026 : réalisée dans `prisma/schema.prisma` et la migration `20261230000000_phase2_referentiel_pedagogique`.** Choix de compatibilité : les champs hérités (`Student.program/level/group/enrollmentStatus/startYear`, `Course`, textes de `TeachingAssignment`, JSON `EvaluationCentrale.etudiants`, `Grade.coefficient/credits`) restent en place et sont marqués hérités. Ils seront retirés après migration des services et des écrans (Phases 3 et 4). Aucun écran ni service n'est modifié en Phase 2.

1. Ajouter `Formation`, `Niveau`, `Semestre`, `UE`, `ECUE`, `Groupe`, `InscriptionAnnuelle` (et `InscriptionSemestrielle` seulement si le central la fournit). Fait, avec aussi `VersionProgramme`, `AnneeScolaire`, `VersionProgrammeAnnee`, `NiveauSemestre` et `EvaluationEtudiant`.
2. Remplacer progressivement `Course` par `UE`/`ECUE`. Garder une vue ou un adaptateur de compatibilité pour les écrans pendant la migration. Ne pas supprimer `Course` avant la fin de la reprise des données.
3. Créer les relations de `Groupe` et d'inscription. Remplacer les textes `group`, `groupCode`, `ue`, `semester`, `year` des tables de référence par les identifiants et relations centrales.
4. Remplacer les crédits `Int` par un type décimal sur l'entité référentielle. Rendre le coefficient disponible dans le référentiel, nullable si le central ne le fournit pas. Supprimer `1` par défaut.
5. Séparer `Student` (identité) de `InscriptionAnnuelle`. Migrer les champs `program`, `level`, `group`, `startYear`, `enrollmentStatus` vers l'inscription. Aucune nouvelle inscription n'écrase une ancienne.
6. Créer `EvaluationEtudiant` pour remplacer le JSON `etudiants`. Ajouter `statutLocal` et `statutCentral` distincts sur l'évaluation.
7. Ajouter les champs d'annulation et de trace validés par le central. Supprimer les suppressions physiques de `campagne` et de `semaine` dans le code de synchronisation.
8. Migrer les données existantes avec un script de reprise et un rapport de contrôle (étudiants, cours, résultats, semaines, affectations). Aucune perte silencieuse. Non fait : l'écriture du script de reprise est reportée après branchement de la synchronisation (Phase 3).

### Phase 3 — Synchronisation et services

**État au 30/12/2026 : réalisée pour le périmètre web.** Fait dans le code : retrait des suppressions physiques (`campagne`, `semaine`, filières), conflit de semaine explicite sans suppression, annulations par statut (`campagne`, `semaine`, `inscription`, `affectation`, `cours` legacy avec champ `annule`), retrait des valeurs inventées (`email @example.com`, `week 12`, heures et type par défaut, `RESPONSABLE`, `[]`, `statut ACTIVE`, `coefficient 1`, `credits 0`), suppression des plafonds de semaines `1..60` et `53`, `resultat` lit `final`/`status`/`validationCode` et n'accepte `publishedAt` que sous statut validé/publié, `Idempotency-Key` sur les écritures HTTP, `publication-notes.ts` supprimé, doc `extra.reglesNotation` alignée. Décisions du 30/12/2026 appliquées : `note` accepte CM, TD, TP et EXAMEN ; l'identifiant et la liste des étudiants d'évaluation viennent du central (`EvaluationEtudiant`, champs `idCentral`, `matricule`, `nom`, `prenom`, `groupe`) ; `DEMO_EVALUATIONS` et `DEMO_STUDENTS` supprimés des chemins de production ; la saisie est verrouillée dès `en_controle` (ou validé/publié), sauf rejet ; `extra.reglesNotation` est validé strictement sans valeur par défaut ; les écrans lisent uniquement la base web et écrivent dans la file sortante (adaptateur local et marque locale en base, sans appel direct au central) ; `docs/openapi-central.yaml` propose les champs formation, niveau, semestre, UE, ECUE, groupe, inscription annuelle, évaluation, grille et emploi du temps, marqués « à confirmer par le central ». Reste hors de cette phase : accepter ces nouvelles entités dans la route de synchronisation après confirmation des noms de champs, transmettre la grille horaire, et traiter `eval_tp_1` / valeurs PhD en Phase 4.

1. Ajouter les entités manquantes à `POST /api/v1/central/sync`, à `CHAMPS_REQUIS`, à `CHAMPS_ANNULABLES` et à `docs/openapi-central.yaml` : `formation`, `niveau`, `semestre`, `ue`, `ecue`, `groupe`, `inscriptionAnnuelle` (et `inscriptionSemestrielle` si confirmé).
2. Supprimer les valeurs inventées : `email ${id}@example.com`, `program ""`, `level ""`, `group ""`, `week 12`, `08:00`, `coefficient 1`, `credits 0`, `statut ACTIVE`, `RESPONSABLE`, `[]`.
3. Supprimer les limites de semaines `1..60` et `53`. Supprimer les suppressions physiques. Traiter un doublon ou un conflit de semaine comme un cas explicite.
4. Ajouter la gestion des annulations par statut pour `campagne`, `semaine`, `cours`/`ue`/`ecue`, `inscriptionAnnuelle`, `affectationEnseignant`, `affectationEtudiant`. Vérifier les dépendances avant l'annulation.
5. Gérer `extra.regles` et `extra.calendrier` avec validation stricte. Si une règle manque, renvoyer une erreur métier claire et bloquer le calcul ou la publication. Ne pas retomber sur `40/20/40`, `10` ou `1`.
6. En mode central HTTP, ne pas recalculer les notes : lire `final`, `status`, `validationCode` et `publishedAt`. En mode local, utiliser les règles centrales synchronisées, avec les mêmes contrôles d'absence de règle.
7. Brancher les notes enseignant sur les évaluations et étudiants réels. Supprimer `DEMO_*` et `eval_tp_1`. Utiliser la file sortante ou le client HTTP choisi, avec idempotence et audit.
8. Vérifier le circuit : brouillon local → soumission → envoi au central → statut central → publication. Aucun `publishedAt` n'est posé par le web. `publierNotesAuxEtudiants` n'est jamais appelé automatiquement ; il est supprimé ou refactoré pour exiger un statut central validé.
9. Trancher l'architecture des clients comme au §6. Ne pas modifier `getLocalCentralClient` / `getCentralClient` avant cette décision.

### Phase 4 — Interfaces (sans refonte graphique)

**État au 30/12/2026 : réalisée pour le périmètre web.** Page Notes étudiant construite sur `InscriptionAnnuelle` (`inscriptionsEtudiant`, `matieresInscritesPourEtudiant`) : années, semestres, formation, niveau et matières viennent de l'inscription centrale ; une matière sans note s'affiche ; crédits décimaux et coefficient absent (`null`) ne sont plus remplacés par `1` ni par `0` (calcul de module suspendu si aucun poids n'est fourni). `getCourses` lit les ECUE de l'inscription, sans exiger de note. En-têtes d'année et de semestre enseignant dynamiques (`libellePeriode`), feuille et import CSV déjà branchés sur `EvaluationEtudiant`. Espace doctorant : options d'accueil sans valeur par défaut (`null`), faculté et département dérivés du libellé central (plus de `FAST` ni de `Mathématiques` inventés), registre d'appel des surveillances lu depuis l'évaluation liée à l'UE (`getEtudiantsRegistreSurveillance`, plus de `eval_tp_1`). Emploi du temps : semaines lues par les semestres de l'inscription ou des affectations ; `SEMESTRE_COURANT` supprimé ; replis `2026/2027`, `2026-2027` et `S3` retirés des pages et du lien de notification. Vérification avant fusion : année et semestre courants lus sur l'inscription (`periodeCouranteEtudiant`) dans le layout et les pages étudiant (sanctions, absences, documents, cours, tableau de bord) ; code de feuille doctorant construit depuis l'année, le type et le semestre centraux (`codeFeuilleEvaluation`, plus de `2026S1`) ; rattachement enseignant lu sur `Teacher.faculte`/`departement` (plus de table de départements déduite du préfixe de cours). Tests : `tests/phase4-interfaces.test.ts` (12 tests). Mise à jour du 30/12/2026 : `CALENDRIER_DEFAUT` supprimé ; calendrier central strict (`parseCalendrier` retourne null si incomplet) et état « Calendrier non configuré » ; fuseau horaire lu sur la grille centrale (`HoraireGrille.fuseau`), plus aucune valeur `Africa/Niamey` dans `src` ; la faculté de l'enseignant n'est plus déduite des étudiants. Reste : transmission de la grille horaire par le central et seuils d'absences (§10).

1. Remplacer les années, semestres et semaines codées en dur par les données de l'inscription, du calendrier et des semaines centrales.
2. Page Notes étudiant : filtrer par inscription, formation, niveau, année, semestre et groupe. Ne plus utiliser `semestresDuNiveau`, `anneeScolaireEnCours`, ni `where: { year, semester }` seul.
3. Ne plus exiger une note pour afficher une matière : `getCourses` doit lire les matières inscrites, pas les résultats.
4. Espace enseignant : feuille et import CSV à partir des étudiants de l'évaluation réelle. En-têtes d'année et de semestre dynamiques.
5. Espace doctorant : options d'accueil, séances, surveillances et registre d'appel depuis le central, sans `eval_tp_1`, `FAST` ou `Mathématiques` inventés.
6. Conserver les composants et la mise en page. Les composants reçoivent seulement d'autres données et les bons identifiants.

### Phase 5 — Vérification

- Tests de contrat : refus des champs manquants, des types faux, des crédits non décimaux, des règles incomplètes.
- Tests de synchronisation : ordre, doublons, versions obsolètes, dépendances en attente, annulations idempotentes.
- Tests métier : deux formations partageant année et semestre ; matière sans note ; coefficient absent ; crédits décimaux ; changement d'année ; plusieurs inscriptions.
- Tests de publication : une soumission ne publie pas ; un statut central validé/publié publie ; une annulation masque sans supprimer.
- Tests d'interface : parcours étudiant, enseignant et doctorant avec les données centrales simulées.
- Tests de panne : central indisponible, configuration incomplète, réponse perdue, rejeu de la file sortante.

## 8. Questions au central : état après réponses

### 8.1 Répondues (messages du 30/12/2026)

- **Q1 Contrat des entités** : `AcademicProgram`, `ProgramVersion`, `ProgramLevel`, `AcademicYear`, `AcademicPeriod`, `TeachingUnit`, `CourseElement`, plus l'étudiant, le compte et l'enseignant. Ajouts validés à créer : `LevelSemester`, `ProgramVersionYear`, `TeachingUnit.PeriodId`, `StudentEnrollment`.
- **Q2 Décomposition de `cours`** : UE = `TeachingUnit`, ECUE = `CourseElement` rattachée par `UnitId`. La ligne `cours` web actuelle est une ECUE. L'UE parente est transmise par relation.
- **Q3 Identifiants** : `idCentral`, `Guid` stable et jamais réutilisé. Le web choisit sa clé primaire. Garder `idCentral` en colonne unique est recommandé. Étudiant et compte ont deux identifiants distincts.
- **Q4 Crédits et coefficients** : portés à la fois par l'UE et par l'ECUE, en `decimal?`. `null` est transmis tel quel, jamais `1`.
- **Q5 Inscription** : annuelle (`StudentEnrollment`), distincte de la fiche permanente (`StudentFileId`). Les deux semestres se trouvent par le niveau. Unicité proposée : (`StudentFileId`, `AcademicYearId`). Statuts tranchés (D-INT-38) : `Active`, `Suspendue`, `Annulee`, `Cloturee`.
- **Q6 Groupes** : groupes `TD` et `TP` = entités distinctes du référentiel central (identifiant stable, code, libellé, rattachement pédagogique). Une inscription annuelle est liée aux deux groupes séparément. Pas de groupe CM ni administratif décidé. Rattachement exact et partage non définis (R-15) ; proposition : un groupe appartient à un niveau (formation + niveau) et à une année, partageable entre les ECUE de ce niveau, pas entre formations ou niveaux différents.
- **Q7/Q8 Règles, calendrier, semaines** : la clé centrale est `extra.reglesNotation`, pas `extra.regles`. Formes exactes au §5.4. La semaine est pédagogique, par semestre, à partir de 1, sans plafond 53/60, et n'est pas ISO.
- **Q9 Annulations** : 13 entités annulables ; les autres passent par `mettre_a_jour`. Jamais de suppression physique. Liste définitive par entité à documenter avec chaque module.
- **Q10 Validation et publication** : pas de nouvelle route. Retour par l'événement `resultat` du sync (`final`, `status`, `validationCode`, `publishedAt`). M07 n'existe pas. Statuts proposés non validés : côté web `a_saisir`, `enregistre`, `soumis` ; côté central `recu`, `en_controle`, `valide`, `rejete`, `publie`. Statuts de résultat : à définir avec M07.
- **Q11 Clients** : local-first accepté pour les écrans de travail. HTTP direct limité. `Idempotency-Key` obligatoire avant toute écriture directe.
- **Q12 Notes enseignant** : aucun endpoint ne fournit les évaluations, groupes et étudiants d'une feuille. Les données de référence viennent des événements de sync. La liste des étudiants se déduit de l'ECUE, du groupe et de l'inscription annuelle. Le contrat `note` accepte `TP` seulement ; l'extension à `EVAL` reste à valider, sans nouvelle route. Validation renvoyée par l'événement `resultat` du sync. Identifiant d'évaluation non défini ; option recommandée : le central crée les feuilles et transmet leur identifiant stable.
- **Q13 Grille horaire** : aucun modèle central aujourd'hui (M06-E6/E7 non commencés). Jours, créneaux et pauses officiels non définis. Transmission non décidée : nouvelle entité `HoraireGrille` par sync ou partie du document `configuration`. Le web ne code rien en dur.

Précision de numérotation : Q-J désigne chez le central la relation version ↔ année (`ProgramVersionYear`). Le cas « UE sans ECUE » est renommé **R-19**.

### 8.2 Toujours ouvertes

1. **R-15** : rattachement exact et partage des groupes TD/TP (proposition du central à valider).
2. **R-16, R-17, R-18, R-20** : points ouverts côté central, à documenter quand le central les tranche.
3. **R-19** : cas d'une UE sans ECUE (transmission et notation).
4. **Identifiant d'évaluation** : central ou web (option recommandée : central).
5. **Extension du contrat `note` à `EVAL`** : conservée pour compatibilité ; les types confirmés sont `CM`, `TD`, `TP`, `EXAMEN`, sans type par défaut.
6. **Transmission de la grille horaire** : entité `grille` structurée (jours, créneaux, pauses, sans valeur par défaut).
7. **Statuts M07** : statuts exacts de note `recue`, `en_controle`, `validee`, `rejetee`, `publiee`, `annulee`.
8. **Annulations** : liste définitive des entités et champs de statut par entité ; les affectations et les campagnes restent à confirmer par le central.
9. **Formes exactes** : le fichier `docs/Reponses-questions-web-phase1.md` reste chez le central ; les extraits utiles sont repris au §5.4.

## 9. Points d'annulation et de statut (réponse Q9)

- 13 entités sont annulables. Les autres se mettent à jour via `mettre_a_jour`.
- Aucune suppression physique, pour aucune entité.
- Une annulation répétée reste sans effet supplémentaire (idempotente) et conserve la ligne.
- La liste définitive, les champs de statut et les dépendances bloquantes sont à documenter avec chaque module avant la Phase 3.

## 10. Points encore hors périmètre

- Phase 1 (matrice) et Phase 2 (schéma, migration) : faites et poussées.
- Phase 3 : partielle (voir l'état ci-dessus et les points ouverts du §8.2).
- Phase 4 (interfaces) : faite pour le périmètre web (voir l'état ci-dessus).
- Phase 5 (vérification) : faite pour le périmètre web.
  - `tests/phase4-interfaces.test.ts` (9 tests) : inscription, matière sans note, coefficient absent, crédits décimaux, `getCourses`, en-têtes dynamiques, options d'accueil, registre d'appel.
  - `tests/phase5-contrat.test.ts` (44 tests) : champs manquants, types faux, crédits non décimaux refusés, crédits décimaux et coefficient `null` acceptés, règles de notation incomplètes ou invalides refusées sans valeur par défaut, ancienne clé `extra.regles` refusée.
  - `tests/phase5-synchronisation.test.ts` (11 tests) : annulations idempotentes sans suppression, publication seulement sur statut central validé/publié (`publishedAt` absent sinon), soumission locale sans publication, dépendance manquante mise en attente puis rejouée, file sortante (réponse perdue, rejeu sans doublon, ordre).
  - `tests/phase5-panne.test.ts` (5 tests) : configuration incomplète, central non configuré (503), central injoignable (502), clé d'idempotence et propagation d'erreur sur écriture directe.
- Les tests sur base réelle (`tests/sync-db.test.ts`, etc.) restent exécutés par la CI avec PostgreSQL.
- Aucun client n'est remplacé (`getLocalCentralClient` reste la voie des écrans).
- `docs/openapi-central.yaml` existe : il contient les entités acceptées, sous `x-champsConfirmesEquipeCentrale` les champs confirmés par l'équipe centrale, et sous `x-aConfirmerParLeCentral` uniquement les affectations, les campagnes et l'emploi du temps.

## 11. Complément du 30/12/2026 (relecture de l'équipe centrale)

1. `Niveau` porte `versionProgrammeId` ; `Semestre` porte `anneeId` ; `Groupe` porte `versionProgrammeId`, un `anneeId` obligatoire et l'unicité `(anneeId, versionProgrammeId, niveauId, type, code)`.
2. `Resultat` et `Evaluation` portent `targetType` (`UE` ou `ECUE`) et `targetId`.
3. `Evaluation` porte `version`, `session`, `sequence` ; aucun type `TP` par défaut ; aucune suppression en cascade.
4. La note sortante porte tous les types, l'`evaluationId` central, la cible, la version, la session et la séquence. Statuts exacts : `recue`, `en_controle`, `validee`, `rejetee`, `publiee`, `annulee`.
5. La grille porte `idCentral`, `version`, `fuseau`, `jours`, des créneaux et des pauses structurés, sans valeur par défaut.
6. L'identité (`etudiant` / `compte`) ne porte que les champs d'identité ; les champs académiques passent par `inscriptionAnnuelle`.
7. `docs/openapi-central.yaml` et ce contrat sont à jour. Les affectations et les campagnes restent « à confirmer par le central ».

Migrations : additives, sans suppression de ligne ni de colonne ; les anciens statuts de note sont convertis vers les statuts exacts.

## 12. Vérification avant fusion du 30/12/2026

- Décisions de la seconde relecture (§11) : `targetType`/`targetId` validés sur `evaluation` et `resultat` ; `version`, `session`, `sequence` sur `evaluation` et `note` ; note sortante avec tous les types, l'`evaluationId` central, la cible, la version, la session et la séquence ; statuts exacts `recue`, `en_controle`, `validee`, `rejetee`, `publiee`, `annulee` (migration `20261230000050_phase3_complement_statuts_note`) ; `HoraireGrille` sans valeur par défaut ; identité séparée de l'inscription annuelle. Vérifié dans le code.
- Recette des trois espaces : le test `captures-espaces.spec.ts` s'exécutait uniquement sur les projets Chromium alors que le workflow de recette lançait WebKit (tests ignorés). Les projets WebKit 375/430 sont autorisés ; la recette exécute de nouveau les trois espaces.
- Charge : le workflow publie les chiffres réels (requêtes, p95, p99, taux d'erreur) dans le résumé du run et en artefact `mesures-charge` ; les paliers normal et pic échouent si les seuils ne sont pas tenus, la rupture reste signalée ; la semaine ISO du test n'est plus codée en dur.
- Traités le 30/12/2026 (étape 1 du plan) :
  - `CALENDRIER_DEFAUT` supprimé de `src/lib/calendrier.ts` ; `parseCalendrier` valide strictement `semestreDebut`, `nombreSemaines`, `semaineCourante`, `dateReference` (sans plafond arbitraire) et retourne `null` si un champ manque ou est incohérent. Le calendrier actif peut être `null` ; les écrans affichent « Calendrier non configuré » (`MESSAGE_CALENDRIER_NON_CONFIGURE`) ou n'affichent rien plutôt que d'inventer une date.
  - Fuseau horaire : plus aucune constante `Africa/Niamey` dans `src`. `getFuseauActif()` (`src/lib/fuseau.ts`) est alimenté par `HoraireGrille.fuseau` (grille reçue du central, `src/lib/fuseau-serveur.ts`) ; sans fuseau, `dateHeureDansFuseau` retourne `null` et aucun prochain cours n'est calculé. Les écrans de l'emploi du temps posent le fuseau depuis la grille chargée.
  - Enseignant : `getTeacherAffiliation` ne déduit plus la faculté depuis les étudiants, les affectations ou les codes de cours ; seuls `Teacher.faculte`/`departement` (synchronisation `enseignant`) et `extra.structure` font foi ; champ absent = vide.
  - Grille horaire : l'état vide est explicite (404 de `/api/v1/horaires/grille`) ; aucun créneau, pause ni jour n'est codé en dur.
- Décisions du 31/12/2026 (sans attente backend) :
  - Grille : l'entité `grille` de notre contrat est acceptée de la route de synchronisation jusqu'aux écrans. Jours 1 à 6 (lundi à samedi), portée par identifiants (`etablissement`, `faculte`, `departement`, `periode`), fuseau, créneaux et pauses reçus. Une grille absente ou incomplète donne « Grille horaire non configurée pour cette semaine. » (404, état vide explicite).
  - Absences : la matrice FAST/UAM est retirée de la production (`src/lib/absences-rules.ts`). Les seuils, tolérances, délais et sanctions viennent uniquement de `document.extra.politiqueAbsences` (configuration centrale), validé strictement ; sans configuration complète, la politique vaut `null`, l'écran affiche « Politique d'absences non configurée » et aucune sanction n'est calculée ou supprimée. Les valeurs de démonstration restent dans `prisma/configuration-demo.mjs` (seed), envoyées comme une configuration. Champs proposés dans `docs/openapi-central.yaml`. Aucune absence ni sanction existante n'est supprimée.
  - Enseignant : `enseignant` accepte `affiliations`, liste de `{facultyId, facultyLabel, departmentId, departmentLabel}` (colonne additive `Teacher.affiliations`, migration `20261231000000_phase_affiliations_enseignant`). `getTeacherAffiliation` lit ces libellés ; sans donnée, rien n'est affiché (ni ligne Faculté/Département, ni libellé de menu).
  - Tests base : un workflow GitHub Actions `sync-db-lot-central.yml` exécute `tests/sync-db.test.ts` et `tests/lot-central.test.ts` sur PostgreSQL (branche `fix/sync-conflict-preserves-db` et lancement manuel).
- Points encore ouverts (hors périmètre de cette étape) : rattachement des groupes (R-15), UE sans ECUE (R-19), statuts M07, liste définitive des entités annulables et champs d'affectation/campagne à confirmer par le central.
