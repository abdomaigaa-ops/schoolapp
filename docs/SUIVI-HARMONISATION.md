# Suivi d'harmonisation

## Etape 7 - Documents officiels : stockage local

- **7.1** Schema Prisma + migration `20261227000400_document_officiel` : **Fait**
- **7.2** Reception via entite `documentOfficiel` (validation hash/taille/type) : **Fait**
- **7.3** Versioning non-destructif (contrainte unique idCentral+version) : **Fait**
- **7.4** Annulation marque `etat = annule` sans suppression : **Fait**
- **R.35** Tests PostgreSQL reception : **Fait**
- **R.37** Routes servent copie locale sans central : **Fait**

## Etape 8 - A suivre
