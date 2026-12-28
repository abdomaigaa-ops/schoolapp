import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const LISTES: [string, string][] = [
  ["src/app/doctorant/annonces/page.tsx", "/doctorant"],
  ["src/app/(app)/annonces/page.tsx", "/tableau-de-bord"],
  ["src/app/enseignant/annonces/page.tsx", "/enseignant"],
];
const DETAILS: [string, string][] = [
  ["src/app/doctorant/annonces/[id]/page.tsx", "/doctorant/annonces"],
  ["src/app/(app)/annonces/[id]/page.tsx", "/annonces"],
  ["src/app/enseignant/annonces/[id]/page.tsx", "/enseignant/annonces"],
];

describe("bouton Retour — annonces", () => {
  const vue = lire("src/app/(app)/annonces/annonces-view.tsx");
  it("AnnoncesView rend BoutonRetour quand retourHref est fourni", () => {
    expect(vue).toContain('from "@/components/bouton-retour"');
    expect(vue).toMatch(/retourHref\s*\?\s*<BoutonRetour href=\{retourHref\} \/>\s*:\s*null/);
  });
  for (const [fichier, parent] of LISTES) {
    it(`${fichier} passe le parent ${parent}`, () => {
      expect(lire(fichier)).toContain(`retourHref="${parent}"`);
    });
  }
  for (const [fichier, parent] of DETAILS) {
    it(`${fichier} mène à ${parent} sans ancien lien`, () => {
      const src = lire(fichier);
      expect(src).toContain("BoutonRetour");
      expect(src).toMatch(new RegExp(`<BoutonRetour href="${parent.replace(/\//g, "\\/")}"`));
      expect(src).not.toContain("Retour aux annonces");
    });
  }
});
