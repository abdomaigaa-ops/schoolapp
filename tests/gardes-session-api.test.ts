import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src", "app", "api");

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((entree) => {
    const complet = path.join(dir, entree);
    return statSync(complet).isDirectory() ? fichiers(complet) : [complet];
  });
}

const rel = (f: string) => path.relative(RACINE, f).replace(/\\/g, "/");
const routes = fichiers(RACINE).filter((f) => f.endsWith(`${path.sep}route.ts`));

/** Routes volontairement publiques (référentiel de libellés, sans donnée personnelle). */
const PUBLIQUES = new Set(["v1/niveaux/route.ts"]);

/** Helpers et motifs de garde acceptés (session ou clé centrale). */
const GARDES = [
  /requireStudent\(/,
  /requireTeacher\(/,
  /getCurrentStudent\(/,
  /getCurrentTeacher\(/,
  /getStudentId\(/,
  /acteurConnecte\(/,
  /enseignantConnecte\(/,
  /etudiantConnecte(?:Api)?\(/,
  /doctorantConnecteApi\(/,
  /acteurConnecteApi\(/,
  /cleValide\(/,
  /cleCentraleValide\(/,
  /lireSessionChangement\(/,
];

describe("garde de session ou de clé sur toutes les routes API", () => {
  it("il existe bien des routes à contrôler", () => {
    expect(routes.length).toBeGreaterThan(80);
  });

  for (const f of routes.sort()) {
    const r = rel(f);
    if (PUBLIQUES.has(r)) continue;
    it(`${r} contrôle une session ou une clé`, () => {
      const source = readFileSync(f, "utf8");
      expect(GARDES.some((g) => g.test(source))).toBe(true);
    });
  }

  it("les routes centrales vérifient la clé centrale", () => {
    const centrales = routes.filter((f) => rel(f).startsWith("v1/central/"));
    expect(centrales.length).toBeGreaterThan(5);
    for (const f of centrales) {
      expect(readFileSync(f, "utf8"), rel(f)).toMatch(/cle(?:Centrale)?Valide\(/);
    }
  });
});
