import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * E-L2 (constat E2) — Les statistiques de cours ne signalaient pas leur échec :
 * `if (cancelled || !res.success || !res.stats) return;` laissait la fiche
 * finir le chargement sans message. Les deux vues doivent maintenant afficher
 * un message d'erreur (`role="alert"`) et réinitialiser l'erreur à l'ouverture
 * ou lors d'un nouvel essai.
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const VUES = [
  "src/app/(app)/notes/notes-view.tsx",
  "src/app/(app)/notes/notes-modules-view.tsx",
];

describe("notes — échec visible du chargement des statistiques (E-L2)", () => {
  for (const vue of VUES) {
    it(`${path.basename(vue)} : état d'erreur dédié`, () => {
      const src = lire(vue);
      expect(src).toMatch(/const \[statsErreur, setStatsErreur\] = useState<string \| null>\(null\);/);
    });

    it(`${path.basename(vue)} : l'échec de l'action est capté et signalé`, () => {
      const src = lire(vue);
      expect(src).toMatch(
        /if \(cancelled\) return;\s*if \(!res\.success \|\| !res\.stats\) \{\s*setStatsErreur\("[^"]+"\);\s*return;\s*\}/,
      );
      expect(src).not.toContain("if (cancelled || !res.success || !res.stats) return;");
    });

    it(`${path.basename(vue)} : l'erreur est effacée avant chaque chargement`, () => {
      const src = lire(vue);
      expect(src).toMatch(/setLoading\(true\);\s*setStatsErreur\(null\);/);
    });

    it(`${path.basename(vue)} : le message est rendu avec role="alert"`, () => {
      const src = lire(vue);
      expect(src).toMatch(/statsErreur \? \(\s*<p[^>]*role="alert"[^>]*>\s*\{statsErreur\}\s*<\/p>\s*\)/);
    });
  }
});
