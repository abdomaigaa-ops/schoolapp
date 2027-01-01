import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src", "app");

describe("prefers-reduced-motion : toast d'encadrement", () => {
  const css = readFileSync(
    path.join(RACINE, "enseignant", "encadrement", "encadrement.module.css"),
    "utf8",
  );

  it("le toast (.toast) a une animation déclarée puis désactivée en mouvement réduit", () => {
    expect(css).toMatch(/\.toast\s*\{[\s\S]*?animation:\s*encadrementToastIn/);
    // Le bloc mouvement réduit existant (.skeleton) doit aussi couvrir .toast.
    const blocs = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/g) ?? [];
    const couvreToast = blocs.some((b) => /\.toast\s*\{[\s\S]*?animation:\s*none;/.test(b));
    expect(couvreToast).toBe(true);
  });

  it("le toast reste lisible : pas de disparition, seulement l'animation", () => {
    const blocs = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/g) ?? [];
    const blocToast = blocs.find((b) => /\.toast\s*\{/.test(b)) ?? "";
    expect(blocToast).not.toMatch(/display:\s*none/);
    expect(blocToast).not.toMatch(/visibility:\s*hidden/);
  });
});
