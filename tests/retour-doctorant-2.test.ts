import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const ECRANS: [string, string][] = [
  ["src/app/doctorant/annonces/[id]/page.tsx", "/doctorant/annonces"],
  ["src/app/doctorant/affectations/page.tsx", "/doctorant"],
  ["src/app/doctorant/profil/page.tsx", "/doctorant"],
];

describe("bouton Retour — doctorant, sous-lot 2", () => {
  for (const [fichier, parent] of ECRANS) {
    it(`${fichier} utilise BoutonRetour vers ${parent}`, () => {
      const src = lire(fichier);
      expect(src).toContain('from "@/components/bouton-retour"');
      expect(src).toMatch(new RegExp(`<BoutonRetour href="${parent}"`));
      expect(src).not.toContain("Retour aux annonces");
      expect(src).not.toContain("‹ Retour");
    });
  }
});
