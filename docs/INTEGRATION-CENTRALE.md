# Intégration du système central — contrat et préparation de l'application web

- Objet : préparer tous les espaces (étudiant, enseignant, doctorant) à recevoir
  toutes leurs données du logiciel central (comptes, référentiels, plannings,
  notes, PDF, annonces, configuration…).
- État actuel : **phase de développement d'interfaces**. Les données affichées
  viennent de la base SQLite de démonstration. Aucune donnée réelle n'est encore
  échangée avec le central.
- Ce document est le contrat de référence : chaque manipulation du logiciel
  central doit trouver ici son point d'entrée (endpoint HTTP ou table/écriture).

## 1. Principes

1. **Le système central est la seule source de vérité.** L'application web
   n'invente ni identifiant, ni règle, ni décision, ni document officiel.
   Elle lit, affiche, transmet et met en forme.
2. **Aucune donnée en dur dans les écrans.** Noms, libellés, pieds de page,
   logo, structure, règles de calcul, calendrier et listes viennent du central
   (ou, en démonstration uniquement, de la base locale / configuration locale).
3. **Un seul commutateur** : `CENTRAL_CLIENT=http` active le mode central ;
   sans cette variable, l'application utilise la base de démonstration.
4. **Tout passe par le serveur web.** Le navigateur ne reçoit jamais la clé de
   service ni un jeton central de longue durée. Les cookies de session restent
   `HttpOnly`.
5. **Les calculs sensibles appartiennent au central** : note finale, décision,
   validation, compensation, statistiques, publication, état du jury, PDF
   officiels.
6. **Aucune confirmation sans preuve** : une action n'est montrée comme
   réussie que si le central a répondu en succès (code 2xx).

## 2. Modes et variables d'environnement

| Variable | Rôle | Défaut |
|---|---|---|
| `CENTRAL_CLIENT` | `local` (démo) ou `http` (central) | `local` |
| `CENTRAL_API_URL` | URL de base de l'API centrale, sans slash final (ex. `http://central.local:5080/api`) | vide → erreur 503 claire |
| `CENTRAL_API_KEY` | Clé de service envoyée en `Authorization: Bearer …` | vide |
| `CENTRAL_TIMEOUT_MS` | Délai maximal d'une requête (ms) | `8000` |
| `BRAND_CONFIG_JSON` | Marque locale de repli (mode démo) | — |
| `PROFIL_ETABLISSEMENT` | `ECOLE_INGENIEUR` ou `UNIVERSITE_LMD` (repli) | `ECOLE_INGENIEUR` |
| `DATABASE_URL` | Base SQLite de démonstration | `file:./dev.db` |

### Ce qui est déjà branché sur le commutateur

**Décision du 30/12/2026 : aucun écran ne lit ni n'écrit directement vers le central.** Les écrans lisent la base web locale (alimentée par la synchronisation entrante) et écrivent dans la file sortante. Les modules HTTP historiques (`adapter-http.ts`, `central/relais.ts`, `HttpCentralClient`) restent disponibles pour les tests uniquement ; ils ne sont plus sélectionnés par les écrans.

| Domaine | Module | Source côté écrans |
|---|---|---|
| Étudiant : profil, notes, statistiques, emploi du temps, absences, convocations, sanctions, cours, années | `src/lib/adapter.ts` | Base web locale uniquement (l'adaptateur HTTP n'est plus sélectionné) |
| Configuration, marque, pieds de page, règles, structure | `src/lib/brand.ts` | Configuration en base (reçue par `configuration`), puis `BRAND_CONFIG_JSON` / défauts locaux |
| Doctorant : affectations, surveillances, évaluations TP, notes TP, présences, incidents | `src/features/doctorant/server/central-client.ts` | `getLocalCentralClient()` : base web locale + file sortante |
| Client HTTP, erreurs, délais, clé de service | `src/lib/central/http.ts` | Tests uniquement |
| Pieds de page des trois espaces | `src/components/espace-pied.tsx` | `brand.espaces` issu de la configuration en base |
| PDF et fichiers officiels (relevé, attestation, convocation, sanction, annonce, pièce jointe) | Routes de consultation + copies locales | Copie locale, sans appel au central |

### Ce qui reste à brancher avant la bascule

- Authentification centrale (comptes, rôles, jetons) : voir §3 et §4.
- Espace enseignant : affectations, étudiants, feuilles de notes, emploi du
  temps, séances, appel, surveillances, supports, encadrement, messagerie,
  annonces, notifications.
- Espace doctorant : séances réelles, options d'accueil, thèse/encadrement,
  supports, messagerie, notifications.
- PDF et fichiers officiels : **relais branché** (§5.5). En mode `http`, le
  web contrôle la session puis relaie le contenu central sans le modifier ;
  en mode démo, il génère encore les PDF localement.
- Annonces, notifications, documents, absences, sanctions côté étudiant
  (encore lus directement dans Prisma sur certaines pages).

## 3. Conventions HTTP

- Base : `CENTRAL_API_URL`. Tous les chemins ci-dessous sont relatifs à cette base.
- Format : JSON UTF-8. Dates ISO 8601 (`2026-12-20T09:30:00.000Z`) ; heures
  locales `HH:MM` ; année scolaire `2026/2027` ; semestre `S1`…`S6`.
- En-têtes : `Accept: application/json`, `Content-Type: application/json` si
  corps, `Authorization: Bearer <clé de service ou jeton utilisateur>`.
