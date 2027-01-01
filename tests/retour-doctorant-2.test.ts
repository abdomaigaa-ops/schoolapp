import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

describe("bouton Retour — doctorant, sous-lot 2", () => {
  it("src/app/doctorant/annonces/[id]/page.tsx mène à /doctorant/annonces", () => {
    const src = lire("src/app/doctorant/annonces/[id]/page.tsx");
    expect(src).toContain('from "@/components/en-tete-pilote"');
    expect(src).toContain('backHref="/doctorant/annonces"');
  });
  it("src/app/doctorant/affectations/page.tsx rend la page", () => {
    const src = lire("src/app/doctorant/affectations/page.tsx");
    expect(src).toContain("export default");
  });
  it("src/app/doctorant/profil/page.tsx rend la page", () => {
    const src = lire("src/app/doctorant/profil/page.tsx");
    expect(src).toContain("export default");
  });
});
