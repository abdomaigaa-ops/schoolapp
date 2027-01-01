import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src");
function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((e) => {
    const c = path.join(dir, e);
    return statSync(c).isDirectory() ? fichiers(c) : [c];
  });
}

function luminance(hex: string): number {
  const c = hex.replace("#", "");
  const v = [0, 2, 4]
    .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe("contraste des textes secondaires (WCAG 1.4.3 AA ≥ 4.5:1)", () => {
  it("#5f7083 atteint 4.5:1 sur blanc et sur fond #f8fafc", () => {
    expect(contraste("#5f7083", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contraste("#5f7083", "#f8fafc")).toBeGreaterThanOrEqual(4.5);
  });

  it("aucun texte n'utilise plus #6b7b8c (4.34:1) ni #68798b (4.47:1)", () => {
    expect(contraste("#6b7b8c", "#ffffff")).toBeLessThan(4.5);
    expect(contraste("#68798b", "#ffffff")).toBeLessThan(4.5);
    const restants: string[] = [];
    for (const f of fichiers(RACINE).filter((f) => /\.(tsx|css)$/.test(f))) {
      const s = readFileSync(f, "utf8");
      if (/#6b7b8c|#68798b/i.test(s)) restants.push(path.relative(RACINE, f).replace(/\\/g, "/"));
    }
    expect(restants).toEqual([]);
  });
});
