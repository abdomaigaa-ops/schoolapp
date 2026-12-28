# Reprise — Harmonisation des en-têtes U-Connect

## État
- Branche `sauvegarde-entetes` : CI verte (typecheck, build, tests).
- Composant partagé `EnTetePilote` (`src/components/en-tete-pilote.tsx`) avec prop `backHref`.
- `retourHref` renommé en `backHref` partout.
- Flèche : icône 24 px, trait 2,25, visible à 12 px du bord gauche, titre à 30 px.
- En-tête : 60 px, box-sizing border-box, padding 8 px 16 px 4 px.
- Emploi du temps : un seul trait sous l'en-tête, sans espace en double.

## Écrans convertis à EnTetePilote
- `src/app/(app)/annonces/annonces-view.tsx`
- `src/app/(app)/documents/documents-view.tsx`
- `src/components/emploi-du-temps/emploi-du-temps-view.tsx`
- `src/features/surveillances/components/surveillances-ui.tsx` (SurveillanceHead)

## Tests
- `tests/retour-pilote.test.ts`, `tests/retour-annonces.test.ts`, `tests/retour-doctorant*.test.ts`, `tests/retour-notifications.test.ts` adaptés à `EnTetePilote` / `backHref`.
- Contrôle CI : `REAL_CONTENT`, `PLACEHOLDER`, `FULL_SURVEILLANCES` ajoutés à l'anti-placeholder.

## Prochaine étape
- Reporter ces changements sur `fix/sync-conflict-preserves-db` en un seul commit.
- Ne jamais pousser sur main ni miroir.
