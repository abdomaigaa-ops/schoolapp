# Frontières de modules (étape 3.1)

Ce document fixe les frontières entre les couches de l'application. Il est
contrôlé par `tests/frontieres-modules.test.ts` : toute nouvelle violation fait
échouer la CI.

## Couches et responsabilités

| Couche | Emplacements | Rôle | Accès base (`@/lib/db`, Prisma) |
|---|---|---|---|
| Présentation | `src/app/**/page.tsx`, `layout.tsx`, `src/components/**`, `src/features/*/components/**`, `src/features/tiroir/**` | Afficher, collecter une saisie. Aucune requête, aucune règle métier. | **Interdit** |
| Entrées HTTP et actions | `src/app/api/**/route.ts`, `src/app/**/actions*.ts`, `src/app/**/actions.ts` | Authentifier la session, valider l'entrée, déléguer au service de domaine, mettre en forme la réponse. | **Interdit** (délègue à un service) |
| Services de domaine | `src/features/<domaine>/server/**` (`choix-filiere`, `doctorant`, `encadrement`, `support-cours`, `surveillances`) et `src/features/<domaine>/domain/**` | Portent les règles du domaine et l'accès aux données de leur périmètre. `domain/**` reste pur (sans base ni réseau). | Autorisé dans `server/**` uniquement |
| Services partagés | `src/lib/*.ts` (session, notifications, horaires, publication, etc.) | Fonctions transverses utilisées par plusieurs domaines. | Autorisé |
| Intégration centrale | `src/lib/central/**`, `src/lib/adapter.ts`, `src/lib/adapter-http.ts`, `src/features/doctorant/server/central-client.ts` | Seul point de contact avec le système central (HTTP, relais, configuration). | Autorisé (adaptateurs locaux) |
| Socle | `src/lib/db.ts` | Unique création du client Prisma. | — |

## Règles d'import

1. **Présentation** : n'importe jamais `@/lib/db`, `@prisma/client`, ni un
   service `-server` ou `features/*/server`. Elle reçoit ses données en props
   d'un composant serveur ou d'une action.
2. **Entrées HTTP et actions** : n'importent jamais `@/lib/db` ni
   `@prisma/client`. Elles appellent un service de domaine
   (`src/features/*/server/**`) ou un service partagé (`src/lib/*`).
3. **Services de domaine** : `domain/**` ne connaît ni Prisma, ni `next/*`,
   ni le réseau. `server/**` est le seul endroit du domaine qui lit la base.
4. **Un domaine n'importe pas le `server/**` d'un autre domaine** ; ce qui est
   commun remonte dans `src/lib/*` ou dans une fonction de domaine exportée.
5. **Intégration centrale** : seule la couche `central/**` et les adaptateurs
   appellent `fetch` sur le central ; les écrans n'en dépendent pas directement.
6. **Client** (`"use client"`) : aucun import de `@/lib/db`, `@prisma/client`,
   `fs`, ni d'un service `-server` (hors imports de types et actions `"use server"`).

## État constaté au 26/12/2026 (dette gelée)

Le test fige la liste des fichiers qui violent encore la règle 2 (accès direct
à la base depuis `src/app/**`). Aucun nouveau fichier ne peut s'ajouter ; chaque
fichier retiré de la liste est un progrès de l'étape 3.2.

Fichiers hors couche autorisée important encore `@/lib/db` :

| Fichier | Domaine | Point de sortie prévu (3.2) |
|---|---|---|
| `src/app/(app)/absences/page.tsx` | Étudiant · absences | service `absences` |
| `src/app/(app)/documents/page.tsx` | Étudiant · documents | service `documents` |
| `src/app/(app)/sanctions/page.tsx` | Étudiant · discipline | service `discipline` |
| `src/app/actions.ts` | Connexion / session | service `comptes` |
| `src/app/actions-lmd.ts` | Étudiant · LMD | service `etudiants` |
| `src/app/enseignant/emploi-du-temps/actions.ts` | Enseignant · planning | service `planning` |
| `src/app/enseignant/notes/notes-persistance.ts` | Enseignant · notes | service `notes` |
| `src/app/doctorant/emploi-du-temps/actions.ts` | Doctorant · planning | service `planning` |
| `src/app/api/v1/doctorant/emploi-du-temps/route.ts` | Planning | service `planning` |
| `src/app/api/v1/enseignant/emploi-du-temps/route.ts` | Planning | service `planning` |
| `src/app/api/v1/etudiant/emploi-du-temps/route.ts` | Planning | service `planning` |
| `src/app/api/v1/evaluations/[id]/soumission/route.ts` | Notes | service `notes` |
| `src/app/api/v1/fichiers/[id]/contenu/route.ts` | Fichiers | service `fichiers` |
| `src/app/api/documents/[id]/pdf/route.ts` | Documents | service `documents` |
| `src/app/api/convocations/[id]/pdf/route.ts` | Discipline | service `discipline` |
| `src/app/api/sanctions/[id]/pdf/route.ts` | Discipline | service `discipline` |
| `src/app/api/annonces/[id]/pdf/route.ts` | Annonces | service `annonces` |

Dette hors `src/app` : les services partagés `src/lib/*.ts` qui lisent la base
(`absences-lmd-traitement`, `announcements`, `horaires-grille-server`,
`notifications`, `publication-notes`, `student-schedule-server`,
`teacher-assignments`, `teacher-dashboard`, `teacher-schedule-server`,
`teacher-session`, `ensure-announcement-schema`) restent autorisés tant que
l'étape 3.2 ne les a pas rattachés à un domaine. Leur liste est suivie dans
`docs/SUIVI-HARMONISATION.md` (point P1.1).

## Ordre de réduction (étape 3.2)

1. Planning (emploi du temps étudiant, enseignant, doctorant) → service unique.
2. PDF et fichiers (documents, convocations, sanctions, annonces, contenus).
3. Pages étudiant (absences, documents, sanctions) et actions LMD.
4. Notes enseignant (persistance, soumission) et connexion (`actions.ts`).
5. Services partagés `src/lib/*` rattachés au domaine correspondant.
