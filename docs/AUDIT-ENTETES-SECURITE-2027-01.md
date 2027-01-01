# Audit des en-têtes de sécurité HTTP — janvier 2027

État : **constat livré**, lot H-L1 corrigé sur branche dédiée `fix/entetes-securite-globaux`
(aucune fusion dans `main` sans accord).
Références prises sur `main` = `e68687e`.

## 1. Méthode

- lecture de `next.config.ts` (seule configuration d'en-têtes au niveau
  framework ; aucun `middleware.ts` dans `src/`) ;
- `grep -rn "nosniff\|X-Content-Type-Options" src` → 7 occurrences ;
- recherche `X-Frame\|Referrer-Policy\|Strict-Transport\|Permissions-Policy\|Content-Security`
  dans `src`, `docs`, `README.md` → aucune occurrence ;
- `grep -rln "next.config" tests` → aucun test.

## 2. Constat

### H1 — Moyen — Aucun en-tête de sécurité global

`next.config.ts` ne définit ni `headers()` ni `middleware` : les pages et les
routes API (hors réponses de fichiers) partent sans :

- `X-Content-Type-Options: nosniff` — posé uniquement sur les téléchargements
  de fichiers (`src/app/api/v1/fichiers/[id]/contenu/route.ts:55`,
  `src/app/api/v1/copies-locales/[entite]/[idCentral]/fichier/route.ts:64`,
  `src/app/api/v1/documents-officiels/[docId]/versions/[n]/fichier/route.ts:40`,
  `src/app/api/doctorant/notes/.../errors.csv/route.ts:78`,
  `src/app/api/enseignant/notes/.../errors.csv/route.ts:83`,
  `src/features/documents/server/copie-locale.ts:273`,
  `src/lib/central/relais.ts:151`) ;
- `Referrer-Policy` — l'URL complète peut fuiter dans le `Referer` des liens
  sortants ;
- protection anti-cadrage (`X-Frame-Options` ou `frame-ancestors`) — une page
  de l'application peut être intégrée dans une iframe tierce (clickjacking) ;
- `Permissions-Policy` — aucune restriction explicite caméra, micro, géoloc.

Une CSP complète n'est pas proposée ici : la stratégie `script-src` de Next.js
(scripts inline d'hydratation) demande une mise au point dédiée et testée
(runbook séparé).

## 3. Lot de correction

| Lot | Constat | Branche | État |
|---|---|---|---|
| H-L1 | H1 — en-têtes de sécurité globaux dans `next.config.ts` | `fix/entetes-securite-globaux` (`69c9eb0`) | **Corrigé** — `headers()` sur `/:path*` : `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` ; `Strict-Transport-Security: max-age=31536000; includeSubDomains` ajouté uniquement en production ; pas de CSP dans ce lot ; `tests/entetes-securite-globaux.test.ts` (4 tests) ; tsc et `next build` verts |
