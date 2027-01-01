import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src", "app");

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((entree) => {
    const complet = path.join(dir, entree);
    return statSync(complet).isDirectory() ? fichiers(complet) : [complet];
  });
}

const rel = (f: string) => path.relative(RACINE, f).replace(/\\/g, "/");
const pages = fichiers(RACINE).filter((f) => f.endsWith(`${path.sep}page.tsx`));
const lire = (f: string) => readFileSync(f, "utf8");

const PUBLIQUES = new Set([
  "page.tsx",
  "connexion/page.tsx",
  "inscription/page.tsx",
  "mot-de-passe-oublie/page.tsx",
  "mot-de-passe/changer/page.tsx",
  "enseignant/connexion/page.tsx",
]);

describe("garde de session sur toutes les pages", () => {
  it("le layout (app) exige un étudiant et renvoie les doctorants vers leur espace", () => {
    const layout = lire(path.join(RACINE, "(app)", "layout.tsx"));
    expect(layout).toMatch(/requireStudent\(\)/);
    expect(layout).toMatch(/estDoctorant\(student\)\)\s*redirect\("\/doctorant"\)/);
  });

  it("chaque page de (app) est couverte par le layout gardé", () => {
    for (const f of pages.filter((p) => rel(p).startsWith("(app)/"))) {
      expect(PUBLIQUES.has(rel(f)), rel(f)).toBe(false);
    }
    expect(pages.some((p) => rel(p).startsWith("(app)/"))).toBe(true);
  });

  it("chaque page enseignant (hors connexion) exige un enseignant", () => {
    for (const f of pages.filter((p) => rel(p).startsWith("enseignant/"))) {
      if (rel(f) === "enseignant/connexion/page.tsx") continue;
      expect(lire(f), rel(f)).toMatch(/requireTeacher\(\)/);
    }
  });

  it("chaque page doctorant passe par la coquille qui refuse les non-doctorants", () => {
    for (const f of pages.filter((p) => rel(p).startsWith("doctorant/"))) {
      expect(lire(f), rel(f)).toContain("DoctorantAppShell");
    }
    const shell = lire(path.join(RACINE, "doctorant", "doctorant-shell.tsx"));
    expect(shell).toMatch(/if \(!estDoctorant\(student\)\) forbidden\(\);/);
  });

  it("la page de changement de mot de passe exige la session courte dédiée", () => {
    const page = lire(path.join(RACINE, "mot-de-passe", "changer", "page.tsx"));
    expect(page).toMatch(/lireSessionChangement\(\)/);
    expect(page).toMatch(/redirect\("\/connexion"\)/);
  });

  it("toute page hors liste publique est couverte par une garde connue", () => {
    for (const f of pages) {
      const r = rel(f);
      if (PUBLIQUES.has(r)) continue;
      const source = lire(f);
      const couverte =
        r.startsWith("(app)/") ||
        /requireTeacher\(\)/.test(source) ||
        /requireStudent\(\)/.test(source) ||
        /DoctorantAppShell/.test(source);
      expect(couverte, r).toBe(true);
    }
  });
});
