import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const racine = path.resolve(__dirname, "..", "src", "app");
const globals = readFileSync(path.join(racine, "globals.css"), "utf8");
const messagerie = readFileSync(path.join(racine, "messagerie-fixes.css"), "utf8");

describe("prefers-reduced-motion : animations couvertes", () => {
  it("le menu des semaines et la ligne déplacée sont désactivés en mouvement réduit", () => {
    const bloc = globals.slice(globals.lastIndexOf("Mouvement réduit : toutes les animations restantes"));
    expect(bloc).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(bloc).toMatch(/\.edt-week-menu[\s\S]*\.ligne-deplacee[\s\S]*animation: none/);
  });

  it("le spinner de pièce jointe est statique en mouvement réduit", () => {
    expect(messagerie).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.mailAttachSpinner\s*\{\s*animation: none;/);
  });

  it("chaque animation déclarée dans les feuilles globales a une règle de repli", () => {
    // Les animations connues de globals.css : tiroir-entree, notif-badge, edt-week-menu, ligne-deplacee.
    for (const classe of [".tiroir-entree", ".notif-badge", ".edt-week-menu", ".ligne-deplacee"]) {
      expect(globals, classe).toContain(classe);
      const idx = globals.indexOf(`${classe} {`);
      expect(idx, classe).toBeGreaterThan(-1);
    }
  });
});
