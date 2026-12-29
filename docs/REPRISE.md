# Reprise — fix/sync-conflict-preserves-db

## État

- Branche de travail : `fix/sync-conflict-preserves-db`. Jamais de push sur `main`.
- Commit de référence : `7870046c7611cce2416379b23922ac2778ada14d`.
- Dernier commit local : `bd737d5a71f8e918ddbfb4a6474ea5b1edbf2a7a`
  (`fix(messages): real download progress, drive icon sizing and redirect fix`).

## Travail réalisé dans ce lot

- Pièces jointes des messages : téléchargement réel avec progression, icônes
  17×17 / 28×28, couleur `#1D4ED8`, modale « Tout télécharger », toast avec
  action OUVRIR, enregistrement Drive avec toast OUVRIR DANS LE DRIVE.
- Puces et numérotation dans le composeur de messages.
- Collage de texte et de liens avec choix forme/brut.
- Mots de passe : provisoire, changement obligatoire, demande oubliée, file centrale.
- Visibilité conditionnelle des menus : choix de filière, surveillances, semaines.
- Synchronisation entrante/sortante avec reprise après coupure.

## Workflows CI

- Typecheck (`tsc --noEmit`) : OK.
- Build (`npm run build`) : OK.
- Tests unitaires (`vitest run`) : OK.
- Migration PostgreSQL : OK.

## Passation

- `docs/PASSATION.md` : bilan et contrat pour l'équipe du logiciel central (C#).
- `docs/INTEGRATION-CENTRALE.md` : contrat détaillé.
- `docs/openapi-central.yaml` : schémas et chemins.

## Reste à faire

1. Recette fonctionnelle complète sur les trois espaces (voir `RECETTE-ETAPE10.md`).
2. Mesures de charge (normal 50, pic 200, rupture 500+) avec utilisateurs connectés.
3. Retrait des données de démonstration (§6 de `INTEGRATION-CENTRALE.md`).
4. Confirmation des règles R1–R8 par la scolarité (contreseing).
5. Bascule `CENTRAL_CLIENT=http` sur une base centrale de test.