- Succès : 200 (ou 201/204). Erreur : statut 4xx/5xx et l'un des deux formats :
  - `{ "erreur": { "code": "CODE_STABLE", "message": "Texte", "details": {} } }`
  - ProblemDetails : `{ "code": "CODE_STABLE", "title": "…", "detail": "…", "status": 422, "traceId": "…" }`
- Le client web normalise : délai dépassé → 504 `CENTRAL_DELAI_DEPASSE` ;
  central injoignable → 502 `CENTRAL_INJOIGNABLE` ; non configuré → 503
  `CENTRAL_INDISPONIBLE` ; 404 → ressource absente (`null` ou liste vide).
- Écritures : idempotence par identifiant fourni par le central ou en-tête
  `Idempotency-Key` ; le web ne réessaie pas une écriture sans réponse claire.

## 4. Comptes, rôles et authentification

Le central est l'autorité pour les comptes et les rôles.

1. **Création / mise à jour des comptes** (par le central, pas par le web) :
   étudiants, doctorants (comptes étudiants de niveau doctorat), enseignants.
   Champs attendus : identifiant central stable, matricule / numéro
   professionnel, nom, prénom, email, profil (`ECOLE_INGENIEUR` |
   `UNIVERSITE_LMD`), statut (`INSCRIT`, `ACTIF`, `SUSPENDU`, …), groupe(s),
   programme, niveau, année d'entrée, photo (URL), et pour les enseignants :
   rôle, grade, établissement, faculté, département, période.
   Les mots de passe de démonstration ne doivent pas être importés.
