import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const ECRANS: [string, string][] = [
  ["src/app/doctorant/support-de-cours/page.tsx", "/doctorant"],
  ["src/app/doctorant/support-de-cours/[courseId]/page.tsx", "/doctorant/support-de-cours"],
  ["src/app/doctorant/surveillances/page.tsx", "/doctorant"],
  ["src/app/doctorant/surveillances/[id]/page.tsx", "/doctorant/surveillances"],
  ["src/app/doctorant/emploi-du-temps/page.tsx", "/doctorant"],
  ["src/app/doctorant/emploi-du-temps/[id]/page.tsx", "/doctorant/emploi-du-temps"],
  ["src/app/doctorant/notes/page.tsx", "/doctorant"],
];

describe("bouton Retour — doctorant, sous-lot 5", () => {
  for (const [fichier, parent] of ECRANS) {
    it(`${fichier} utilise BoutonRetour vers ${parent}`, () => {
      const src = lire(fichier);
      expect(src).toContain('from "@/components/bouton-retour"');
      expect(src).toMatch(new RegExp(`<BoutonRetour href="${parent.replace(/\//g, "\\/")}"`));
    });
  }
});
