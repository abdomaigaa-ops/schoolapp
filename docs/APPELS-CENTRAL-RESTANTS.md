# Appels au central restants (consultation locale d'abord)

Mise à jour : 27/12/2026 — branche `fix/sync-conflict-preserves-db`. Voir aussi `docs/SUIVI-HARMONISATION.md`, section G.

Règle : la consultation d'un document ou d'un fichier ne doit plus appeler le central. Le central n'intervient que pour recevoir des données (écriture) ou pour les services de travail encore non migrés.

## 1. Plus aucun appel central en consultation de fichiers

Les routes suivantes servent la copie locale (`CopieLocale`) et n'utilisent plus `relayerOuErreur` ni `lireFichierCentral` :

- `GET /api/documents/[id]/pdf`
- `GET /api/convocations/[id]/pdf`
- `GET /api/sanctions/[id]/pdf`
- `GET /api/annonces/[id]/pdf`
- `GET /api/etudiant/support-de-cours/fichiers/[fileId]/download`
- `GET /api/enseignant/support-de-cours/fichiers/[fileId]/download`
- `GET /api/doctorant/support-de-cours/fichiers/[fileId]/download`
- `GET /api/v1/fichiers/[id]/contenu`
- `GET /api/v1/documents-officiels/[docId]/versions/[n]/fichier`

Comportement : copie absente → 503 `COPIE_ABSENTE` ; copie ou document annulé → 410 ; autre utilisateur → 403/404. Le test `tests/consultation-sans-central.test.ts` échoue si une page ou une route de consultation importe le relais ou `getCentralClient`.

`src/lib/central/relais.ts` reste en place (connecteur et tests `tests/integration-centrale.test.ts`), mais n'est plus importé par `src/app`.

## 2. Entrées d'écriture (le central appelle le web)

- `POST /api/v1/central/sync` : événements de synchronisation (toutes entités).
- `POST /api/v1/central/documents` et `DELETE /api/v1/central/documents/[id]` : documents officiels (stockés dans `CopieLocale`, entité `DOCUMENT`).
- `POST /api/v1/central/copies` et `DELETE /api/v1/central/copies/[entite]/[idCentral]` : copies locales versionnées.

## 3. Écrans de travail : base locale + file sortante (étape 8)

Les écrans doctorant et enseignant lisent et écrivent en base locale via `getLocalCentralClient()`, sans réseau :

- `src/features/doctorant/server/moi.ts` : options d'accueil, affectations, surveillances, évaluations TP, notes, présences, incidents.
- `src/features/surveillances/server/surveillances.ts` : surveillances enseignant, présences, incidents.
- `POST /api/v1/evaluations/[id]/soumission` : soumission d'évaluation.

Chaque saisie écrit dans la file sortante `SyncFileSortante` dans la même transaction :

- `note` (op `mettre_a_jour`) : enregistrement des notes et soumission.
- `presence` (op `mettre_a_jour`) : présences d'une surveillance.
- `incident` (op `creer`) : signalement d'incident.

La synchro entrante (`POST /api/v1/central/sync`) accepte et applique `affectationCentrale`, `surveillance`, `presence`, `incident`, et `note` avec `type: "TP"` et `etudiants`. Annulations : affectation passée en `revoquee`, suppression pour surveillance, présence, incident et note TP.

Seules restent hors de ce périmètre les routes de transport de la file sortante (`GET` et `POST /api/v1/central/sortant`). Le test `tests/consultation-sans-central.test.ts` interdit `getCentralClient(` hors de `central-client.ts` dans `src/app`, `src/features` et `src/lib`, et interdit le relais hors de `relais.ts`.

## 4. Fichiers officiels : un seul système

`CopieLocale` est l'unique stockage des fichiers officiels : versions numérotées, SHA-256, contenu binaire, annulation sans suppression, contrôle d'accès par entité. `DocumentOfficiel` et `DocumentOfficielVersion` ont été migrés par `prisma/migrations/20261227210000_unifier_copies_locales` puis supprimés. `src/features/documents/server/document-officiel.ts` reste l'API métier des documents officiels, mais lit et écrit `CopieLocale`.