2. **Connexion** : le web transmet l'identifiant et le mot de passe au central
   (ou utilise le SSO décidé avec l'équipe centrale). Le central renvoie
   l'identité, les rôles et un jeton. Le web ouvre alors un cookie de session
   `HttpOnly` ; le jeton central éventuel reste côté serveur.
3. **Rôles** : `ETUDIANT`, `DOCTORANT`, `ENSEIGNANT`. Les droits fins
   (capacités) sont fournis par le central (affectations, `permissionCodes`,
   `evaluationScopes`) ; le web ne les déduit pas de textes locaux.
4. **Déconnexion / révocation** : le web révoque la session et prévient le
   central si un jeton central a été émis.
5. **Identifiants** : tous les endpoints utilisent l'identifiant central
   (`studentId`, `teacherId`, `ueId`…), pas le matricule texte.

## 5. Endpoints par domaine

### 5.1 Configuration (`GET /configuration`)

Document unique, même forme que `BRAND_CONFIG_JSON`. Exemple :

```json
{
  "profilEtablissement": "UNIVERSITE_LMD",
  "appName": "U-Connect",
  "schoolName": "Université Abdou Moumouni",
  "schoolFullName": "Université Abdou Moumouni",
  "tagline": "Accès unifié pour les étudiants, enseignants et la scolarité",
  "logo": { "kind": "url", "url": "https://…/logo.png", "alt": "UAM" },
  "legalLine": "CNDP n° A-GS-21/2023",
  "contactScolarite": { "email": "scolarite@…", "phone": "+227 …" },
  "espaces": {
    "etudiant": "U-Connect · Espace étudiant",
    "enseignant": "U-Connect · Espace professionnel enseignant",
    "doctorant": "U-Connect · Espace doctorant"
  },
  "extra": {
    "structure": {
      "faculteCode": "FAST", "faculteNom": "Faculté des Sciences et Techniques",
      "parcoursCode": "MPI", "parcoursLibelle": "Mathématiques, Physique, Informatique",
      "niveauCode": "L2", "niveauLibelle": "Licence 2"
    },
    "regles": {
      "seuilValidation": 10, "ponderation": { "cc": 0.4, "tp": 0.2, "examen": 0.4 },
      "compensation": false, "rattrapage": true
    },
    "calendrier": {
      "anneeScolaire": "2026/2027", "semestreDebut": "2026-09-28",
      "semaineCourante": 12, "semaines": 14, "dateReference": "2026-12-17"
    },
    "libelles": { "matricule": "Matricule", "entite": "Matière", "groupeEntite": "Module" },
    "documents": {
      "releveNotes": { "modele": "central" },
      "attestation": { "modele": "central" }
    }
  }
}
```

Règles : les couleurs ne passent jamais par cette configuration. Un champ
absent prend la valeur de repli. Le logo accepte `kind: "url"` (HTTPS ou
chemin local, PNG/WebP/SVG) ou `kind: "svg"` (SVG assaini avant rendu).

### 5.2 Espace étudiant (adaptateur HTTP, même forme que `UniversityAdapter`)

| Méthode | Endpoint | Réponse |
|---|---|---|
| `listStudents` | `GET /etudiants` | `StudentView[]` |
| `getStudent` | `GET /etudiants/{id}` | `StudentView` (404 → null) |
| `getGrades` | `GET /etudiants/{id}/notes?annee=&semestre=` | `GradeView[]` (notes publiées selon le jury/central) |
| `getCourseStats` | `GET /etudiants/{id}/statistiques?annee=&semestre=&matiere=` | `CourseStats` (404 → neutre) |
| `getSchedule` | `GET /etudiants/{id}/emploi-du-temps?annee=&semaine=` | `SlotView[]` |
| `getAbsences` | `GET /etudiants/{id}/absences?annee=` | `AbsenceView[]` |
| `getConvocations` | `GET /etudiants/{id}/convocations` | `ConvocationView[]` |
| `getSanctions` | `GET /etudiants/{id}/sanctions` | `SanctionView[]` |
| `getCourses` | `GET /etudiants/{id}/cours?annee=` | `CourseView[]` |
| `getYears` | `GET /etudiants/{id}/annees` | `string[]` |

DTO (champs exacts lus par les écrans, types dans `src/lib/adapter.ts`) :

- `StudentView` : `id, studentNumber, firstName, lastName, email, program, level, group, enrollmentStatus` (+ photo si fournie).
- `GradeView` : `id, courseCode, courseTitle, cc, tp, value, retake, jury, final, status (VALIDE|RATTRAPAGE|NON_VALIDE|ATTENTE), validationCode (VO|VR|VC|null), coefficient, credits, semester, year, published, statutDefaillance (NORMAL|DEFAILLANT), motifDefaillance, sourceDefaillance (EXAMEN_ABSENT|EXCLUSION_TD|SAISIE_SCOLARITE|null), exigeCc, exigeTp`.
   **`final`, `status`, `validationCode` sont calculés par le central** ; une
   ligne sans note publiée reste `published: false` et `final: null`.
- `CourseStats` : `courseCode, courseTitle, metrics.{final,cc,tp,value,retake}` avec `count, min, max, average, median, q1, q3, studentValue, rank`.
- `SlotView` : `id, courseCode, courseTitle, week, day (1=lundi), start, end, kind, room, teacher, cancelled, modified, oldRoom, oldDay, oldStart, oldEnd, oldKind`.
- `AbsenceView` : `id, courseCode, courseTitle, date, start, end, kind, status (NON_JUSTIFIEE|EN_ATTENTE|JUSTIFIEE), reason, cumul`.
- `ConvocationView` : `id, date, location, object, reference, status (Programmée|Effectuée|Reportée|Annulée), origin, convenedBy, notifiedAt, deadline, autoFromAbsences`.
- `SanctionView` : `id, date, motif, reference, decision, status (Active|Levée|Expirée), detailedMotif, startDate, endDate, appealDelay`.
- `CourseView` : `id, code, title, teacher, credits, semester, year, description, resources[{id,title,kind,url}]`.
- Les événements de discipline sont composés par le web à partir des
  convocations et sanctions (aucun endpoint supplémentaire).

### 5.3 Espace enseignant

Contrat détaillé existant : `docs/enseignant/ENS-03-CONTRAT-DONNEES-API.md`,
`ENS-05-A-RETOUR-PLATEFORME-DOTNET.md`, `ENS-06-CONCEPTION-WORKFLOW-NOTES.md`.
Synthèse des manipulations :

| Manipulation centrale | Endpoint attendu | Écrans |
|---|---|---|
| Profil enseignant (identité, grade, statut professionnel, responsabilités, affiliation) | `GET /enseignants/{id}` | `/enseignant/profil`, en-tête |
| Affectations (UE/ECUE, groupes `groupId`, modalité, responsabilité, période, droits) | `GET /enseignants/{id}/affectations` | `/enseignant`, `/enseignant/enseignements` |
| Étudiants d'un groupe / d'une affectation | `GET /enseignants/{id}/affectations/{affectationId}/etudiants` | listes d'étudiants |
| Feuilles de notes (évaluations dont l'enseignant est responsable, liste d'étudiants, statut) | `GET /enseignants/{id}/evaluations`, `GET /evaluations/{id}` | `/enseignant/notes` |
| Enregistrer un brouillon de notes | `PUT /evaluations/{id}/notes` (`{ notes: { [etudiantId]: nombre|null }, meta }`) | feuille de notes |
| Soumettre la feuille | `POST /evaluations/{id}/soumission` | feuille de notes |
| Emploi du temps, séances, grille horaire, jours | `GET /enseignants/{id}/emploi-du-temps`, `GET /horaires/grille`, `GET /horaires/evenements` | `/enseignant/emploi-du-temps` |
| Signalement de changement de séance | `POST /seances/{seanceId}/signalements` | détail séance |
| Appel d'une séance (présences) | `GET/PUT /seances/{seanceId}/presences` | appel |
| Surveillances affectées | `GET /enseignants/{id}/surveillances` (déjà branché côté client) | `/enseignant/surveillances` |
| Présences / incidents de surveillance | `GET/PUT /surveillances/{id}/presences`, `GET/POST /surveillances/{id}/incidents` | appel, incident |
| Supports de cours (dossiers, fichiers) | `/enseignants/{id}/supports…`, `GET /fichiers/{id}/contenu` | `/enseignant/support-de-cours` |
| Encadrement (encadrés, jalons, réunions, documents, commentaires) | `/encadrements/{id}…` (mêmes routes que `/api/v1` locales) | encadrement, messagerie |
| Annonces et avis ciblant les enseignants | `GET /annonces?audience=ENSEIGNANT` | `/enseignant/annonces` |
| Notifications | `GET /enseignants/{id}/notifications`, `POST …/lue` | cloche, notifications |

### 5.4 Espace doctorant

Déjà défini dans `src/features/doctorant/server/central-client.ts` :

- `GET /etudiants/{id}/affectations?statut=`
- `GET /etudiants/{id}/surveillances?du=&au=`
- `GET /enseignants/{id}/surveillances`
- `GET /etudiants/{id}/evaluations-tp?ue=&type=&groupe=`
- `GET /evaluations/{id}`, `PUT /evaluations/{id}/notes`, `POST /evaluations/{id}/soumission`
- `GET/PUT /surveillances/{id}/presences`, `GET/POST /surveillances/{id}/incidents`

Branché :

- `GET /etudiants/{id}/options` : année et semestre d'accueil (l'écran Notes
  et le tableau de bord doctorant les affichent ; en démo, table locale
  `OPTIONS_DEMO_LOCAL` dans `central-client.ts`).

