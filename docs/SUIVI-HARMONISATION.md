# Suivi de l'harmonisation de U-Connect

Branche de travail : `harmonisation` (dépôt `abdomaigaa-ops/schoolapp`). Aucun push sur `main`.

Statuts : **Fait** (preuve : test, commit, capture) · **Partiel** · **Non fait** · **Non vérifié**.

## Étape 7 - Documents officiels : stockage local

- **7.1** Schéma Prisma + migration `20261227000400_document_officiel` : **Fait**
- **7.2** Réception via entité `documentOfficiel` (validation hash/taille/type) : **Fait**
- **7.3** Versioning non destructif (contrainte unique idCentral+version) : **Fait**
- **7.4** Annulation marque `etat = annule` sans suppression : **Fait**
- **R.35** Tests PostgreSQL réception : **Fait** (`tests/document-officiel.test.ts`)
- **R.37** Routes servent copie locale sans central : **Fait** (COPIE_ABSENTE en 503)

## Étape 8 - À suivre

Non fait.
