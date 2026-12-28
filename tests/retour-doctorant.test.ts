import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const ECRANS: [string, string][] = [
  ["/doctorant", "src/app/doctorant/ma-these/page.tsx"],
  ["/doctorant/ma-these", "src/app/doctorant/ma-these/jalons/page.tsx"],
  ["/doctorant/ma-these", "src/app/doctorant/ma-these/reunions/page.tsx"],
  ["/doctorant/ma-these", "src/app/doctorant/ma-these/documents/page.tsx"],
];

describe("bouton Retour — composant partagé", () => {
  const composant = lire("src/components/bouton-retour.tsx");

  it("porte l'icône et le nom accessible", () => {
    expect(composant).toContain("aria-label={ariaLabel}");
    expect(composant).toContain("<svg");
    expect(composant).toContain('aria-hidden=\"true\"');
    expect(composant).toContain("bouton-retour-icone");
  });

  it("offre une zone tactile d'au moins 44 x 44 px et un focus clavier visible", () => {
    expect(composant).toContain("focus-visible");
    const css = lire("src/app/globals.css");
    expect(css).toContain("bouton-retour-icone");
    expect(css).toContain("44px");
    expect(css).toContain("tap-highlight-color");
  });

  it("demande confirmation si une saisie n'est pas enregistrée", () => {
    expect(composant).toContain("window.confirm");
    expect(composant).toContain('data-modifie');
    expect(composant).toContain("e.preventDefault()");
  });
});

describe("bouton Retour — espace doctorant, ma thèse", () => {
  for (const [parent, fichier] of ECRANS) {
    it(`${fichier} mène à ${parent} avec l'en-tête partagé`, () => {
      const src = lire(fichier);
      expect(src).toContain('from "@/components/en-tete-pilote"');
      expect(src).toContain(`backHref="${parent}"`);
    });
  }
});
