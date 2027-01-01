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
const tsx = fichiers(RACINE).filter((f) => f.endsWith(".tsx"));
const rel = (f: string) => path.relative(RACINE, f).replace(/\\/g, "/");

describe("dialogues accessibles (ARIA)", () => {
  it("chaque élément role=\"dialog\" porte un nom accessible (aria-label ou aria-labelledby)", () => {
    const sansNom: string[] = [];
    for (const f of tsx) {
      const s = readFileSync(f, "utf8");
      const re = /role="dialog"/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(s))) {
        const seg = s.slice(m.index, m.index + 400);
        const fin = seg.indexOf(">");
        const ouv = seg.slice(0, fin);
        if (!/aria-label(ledby)?=/.test(ouv)) {
          const ligne = s.slice(0, m.index).split("\n").length;
          sansNom.push(`${rel(f)}:${ligne}`);
        }
      }
    }
    expect(sansNom).toEqual([]);
  });

  it("la modale de pièce jointe du fil se ferme avec Échap", () => {
    const src = readFileSync(path.join(RACINE, "features", "encadrement", "components", "mail-thread-screen.tsx"), "utf8");
    expect(src).toMatch(/aria-labelledby=\{`mail-attach-modal-titre-\$\{m\.id\}`\}/);
    expect(src).toMatch(/e\.key === "Escape"[\s\S]{0,200}setModalToutTelecharger\(null\)/);
  });
});
