import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const ECRANS: [string, string][] = [
  ["src/app/doctorant/ma-these/page.tsx", "/doctorant"],
  ["src/app/doctorant/ma-these/jalons/page.tsx", "/doctorant/ma-these"],
  ["src/app/doctorant/ma-these/reunions/page.tsx", "/doctorant/ma-these"],
  ["src/app/doctorant/ma-these/documents/page.tsx", "/doctorant/ma-these"],
];

describe("bouton Retour — composant partagé", () => {
  const composant = lire("src/components/bouton-retour.tsx");

  it("porte le libellé Retour, l'icône et le nom accessible", () => {
    expect(composant).toContain("aria-label=\"Retour\"");
    expect(composant).toContain("<span>Retour</span>");
    expect(composant).toContain("<svg");
    expect(composant).toContain('aria-hidden="true"');
  });

  it("offre une zone tactile d'au moins 44 x 44 px et un focus clavier visible", () => {
    expect(composant).toContain("min-h-[44px]");
    expect(composant).toContain("min-w-[44px]");
    expect(composant).toContain("focus-visible:outline");
  });

  it("demande confirmation si une saisie n'est pas enregistrée", () => {
    expect(composant).toContain("window.confirm");
    expect(composant).toContain('data-modifie');
    expect(composant).toContain("e.preventDefault()");
  });
});

describe("bouton Retour — espace doctorant, ma thèse", () => {
  for (const [fichier, parent] of ECRANS) {
    it(`${fichier} mène à ${parent} avec le composant partagé`, () => {
      const src = lire(fichier);
      expect(src).toContain("BoutonRetour");
      expect(src).toContain(`href="${parent}"`);
      expect(src).not.toMatch(/>\s*Retour\s*<\/Link>/);
    });
  }
});