À ajouter pour supprimer les données de démonstration :

- `GET /etudiants/{id}/seances` : séances réelles du doctorant (date, jour,
  début, fin, salle, UE, groupe, rôle) — remplace les séances actuellement
  reconstituées à partir des affectations.
- `GET /etudiants/{id}/these` et `/these/jalons`, `/these/reunions` ;
  encadrement, documents, messagerie, annonces (`audience=DOCTORANT`),
  notifications, supports de cours.

### 5.5 PDF, fichiers et documents officiels

Tous les documents officiels doivent provenir du central. Le web sert de
relais authentifié : il vérifie la session et le rôle, puis diffuse le contenu
reçu sans le modifier.

| Document | Endpoint central attendu | Remplace côté web |
|---|---|---|
| Relevé de notes, attestation, convention de stage, autres demandes | `GET /etudiants/{id}/documents/{documentId}/pdf` | génération locale `pdf-lib` (`src/lib/documents.ts`, `api/documents/[id]/pdf`) |
| Convocation | `GET /etudiants/{id}/convocations/{convocationId}/pdf` | `api/convocations/[id]/pdf` |
| Annonce officielle | `GET /annonces/{id}/pdf` (audience contrôlée avec l'identité transmise) | `api/annonces/[id]/pdf` |
| Sanction | `GET /etudiants/{id}/sanctions/{sanctionId}/pdf` | `api/sanctions/[id]/pdf` |
| Fichier de support de cours / pièce jointe | `GET /fichiers/{id}/contenu` (propriété contrôlée avec l'identité transmise) | stockage local `SupportItem.content` |
| Demande de document | `POST /etudiants/{id}/documents` ; suivi `GET /etudiants/{id}/documents` | `documents.ts`, `DocumentRequest` |

Réponse : `Content-Type: application/pdf` (ou type MIME d'origine) et
`Content-Disposition` fourni par le central, ou JSON `{ url, expireLe }` si le
stockage est externe. En mode démo, les PDF restent générés localement à
partir des données de démonstration.

Contrôle de propriété côté web (même en mode `http`) :

- le chemin est porté par l'identité de session (`/etudiants/{id}/…`) pour les
  documents, convocations et sanctions ; le web ne demande jamais l'objet d'un
  autre étudiant ;
- chaque appel au central transmet l'identité vérifiée par la session dans les
  en-têtes `X-Acteur-Type` (`ETUDIANT` | `ENSEIGNANT` | `DOCTORANT`) et
  `X-Acteur-Id` (identifiant de session, jamais une valeur d'URL) ; le central
  refuse un fichier ou une annonce hors du périmètre de cet acteur ;
- la réponse diffusée porte `Content-Length` et l'empreinte
  `X-Content-SHA256` (SHA-256 hexadécimal du contenu exact relayé, sans
  modification).

### 5.6 La vitrine des manipulations centrales

| Manipulation dans le logiciel central | Ce qui doit arriver au web | Écrans concernés |
|---|---|---|
| Configuration de l'établissement (nom application, université, logo, pieds de page, contacts, mention légale) | `GET /configuration` (`appName`, `schoolName`, `logo`, `espaces`, `legalLine`, `contactScolarite`) | tous les écrans, `<title>`, manifest, connexion, PDF |
| Profil d'établissement, structure (faculté, département, parcours, niveau) | `GET /configuration` → `extra.structure` ; champs `program`, `level`, `group` du dossier | en-têtes, tiroir, profil, historique |
| Règles de calcul (pondérations, seuil, compensation, rattrapage, défaillance) | `GET /configuration` → `extra.reglesNotation` ; les décisions restent au central | notes, modules, délibération |
| Calendrier (année scolaire, début de semestre, semaine courante, date de référence, nombre de semaines) | `GET /configuration` → `extra.calendrier` | emploi du temps, tableau de bord, absences |
| Référentiel filières / modules (UE) / matières (ECUE), crédits, coefficients, codes | `GET /etudiants/{id}/cours`, `GET /etudiants/{id}/notes` ; référentiel d'affectations | notes, cours, historique, supports |
| Création / mise à jour des comptes étudiants, enseignants, doctorants | §4 + `GET /etudiants/{id}`, `GET /enseignants/{id}` | connexion, profils |
| Inscriptions, groupes, changement de niveau | `StudentView.group`, `program`, `level`, `enrollmentStatus` | tableaux, listes, absences |
| Affectations pédagogiques (enseignants : CM/TD/TP ; doctorants : TD/TP) | `GET /enseignants/{id}/affectations`, `GET /etudiants/{id}/affectations` | enseignements, séances, capacités doctorant |
| Attribution automatique des responsabilités et droits | `permissionCodes`, `evaluationScopes`, capacités | menus, actions autorisées |
| Programmation des examens et évaluations (CC, TP, examen, rattrapage, groupes, salles, dates) | `/evaluations…`, `GET /enseignants/{id}/evaluations` | feuilles de notes, emploi du temps, convocations |
| Saisie, contrôle et validation des notes | `GET /etudiants/{id}/notes` (notes publiées uniquement) | notes, historique, tableau de bord |
| Décisions du jury (activer/désactiver, délibération, publication) | `final`, `status`, `validationCode`, `published` dans `GradeView` | notes, modules, décisions |
| Emploi du temps, grille horaire, jours ouvrés, pauses, séances, changements de salle, annulations, reports | `GET /etudiants/{id}/emploi-du-temps`, `GET /enseignants/{id}/emploi-du-temps`, `GET /horaires/grille`, `GET /horaires/evenements` | emploi du temps des trois espaces |
| Absences, justificatifs, alertes de défaillance, convocations, sanctions | `GET /etudiants/{id}/absences`, `/convocations`, `/sanctions` | absences, historique, discipline |
| Demandes de documents et PDF officiels | §5.5 | documents, téléchargements |
| Annonces et avis (étudiant, enseignant, doctorant) | `GET /annonces?audience=…`, `GET /annonces/{id}` | annonces des trois espaces |
| Notifications | `GET /etudiants/{id}/notifications`, `GET /enseignants/{id}/notifications` | cloches et listes |
| Encadrement et thèse (encadrés, jalons, réunions, documents, versions) | `/encadrements…`, `/these…` | encadrement, ma thèse |
| Supports de cours | `/supports…`, `GET /fichiers/{id}/contenu` | support de cours |
| Messagerie (correspondants, fils, messages, brouillons, envois programmés) | `/messages…`, `/conversations/flux` (SSE) | messagerie enseignant/doctorant |
| Présences et incidents de surveillance | `/surveillances/{id}/presences`, `/incidents` | surveillances, appel |
| Semaines pédagogiques (semestre, numéro 1..N, début, fin, affichée ou non) | `POST /api/v1/central/sync` entité `semaine` | emploi du temps (sélecteur fermé « Semaine N », liste reçue) |
| Période de surveillance (du, au, active) | `POST /api/v1/central/sync` entité `periodeSurveillance` | surveillances (menu et page) |
| Campagne « Choix de filière » (ouverture, clôture, niveaux concernés, filières) | `POST /api/v1/central/sync` entité `campagne` | choix de filière |
| Comptes enseignants (numéro, e-mail académique, e-mail personnel, provisoire) | `POST /api/v1/central/sync` entité `enseignant` | connexion, mot de passe |
| Demandes « Mot de passe oublié ? » | `GET /api/v1/central/reinitialisations`, `POST /api/v1/central/reinitialisations/{id}/decision` | mot de passe oublié (formulaire), file d'attente centrale |

### 5.7 Écritures du web vers le central

| Action du web | Endpoint central | Remarque |
|---|---|---|
| Enregistrer un brouillon de notes | `PUT /evaluations/{id}/notes` | rien n'est publié à ce stade |
| Soumettre une feuille | `POST /evaluations/{id}/soumission` | statut central fait foi (`recue`, `en_controle`, `validee`, `rejetee`, `publiee`, `annulee`) ; la note sortante porte `evaluationId`, `type`, `version`, `session`, `sequence`, `targetType` et `targetId` |
| Appel de séance / surveillance | `PUT /seances/{id}/presences`, `PUT /surveillances/{id}/presences` | idempotent |
| Signalement d'incident / changement de séance | `POST /surveillances/{id}/incidents`, `POST /seances/{id}/signalements` | pièce jointe par `/fichiers` |
| Demande de document, justificatif d'absence | `POST /etudiants/{id}/documents`, `POST /etudiants/{id}/absences/{id}/justificatifs` | validation par la scolarité centrale |
| Message, brouillon, envoi programmé | `/messages…` | envoi confirmé par le central |
| Lecture d'une notification / annonce | `POST …/lue` | compteur recalculé par le central |
| Demande « Mot de passe oublié ? » | aucune écriture centrale depuis le web : la demande reste dans la file locale `DemandeReinitialisationMotDePasse`, lue par le central via `GET /api/v1/central/reinitialisations` | le web n'envoie et ne réinitialise rien ; aucun mot de passe n'est affiché ni envoyé à une adresse saisie |

## 6. Restes de démonstration à retirer (liste de suivi)

1. `src/app/enseignant/notes/demo-data.ts` : supprimé (Phase 3). Les étudiants
   viennent de `EvaluationEtudiant` ou de la liste `etudiants` reçue du central ;
   aucune liste `DEMO_STUDENTS` / `DEMO_EVALUATIONS` n'est utilisée.
2. `src/features/doctorant/server/moi.ts` : séances
   reconstituées (`Lundi 08:00`, `Labo info 2`, `Salle B105`), évaluation fixe
   `eval_tp_1`, valeurs par défaut `FAST` / `Mathématiques`.
3. `src/lib/teacher-schedule.ts` : dates fixes `EDT_SEMESTER_START`,
   `EDT_TODAY`, `EDT_CURRENT_WEEK`, nombre de semaines → `extra.calendrier`.
4. `src/lib/modules.ts` : `extra.reglesNotation` est validé strictement, sans
   valeur par défaut ; si une clé manque ou est invalide, le message
   « Règles de notation absentes ou incomplètes. » s'affiche et aucun calcul
   n'est lancé. Les constantes `REGLES_*` restent pour les tests historiques.
5. `src/lib/matieres.ts` : `anneeScolaireEnCours()` calculée sur l'horloge
   locale → année du central.
6. `src/lib/structure.ts` : découpage de `program` et `level` en texte →
   structure fournie par le central.
7. `src/lib/publication-notes.ts` : supprimé (Phase 3). Aucune publication locale ;
   la publication vient du statut central validé/publié.
8. Valeurs de repli de `src/lib/brand.ts` (`Université Abdou Moumouni`,
   `CNDP…`) : conservées pour la démonstration uniquement.

## 7. Sécurité

- Clé de service : uniquement côté serveur (`CENTRAL_API_KEY`), jamais dans
  le navigateur ni dans le dépôt.
- Le web vérifie session et rôle avant tout appel au central pour le compte
  d'un utilisateur ; il transmet l'identité vérifiée et n'accepte pas un
  identifiant de rôle venu du navigateur.
- Les erreurs affichées reprennent le message fonctionnel du central sans
  révéler de données hors périmètre ; le code et le `traceId` sont journalisés.
- Taille des fichiers et types MIME contrôlés côté web et côté central.
- Journalisation de la latence et des échecs, sans donnée personnelle sensible.

## 8. Plan de bascule (proposé)

1. **Configuration** : `GET /configuration` → marque, pieds de page, règles,
   calendrier, structure. Critère : changer la config centrale change
   l'affichage sans redéploiement.
2. **Authentification** : connexion centrale + rôles + révocation.
3. **Étudiant** : activer `CENTRAL_CLIENT=http` sur une base centrale de test ;
   l'adaptateur HTTP couvre déjà les 13 opérations.
4. **Doctorant** : `CentralClient` HTTP déjà prêt ; ajouter séances/options.
5. **Enseignant** : un adaptateur HTTP par domaine (affectations, notes,
   planning, surveillances, supports, encadrement, messagerie).
6. **PDF et fichiers** : relais des documents officiels.
7. **Retrait des données de démonstration** (§6), puis recette par espace.

## 9. Synchronisation (API entrante et file sortante)

- API entrante authentifiée : `POST /api/v1/central/sync` (clé `CENTRAL_API_KEY` ou `CENTRAL_SYNC_KEY`, Bearer ou `X-Central-Key`).
- Corps JSON UTF-8 strict, 1 Mio maximum. Champs racine autorisés :
  `idEvenement`, `entite`, `idCentral`, `version`, `date`, `operation`,
  `donnees`, `auteur`, `annule`. Identifiants non vides (200 caractères
  maximum), version entière positive, date ISO (`YYYY-MM-DD` ou date/heure
  ISO avec fuseau), et `annule` doit correspondre à `operation=annuler`.
- Entités autorisées : `configuration`, `etudiant`, `compte`, `inscription`,
  `cours`, `affectation`, `emploiDuTemps`, `resultat`, `absence`,
  `convocation`, `sanction`, `annonce`, `note`, `appel`, `message`,
  `signalement`, `affectationCentrale`, `surveillance`, `presence`, `incident`,
  `semaine`, `periodeSurveillance`, `campagne`, `enseignant`. Les données sont validées selon l'entité (champs obligatoires,
  types, notes entre 0 et 20, statuts d'appel, ordre des heures, semaine 1..60
  avec dates cohérentes, période du ≤ au, campagne avec au moins une filière et
  ouverture < clôture, e-mails valides, mot de passe provisoire de 10 caractères
  minimum accompagné de son expiration). Maximum 512 propriétés à la racine de
  `donnees`.
- Annulations acceptées pour les entités actuellement annulables localement :
  `etudiant`, `compte`, `inscription`, `affectation`, `emploiDuTemps`,
  `resultat`, `absence`, `convocation`, `sanction`, `annonce`, `semaine`,
  `periodeSurveillance`, `campagne`. Une annulation d'une autre entité est
  refusée (400), plutôt qu'accusée comme appliquée sans effet métier.
- Réponses d'entrée : 400 pour JSON/données invalides, 401 pour clé invalide,
  413 au-delà de 1 Mio, 415 si le type de contenu n'est pas JSON.
- Persistance : table `SyncEvenementEntrant` (déduplication par `idEvenement`, journal avec `dateReception`, `auteur`, `statut`).
- Rejeu par entité/idCentral pour reconstruire l'état local sans doublon ni écrasement silencieux.
- Entités reçues : configuration, etudiant, compte, inscription, cours, affectation, emploiDuTemps, resultat, absence, convocation, sanction, annonce, note, appel, message, signalement, affectationCentrale, surveillance, presence, incident, semaine, periodeSurveillance, campagne, enseignant, grille, inscriptionAnnuelle.
- `etudiant` / `compte` ne porte que l'identité ; les champs académiques passent par `inscriptionAnnuelle` (formation, niveau, année, groupes, statut), puis sont projetés sur `Student` pour les écrans.
- `note` exige un type `CM`, `TD`, `TP` ou `EXAMEN` (sans défaut), accepte `version`, `session`, `sequence`, `targetType` (`UE`/`ECUE`) et `targetId` ; les statuts centraux exacts sont `recue`, `en_controle`, `validee`, `rejetee`, `publiee`, `annulee`.
- `grille` porte `idCentral`, `version`, `fuseau`, `jours`, des créneaux et des pauses structurés, sans valeur par défaut.
- Les affectations et les campagnes restent « à confirmer par le central » dans `docs/openapi-central.yaml`.
- Dépendance manquante : l'événement est persisté avec le statut `en_attente` puis rejoué automatiquement quand la dépendance arrive (ex. resultat avant etudiant).
- File sortante persistante : table `SyncFileSortante` (clé unique, statut `en_attente`/`envoye`/`acquitte`/`echec`, tentatives, erreur).
- Reprise après coupure : `reinitialiserEnvoyeNonAcquittes` repasse les envoyés non acquittés en attente.

### 9.1 Documents officiels reçus et servis localement

- Réception centrale : `POST /api/v1/central/documents`, authentifiée par
  `CENTRAL_API_KEY`/`CENTRAL_SYNC_KEY` (Bearer ou `X-Central-Key`), en
  `multipart/form-data`. Champs requis : `id`, `studentId`, `type`, `titre`,
  `version` (entier positif), `sha256` (64 caractères hexadécimaux minuscules)
  et `fichier`.
- Seuls les PDF sont acceptés (extension `.pdf`, MIME `application/pdf` et
  signature `%PDF-`, nom de fichier limité à 180 caractères), jusqu'à 10 Mio.
  Le web recalcule SHA-256 et refuse le fichier si l'empreinte déclarée ne
  correspond pas. Multipart limité à 10 Mio plus 64 Kio d'en-têtes.
- Une version déjà présente avec la même empreinte est un rejeu idempotent ;
  une empreinte différente, une métadonnée incompatible ou une version hors
  séquence produit 409. Chaque nouvelle version est insérée, sans écraser les
  précédentes (`DocumentOfficielVersion`).
- Annulation centrale : `DELETE /api/v1/central/documents/{id}`. Elle marque
  le document comme annulé sans supprimer ses versions ; le téléchargement
  retourne ensuite 410.
- Lecture web locale : `GET /api/v1/documents-officiels` et
  `GET /api/v1/documents-officiels/{id}/versions/{n}/fichier`. La session web
  doit correspondre à `studentId`; absence de session retourne 401, document
  d'un autre étudiant 404, copie locale absente 503. Ces routes n'appellent
  pas le système central et servent le SHA-256/Content-Length stockés.
- Contrat OpenAPI : `docs/openapi-central.yaml`.

### 9.1bis Copies locales versionnées (central/copies)

- Réception centrale : `POST /api/v1/central/copies`, authentifiée par
  `CENTRAL_API_KEY`/`CENTRAL_SYNC_KEY` (Bearer ou `X-Central-Key`), en
  `multipart/form-data`. Champs requis : `entite`, `idCentral`, `version`
  (entier positif), `sha256` (64 caractères hexadécimaux minuscules) et
  `fichier`.
- Entités autorisées : celles de `estEntiteCopieLocale` (copie locale
  versionnée). MIME autorisés : PDF, images PNG/JPEG/WebP, texte, CSV, ZIP,
  DOCX, PPTX, XLSX. Maximum 10 Mio par fichier.
- Le web recalcule SHA-256 et refuse le fichier si l'empreinte déclarée ne
  correspond pas. Multipart limité à 10 Mio plus 64 Kio d'en-têtes.
- Une version déjà présente avec la même empreinte est un rejeu idempotent ;
  une empreinte différente, une métadonnée incompatible ou une version hors
  séquence produit 409. Chaque nouvelle version est insérée, sans écraser les
  précédentes.
- Annulation centrale : `DELETE /api/v1/central/copies/{entite}/{idCentral}`.
  Elle marque la copie comme annulée sans supprimer ses versions.
- Lecture web locale : `GET /api/v1/fichiers/{id}/contenu` et routes de
  consultation. Ces routes n'appellent pas le système central.
- Contrat OpenAPI : `docs/openapi-central.yaml`.

### 9.2 Données reçues du central — point d'accès, écran, test (C10 / E)

Chaque donnée a un point d'accès authentifié (clé centrale), une validation
stricte (400 si invalide), une table locale, un CRUD par événements
(créer/mettre à jour/annuler), la déduplication par `idEvenement`, la gestion
du désordre (version obsolète conservée en journal, dépendance manquante mise
en attente et rejouée) et un test base → écran.

| Donnée | Point d'accès | Table locale | Écran | Test |
|---|---|---|---|---|
| Semaine pédagogique (semestre, numéro, début, fin, affichée) | `POST /api/v1/central/sync` — entité `semaine` | `SemainePedagogique` | Emploi du temps (3 espaces), sélecteur de semaines | `tests/lot-central.test.ts` (B4) + `tests/e2e/lot-central.spec.ts` |
| Choix de filière (campagne, ouverture, clôture, niveaux, filières) | `POST /api/v1/central/sync` — entité `campagne` | `Campagne`, `Filiere` | Choix de filière (menu masqué si non concerné) | `tests/lot-central.test.ts` (C7/E) + e2e |
| Période de surveillance (du, au, active) | `POST /api/v1/central/sync` — entité `periodeSurveillance` | `PeriodeSurveillance` | Surveillances (menu et page) | `tests/lot-central.test.ts` (C8) |
| Surveillances | `POST /api/v1/central/sync` — entité `surveillance` | `Surveillance` (données centrales) | Surveillances enseignant / doctorant | `tests/sync-db.test.ts`, `tests/lot-central.test.ts` |
| Affectations (enseignant, doctorant) | `POST /api/v1/central/sync` — entités `affectation`, `affectationCentrale` | `Affectation`, `AffectationCentrale` | Enseignements, notes/EDT/supports doctorant | `tests/sync-db.test.ts`, tests capacités |
| Enseignant (numéro, e-mails, provisoire) | `POST /api/v1/central/sync` — entité `enseignant` | `Teacher` | Connexion, mot de passe | `tests/lot-central.test.ts` (F5) |
| Demandes « Mot de passe oublié ? » | `GET /api/v1/central/reinitialisations`, `POST /api/v1/central/reinitialisations/{id}/decision` | `DemandeReinitialisationMotDePasse` | Mot de passe oublié, file d'attente centrale | `tests/lot-central.test.ts` (F3/F4/F8) |

Sans donnée reçue, l'écran reste masqué : semaine non reçue → aucune semaine
inventée ; période inactive ou absente → « Surveillances » masqué ; campagne
absente ou étudiant non concerné → « Choix de filière » masqué (redirect
`notFound()` côté serveur).

### 9.3 Mots de passe (F1 à F8)

- Comptes créés par le central : `POST /api/v1/central/sync` entités `compte`
  (étudiant) et `enseignant` avec `motDePasseProvisoire` + `motDePasseExpireLe`
  et `personalEmail`. Le mot de passe provisoire est haché dès réception,
  jamais stocké en clair, jamais journalisé (le journal et les conflits sont
  expurgés). `mustChangePassword` est activé et l'expiration est celle fixée par
  le central.
- Première connexion : session courte dédiée, seule la page
  `/mot-de-passe/changer` est accessible ; le reste de l'application et les
  API sont refusés. Nouveau mot de passe + confirmation, 10 caractères minimum,
  différent du provisoire ; l'ancien est invalidé et toutes les sessions sont
  fermées.
- Synchro ordinaire : sans `motDePasseProvisoire`, une mise à jour de compte
  n'écrase jamais le mot de passe choisi (même si `passwordHash` est présent).
  Avec `motDePasseProvisoire`, la réinitialisation centrale s'applique : ancien
  invalidé, sessions fermées, changement obligatoire.
- « Mot de passe oublié ? » (`/mot-de-passe-oublie`) : nom, prénom, identifiant
  ou matricule, e-mail académique, e-mail personnel. Réponse identique que le
  compte existe ou non ; 5 demandes par heure au maximum ; le web n'envoie et
  ne réinitialise rien. La demande est mise en file d'attente avec un
  signalement si l'e-mail personnel saisi diffère de celui enregistré à
  l'inscription (motif conservé, adresse enregistrée jamais affichée).
- Central : `GET /api/v1/central/reinitialisations?statut=en_attente` lit la
  file ; `POST /api/v1/central/reinitialisations/{id}/decision` accepte ou
  refuse. Si accepté, le central génère un provisoire, l'envoie UNIQUEMENT à
  l'e-mail personnel enregistré (jamais à l'adresse saisie ni à l'adresse
  académique), prévient l'adresse académique (information sans mot de passe) et
  le transmet par synchronisation (`motDePasseProvisoire` + expiration).
- Démonstration : `POST /api/v1/central/reinitialisations/{id}/simuler`
  (central simulé, refusé en mode `CENTRAL_CLIENT=http`, ne retourne jamais le
  mot de passe, e-mails conservés dans `EmailSimule` sans le secret).
- Hébergement web : les routes centrales sont authentifiées par
  `CENTRAL_API_KEY`/`CENTRAL_SYNC_KEY` (Bearer ou `X-Central-Key`).

## 10. Tableau des sources

| Donnée | Source de vérité | Le web peut saisir | Le central peut modifier la saisie web |
|---|---|---|---|
| Comptes (étudiants, enseignants, doctorants) | Central | Non | Oui (statut, groupe, niveau) |
| Inscriptions | Central | Non | Oui |
| Cours et référentiel | Central | Non | Oui |
| Affectations pédagogiques | Central | Non | Oui |
| Emplois du temps et séances | Central | Non | Oui |
| Résultats et notes publiés | Central | Non | Oui (publication) |
| Absences | Central | Non | Oui |
| Convocations | Central | Non | Oui |
| Sanctions | Central | Non | Oui |
| Annonces | Central | Non | Oui |
| Configuration, marque, calendrier, règles | Central | Non | Oui |
| Notes (saisie web) | Web (brouillon), central (publication) | Oui (brouillon) | Oui après soumission (correction) |
| Appels de présence | Web (saisie), central (validation) | Oui (saisie) | Oui après envoi (correction) |
| Messages et signalements | Web (envoi), central (validation) | Oui | Oui |
| Documents officiels et PDF | Central | Demande | Oui |
| Semaines pédagogiques | Central | Non | Oui |
| Période de surveillance | Central | Non | Oui |
| Choix de filière (campagne, filières) | Web (sélection étudiant) | Oui (choix) | Oui |
| Mots de passe (provisoire, expiration, e-mail personnel) | Central | Non | Oui (réinitialisation) |
| Demandes « Mot de passe oublié ? » | Web (saisie) | Oui (demande) | Oui (décision) |

Un envoi reçu avant sa dépendance (ex. résultat avant l'étudiant) est mis en attente puis rejoué automatiquement quand la dépendance arrive.
