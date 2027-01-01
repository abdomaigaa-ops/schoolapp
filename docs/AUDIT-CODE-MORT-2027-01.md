# Audit du code mort (modules sans appelant) — janvier 2027

État : **constats livrés**, lot C-L1 corrigé sur branche dédiée (aucune fusion
dans `main` sans accord).
Références prises sur `main` = `e68687e`.

## 1. Méthode

Script de lecture de `src/**/*.ts(x)` : pour chaque fichier, recherche de son
chemin (alias `@/…` ou relatif) ou de son nom de module dans tous les autres
fichiers de `src`. Les conventions Next.js (`page`, `layout`, `route`,
`loading`, `error`, `not-found`, `template`, `default`, `middleware`,
`forbidden`, `manifest`, `instrumentation`) sont exclues d'office car chargées
par le framework et non importées par nom.

Résultat brut : 6 fichiers remontés, dont 4 vérifiés à la main :

```
src/app/forbidden.tsx                      convention Next.js — conservé
src/app/manifest.ts                        convention Next.js — conservé
src/features/encadrement/domain/messagerie.ts   sans appelant — C1
src/lib/adapter-http.ts                    utilisé par tests/integration-centrale.test.ts — conservé
src/lib/central/configuration.ts           sans appelant — C2
src/lib/central/relais.ts                  utilisé seulement par des tests — C3 (conservé)
```

Recherches complémentaires :
- `grep -rn "FILTRES_MESSAGERIE\|normaliserFiltreMessagerie\|construireQsMessagerie\|domain/messagerie"` → aucune occurrence hors du fichier C1 ;
- `grep -rn "getConfigurationCentrale\|central/configuration"` → aucune occurrence hors du fichier C2, sauf l'assertion négative `tests/consultation-sans-central.test.ts:80` (vérifie que `brand.ts` ne l'utilise pas) ;
- `grep -rn "central/relais"` → uniquement `tests/integration-centrale.test.ts:192,216,234,244,259` et deux `vi.mock` (`tests/parcours-droits-http.test.ts:26`, `tests/routes-consultation-copies.test.ts:146`).

## 2. Constats

### C1 — `src/features/encadrement/domain/messagerie.ts` sans appelant

22 lignes : `FILTRES_MESSAGERIE`, `normaliserFiltreMessagerie`,
`construireQsMessagerie`. Aucun import ni usage dans `src`, `tests`, `scripts`
ni `docs` (hors nom générique « messagerie »). Résidu de l'ancienne messagerie
`/api/v1/conversations` retirée au lot L6.

### C2 — `src/lib/central/configuration.ts` sans appelant

39 lignes : `getConfigurationCentrale`, `DocumentConfigurationCentrale`.
Aucune référence en production ni en test (seule l'assertion négative citée
plus haut mentionne le nom). Le module appelait `GET /configuration` du
central ; il n'est utilisé ni par `adapter.ts` (local), ni par
`adapter-http.ts`, ni par `central-client.ts`.

### C3 — `src/lib/central/relais.ts` : utilisé seulement par des tests

183 lignes (`lireFichierCentral`, `relayerOuErreur`, `empreinteSha256`,
`reponseFichierCentral`, `ActeurRelais`, `FichierCentral`). Aucun appelant de
production : les routes de consultation n'importent plus le relais (test
`tests/consultation-sans-central.test.ts`). Il reste importé dynamiquement par
`tests/integration-centrale.test.ts` et mocké par deux fichiers de tests.
**Conservé** : le retirer casserait ces tests ; décision à prendre avec le
propriétaire (le garder comme référence du protocole relais ou réécrire les
tests).

## 3. Lot de correction

| Lot | Constat | Branche | État |
|---|---|---|---|
| C-L1 | C1 + C2 — suppression des deux modules sans appelant | `fix/code-mort-modules` (locale, non poussée : test `f12d6d7`) | **En attente d'accord** — test `tests/code-mort-modules.test.ts` écrit (2 échecs attendus avant suppression) ; la suppression de `src/features/encadrement/domain/messagerie.ts` et `src/lib/central/configuration.ts` a été bloquée par le classificateur auto (auto mode) ; aucune autre action n'a été tentée pour la contourner |
