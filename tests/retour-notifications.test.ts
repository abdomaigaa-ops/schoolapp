import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const ECRANS: [string, string][] = [
  ["src/app/doctorant/notifications/page.tsx", "/doctorant"],
  ["src/app/(app)/notifications/page.tsx", "/tableau-de-bord"],
];

describe("bouton Retour — notifications", () => {
  const vue = lire("src/app/(app)/notifications/notifications-view.tsx");
  it("la vue partagée rend BoutonRetour en tête de page quand backHref est fourni", () => {
    expect(vue).toContain('from "@/components/bouton-retour"');
    expect(vue).toContain("backHref");
    expect(vue).toMatch(/backHref\s*\?\s*<BoutonRetour href=\{backHref\} \/>\s*:\s*null/);
  });
  for (const [fichier, parent] of ECRANS) {
    it(`${fichier} passe le parent ${parent}`, () => {
      expect(lire(fichier)).toContain(`backHref="${parent}"`);
    });
  }
});
