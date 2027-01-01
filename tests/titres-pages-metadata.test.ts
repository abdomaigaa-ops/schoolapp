import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src", "app");
function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((e) => {
    const c = path.join(dir, e);
    return statSync(c).isDirectory() ? fichiers(c) : [c];
  });
}
const rel = (f: string) => path.relative(RACINE, f).replace(/\\/g, "/");
const pages = fichiers(RACINE).filter((f) => f.endsWith(`${path.sep}page.tsx`));

describe("titres de page (WCAG 2.4.2)", () => {
  it("le layout racine définit un gabarit de titre", () => {
    const layout = readFileSync(path.join(RACINE, "layout.tsx"), "utf8");
    expect(layout).toMatch(/template:\s*`%s — \$\{brand\.appName\}`/);
    expect(layout).toMatch(/default:\s*`\$\{brand\.appName\} — \$\{brand\.schoolName\}`/);
  });

  it("chaque page déclare son propre titre", () => {
    const sansTitre: string[] = [];
    for (const f of pages) {
      const r = rel(f);
      if (r === "page.tsx") continue;
      const source = readFileSync(f, "utf8");
      const aTitre = /export const metadata\s*=\s*\{\s*title:/.test(source) || /generateMetadata/.test(source);
      if (!aTitre) sansTitre.push(r);
    }
    expect(sansTitre).toEqual([]);
  });

  it("aucun titre générique « page.tsx » ou vide", () => {
    for (const f of pages) {
      const source = readFileSync(f, "utf8");
      expect(source, rel(f)).not.toMatch(/title:\s*"page\.tsx"/);
      expect(source, rel(f)).not.toMatch(/title:\s*""/);
    }
  });
});
