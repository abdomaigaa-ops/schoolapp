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
- ✅ Complété par le point 4 ci-dessous (sessions réelles + endpoints authentifiés + chiffres).

## Point 8 — Absence de secret, workflow temporaire ou fichier abîmé
- ✅ : aucune clé/mot de passe en dur détecté dans `src`, `tests`, `prisma`.
- Aucun fichier temporaire (.tmp/.bak) présent.
- Workflows : checks, recette, captures, charge verts.
- Workflow temporaire `captures-reference.yml` retiré (référence avant/après).

## Point 3 — Route « simuler » désactivée en production
- Garde ajoutée dans `simulerDecisionCentrale` (`src/features/mot-de-passe/server/service.ts`) : refus si `NODE_ENV=production` ou si `CENTRAL_CLIENT=http` (code `INDISPONIBLE`).
- Test `F8` ajouté dans `tests/lot-central.test.ts`.
- Correction syntaxique poussée (commit `d77e8f5fb02639be7496b0e2f72e3f07aca9e33d`) ; workflows verts (checks, recette, captures, charge).

## Point 4 — Charge avec utilisateurs connectés
- Script `tests/load/load-test.js` réécrit : sessions réelles (étudiant `ETU2400001`, enseignant `ENS240001`) et endpoints authentifiés (`/notes`, `/emploi-du-temps`, `/api/v1/etudiant/emploi-du-temps`, `/api/v1/moi`, `/enseignant/notes`, `/enseignant/emploi-du-temps`, `/api/v1/enseignant/emploi-du-temps`).
- Création de sessions via `scripts/create-load-sessions.mjs` dans `charge.yml`.
- Résultats (run charge `52651940143`) :
  - 50 VU : p95 27,63 ms, 0 % d'erreurs, 6 555 requêtes.
  - 200 VU : p95 52,94 ms, 0 % d'erreurs, 25 939 requêtes.
  - 500 VU : p95 3,07 s, 0 % d'erreurs applicatives, 40 720 requêtes ; seuil p95 < 2 s dépassé (rupture).

## Point 5 — Recette des parcours
- Workflow `recette-espaces.yml` vert sur le dernier commit (`52651940090`).
- Parcours testés : étudiant (8 écrans), enseignant (8 écrans), doctorant (8 écrans) + connexion clavier (mobile 375/430).
- Lien du run : https://github.com/abdomaigaa-ops/schoolapp/actions/runs/52651940090

## Point 6 — Absence de dépendance à `captures-reference.yml`
- Fichier `.github/workflows/captures-reference.yml` absent du dépôt ; aucune référence opérationnelle restante (seule mention historique dans `docs/SUIVI-HARMONISATION.md`).
