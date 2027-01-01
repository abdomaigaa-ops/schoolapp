import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

describe("bouton Retour — pilote (annonces étudiant, emploi du temps doctorant, détail surveillance)", () => {
  it("annonces étudiant : AnnoncesView reçoit backHref et backParent", () => {
    const src = lire("src/app/(app)/annonces/page.tsx");
    expect(src).toContain('backHref="/tableau-de-bord"');
    expect(src).toContain('backParent="Tableau de bord"');
  });

  it("annonces étudiant : utilise EnTetePilote unifié", () => {
    const src = lire("src/app/(app)/annonces/annonces-view.tsx");
    expect(src).toContain("EnTetePilote");
    expect(src).toContain("backHref={backHref}");
  });

  it("emploi du temps doctorant : EmploiDuTempsView reçoit backHref et backParent", () => {
    const src = lire("src/app/doctorant/emploi-du-temps/page.tsx");
    expect(src).toContain('backHref="/doctorant"');
    expect(src).toContain('backParent="Tableau de bord"');
  });

  it("emploi du temps doctorant : pas de bande séparée", () => {
    const src = lire("src/app/doctorant/emploi-du-temps/page.tsx");
    expect(src).not.toContain('px-4 pt-2 md:px-8');
  });

  it("détail surveillance doctorant : pas de bande séparée", () => {
    const src = lire("src/app/doctorant/surveillances/[id]/page.tsx");
    expect(src).not.toContain('px-4 pt-2 md:px-8');
  });

  it("composant BoutonRetour : icône seule, aria-label parent, flèche 12px", () => {
    const src = lire("src/components/bouton-retour.tsx");
    expect(src).not.toContain("<span>Retour</span>");
    expect(src).toContain('aria-label={ariaLabel}');
    expect(src).toContain("Retour à ${parent}");
    expect(src).toContain("bouton-retour-icone");
  });
});
