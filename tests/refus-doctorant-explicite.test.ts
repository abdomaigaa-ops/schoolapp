import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src", "app", "doctorant");
function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((e) => {
    const c = path.join(dir, e);
    return statSync(c).isDirectory() ? fichiers(c) : [c];
  });
}
const pages = fichiers(RACINE).filter((f) => f.endsWith(`${path.sep}page.tsx`));

describe("refus explicite des non-doctorants (pages doctorant)", () => {
  it("aucun bloc if (!estDoctorant) vide avec un commentaire fallback", () => {
    for (const f of pages) {
      const s = readFileSync(f, "utf8");
      expect(s, path.relative(RACINE, f)).not.toMatch(/if\s*\(!estDoctorant\(student\)\)\s*\{\s*\/\/\s*fallback/);
    }
  });

  it("les pages annonces et supports refusent explicitement", () => {
    for (const rel of ["annonces/page.tsx", "annonces/[id]/page.tsx", "support-de-cours/page.tsx"]) {
      const s = readFileSync(path.join(RACINE, rel), "utf8");
      expect(s, rel).toContain("if (!estDoctorant(student)) forbidden();");
      expect(s, rel).toMatch(/import \{[^}]*forbidden[^}]*\} from "next\/navigation"/);
    }
  });
});
