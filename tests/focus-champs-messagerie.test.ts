import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.resolve(__dirname, "..", "src", "app", "globals.css"), "utf8");

describe("focus clavier visible sur les champs de messagerie", () => {
  const bloc = css.slice(css.lastIndexOf("FOCUS CLAVIER VISIBLE — CHAMPS DE MESSAGERIE"));

  it("les trois champs sans indicateur de remplacement ont un focus-visible", () => {
    expect(bloc).toMatch(/\.mailPillField:focus-visible/);
    expect(bloc).toMatch(/\.mailObjetInput:focus-visible/);
    expect(bloc).toMatch(/\.mailEditor:focus-visible/);
    expect(bloc).toMatch(/outline: 2px solid #1b4b82/);
  });

  it("le champ de recherche garde son anneau de focus sur son conteneur", () => {
    expect(css).toMatch(/\.mailSearchPill:focus-within\s*\{[^}]*box-shadow:/);
  });
});
