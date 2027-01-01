import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const FIL = readFileSync(
  path.join(racine, "src/features/encadrement/components/mail-thread-screen.tsx"),
  "utf8",
);

function corpsFonction(src: string, nom: string): string {
  const debut = src.indexOf(`async function ${nom}(`);
  if (debut < 0) throw new Error(`Fonction ${nom} introuvable`);
  const ouvrante = src.indexOf("{", debut);
  let profondeur = 0;
  for (let i = ouvrante; i < src.length; i++) {
    const c = src[i];
    if (c === "{") profondeur++;
    else if (c === "}") {
      profondeur--;
      if (profondeur === 0) return src.slice(ouvrante, i + 1);
    }
  }
  throw new Error(`Fonction ${nom} non fermée`);
}

describe("messagerie — compteur non lu exact après « Marquer comme non lu » (L4)", () => {
  const corps = corpsFonction(FIL, "marquerNonLu");

  it("ne devine plus le nombre de non lus à partir du nombre de messages", () => {
    expect(corps).not.toContain("Math.max(t.messages.length");
    expect(corps).not.toMatch(/non_lus:\s*1\b/);
  });

  it("recharge le fil depuis le serveur pour obtenir le compteur exact", () => {
    expect(corps).toMatch(/api\.fil\(thread\.id,\s*paramsActuels\)/);
    expect(corps).toMatch(/if\s*\(r\.ok\)\s*setThread\(r\.data\)/);
  });

  it("recharge le fil avant le toast de succès", () => {
    const recharge = corps.search(/api\.fil\(thread\.id,\s*paramsActuels\)/);
    const toast = corps.search(/setToast\(\{ text: "Marqué comme non lu\." \}\)/);
    expect(recharge).toBeGreaterThan(-1);
    expect(toast).toBeGreaterThan(recharge);
  });
});
