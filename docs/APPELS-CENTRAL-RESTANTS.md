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

## 3. Services de travail qui utilisent encore `getCentralClient`

- `src/features/doctorant/server/moi.ts` : options d'accueil, affectations, surveillances, évaluations TP, enregistrement des notes, soumission d'évaluation, présences, incidents.
- `src/features/surveillances/server/surveillances.ts` : surveillances enseignant, présences, incidents.
- `POST /api/v1/evaluations/[id]/soumission` : soumission d'évaluation.
- `GET /api/v1/central/sortant` et `POST /api/v1/central/sortant` : file sortante.

Ces appels concernent des écrans de travail et des écritures, pas le service des fichiers officiels. En mode `http`, les écrans doctorant/enseignant qui lisent affectations, surveillances ou évaluations passent encore par le central : à traiter avec l'interface et la recette (étape 7).

## 4. Fichiers officiels : un seul système

`CopieLocale` est l'unique stockage des fichiers officiels : versions numérotées, SHA-256, contenu binaire, annulation sans suppression, contrôle d'accès par entité. `DocumentOfficiel` et `DocumentOfficielVersion` ont été migrés par `prisma/migrations/20261227210000_unifier_copies_locales` puis supprimés. `src/features/documents/server/document-officiel.ts` reste l'API métier des documents officiels, mais lit et écrit `CopieLocale`.
