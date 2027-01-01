import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * E-L3 (constat E3) — Dans l'espace doctorant, `rafraichir` de la vue
 * documents faisait `if (res.ok) setData(...)` sans branche d'échec : après
 * une création, un renommage ou une suppression, un rechargement raté
 * laissait la liste périmée sans message. La vue doit désormais signaler
 * l'échec (`role="alert"`) et proposer de réessayer.
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const VUE = "src/app/doctorant/ma-these/documents/documents-view.tsx";

describe("documents doctorant — échec visible du rafraîchissement (E-L3)", () => {
  it("état d'erreur dédié au rafraîchissement", () => {
    const src = lire(VUE);
    expect(src).toMatch(/const \[erreurRafraichir, setErreurRafraichir\] = useState<string \| null>\(null\);/);
  });

  it("rafraichir distingue succès et échec", () => {
    const src = lire(VUE);
    expect(src).toContain("if (res.ok) {");
    expect(src).toMatch(/setData\(res\.data as EncadrementDocumentsView\);\s*setErreurRafraichir\(null\);\s*return;/);
    expect(src).toMatch(/setErreurRafraichir\(res\.message \|\| "Impossible d'actualiser la liste des documents\. Réessayez\."\);/);
  });

  it("l'erreur est affichée avec role=alert et un bouton Réessayer", () => {
    const src = lire(VUE);
    expect(src).toMatch(/\{erreurRafraichir && \(/);
    expect(src).toMatch(/role="alert"[\s\S]{0,400}?\{erreurRafraichir\}[\s\S]{0,400}?Réessayer/);
    expect(src).toMatch(/onClick=\{\(\) => void rafraichir\(\)\}/);
  });
});
