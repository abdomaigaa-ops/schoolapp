import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const ECRANS: [string, string][] = [
  ["src/app/doctorant/notes/doctorant-notes.tsx", "/doctorant"],
];

describe("en-tete-pilote — props partagées", () => {
  it("accepte backHref, backParent et onBack", () => {
    const src = lire("src/components/en-tete-pilote.tsx");
    expect(src).toContain("backHref");
    expect(src).toContain("backParent");
    expect(src).toContain("onBack");
  });
});

describe("bouton Retour — doctorant, sous-lot 5", () => {
  it("src/app/doctorant/support-de-cours/page.tsx utilise EnTetePilote vers /doctorant", () => {
    const src = lire("src/app/doctorant/support-de-cours/page.tsx");
    expect(src).toContain('from "@/components/en-tete-pilote"');
    expect(src).toContain('backHref="/doctorant"');
  });
  it("src/app/doctorant/support-de-cours/[courseId]/page.tsx passe rootBackHref et rootBackParent", () => {
    const src = lire("src/app/doctorant/support-de-cours/[courseId]/page.tsx");
    expect(src).toContain('rootBackHref="/doctorant/support-de-cours"');
    expect(src).toContain('rootBackParent="Supports de cours"');
  });
  it("src/app/doctorant/surveillances/page.tsx passe backHref et backParent", () => {
    const src = lire("src/app/doctorant/surveillances/page.tsx");
    expect(src).toContain('backHref="/doctorant"');
    expect(src).toContain('backParent="Tableau de bord"');
  });
  for (const [fichier, parent] of ECRANS) {
    it(`${fichier} utilise EnTetePilote vers ${parent}`, () => {
      const src = lire(fichier);
      expect(src).toContain("EnTetePilote");
      expect(src).toContain(parent);
    });
  }
});
