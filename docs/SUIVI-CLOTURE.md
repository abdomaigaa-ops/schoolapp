# Suivi de clôture — fix/sync-conflict-preserves-db

## Point 1 — Workflows de 8b6156b
- Commit : `8b6156bee10ede4f9c2e1650a88f047d7069e858`
- checks : ✅ success
- recette : ✅ success
- captures-espaces : ✅ success
- charge : ✅ success (sur 700deab09af4497abbb7a3dd8cf6580186474ecd)

## Notes — transmission sans publication immédiate (point 1)
- Supprimé l'appel à `publierNotesAuxEtudiants` dans `src/features/notes/server/notes-service.ts` (feuille enseignant) et dans `src/app/doctorant/actions.ts` (notes TP).
- L'enseignant transmet ; la feuille passe en "soumis" (en attente de validation). L'étudiant ne voit le résultat officiel qu'après validation/publication du central.
- Refus côté contrat conservé : `POST /evaluations/{id}/soumission` propage les 4xx (test `tests/central-http.test.ts`).
- Tests : `tests/sync-espaces-travail-db.test.ts` (7), `tests/central-http.test.ts` (5) verts. Typecheck OK.

## Cloche enseignant — notifications réelles (point 2)
- `getTeacherUnreadCount` lit désormais le compte réel des notifications non lues en base (`TeacherNotification`), plus le compteur dénormalisé.
- Sans notification, le compteur est nul et la page affiche l'état vide.
- Tests/typecheck : OK (local).

## Point 2 — « Enregistrer sur Drive / Cloud »
- Masqué partout : bouton, icône, toast « enregistré », option modale.
- Route `POST /api/v1/fichiers/[id]/cloud` : 501 `DRIVE_NON_CONFIGURE` (plus de `enregistre: true`).
- Test : `tests/cloud-route-disabled.test.ts` ✅.
- Note : le Drive réel est une évolution à décider (voir `docs/PASSATION.md`).
- Autres actions simulées encore présentes : route `simuler` du central (démo uniquement).
- Commit : `211024e83ff75119205ec735a716357cf5c17489`.
- Workflows sur ce commit : harmonisation CI ✅, captures ✅, recette ✅, charge ✅.

## Point 3 — Documents officiels sans appel central
- ✅ : `tests/consultation-sans-central.test.ts` (4 tests) vert.
- Aucun appel à `getCentralClient`/`relayerOuErreur`/`lireFichierCentral` dans `src` hors connecteurs autorisés.
- Route `simuler` : refus en production (`NODE_ENV=production`) + mode central HTTP; test `F8` vert.

## Point 4 — `central/copies` dans l'OpenAPI et le contrat
- ✅ : chemins ajoutés dans `docs/openapi-central.yaml`.
- ✅ : sous-section ajoutée dans `docs/INTEGRATION-CENTRALE.md`.

## Point 5 — Retrait de la bascule `CENTRAL_CLIENT=http` de `PASSATION.md`
- ✅ : mentions retirées de `docs/PASSATION.md`.
- Données de démo conservées pour les tests (seed, fixtures).
- Chargement en production déjà bloqué : `prisma/seed.mjs`, `seed-uam.mjs`, `seed-uam-comptes.mjs` refusent `NODE_ENV=production`.

## Point 6 — Recette e2e des trois espaces dans GitHub Actions
- ✅ : workflow `recette-espaces.yml` présent et vert (captures + connexion clavier).

## Point 7 — Charge avec utilisateurs connectés
- Partiel : workflow `charge.yml` vert, mais le script `tests/load/load-test.js` ne connecte pas d'utilisateur et ne mesure pas les endpoints authentifiés.
- À compléter : script k6 avec authentification et endpoints réalistes, puis mesures p95/erreurs/rupture avec vrais chiffres.

## Point 8 — Absence de secret, workflow temporaire ou fichier abîmé
- ✅ : aucune clé/mot de passe en dur détecté dans `src`, `tests`, `prisma`.
- Aucun fichier temporaire (.tmp/.bak) présent.
- Workflows : checks, recette, captures, charge verts.
- Workflow temporaire `captures-reference.yml` retiré (référence avant/après).
