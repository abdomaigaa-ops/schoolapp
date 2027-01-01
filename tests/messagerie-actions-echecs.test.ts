import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

/** Extrait le corps d'une fonction `async function nom(...) { ... }` par comptage d'accolades. */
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

const FIL = lire("src/features/encadrement/components/mail-thread-screen.tsx");
const LISTE = lire("src/features/encadrement/components/mail-threads-screen.tsx");
const CORRESP = lire("src/features/encadrement/components/mail-correspondents-screen.tsx");

describe("messagerie — aucune action ne réussit en silence si l'API refuse", () => {
  // appelApi ne lève jamais : un `await api.actionFil(...)` sans contrôle de `ok`
  // laisse passer un échec (403, 404, 500, réseau) comme un succès.
  const actionsFil = ["archiver", "corbeille", "restaurer", "marquerNonLu", "supprimerDefinitif"] as const;
  for (const nom of actionsFil) {
    it(`mail-thread-screen : ${nom} vérifie res.ok avant de naviguer ou d'annoncer le succès`, () => {
      const corps = corpsFonction(FIL, nom);
      expect(corps).toMatch(/const\s+res\s*=\s*await\s+api\.actionFil\(/);
      expect(corps).toMatch(/if\s*\(!res\.ok\)/);
      // Le retour d'erreur précède la navigation / le toast de succès.
      const garde = corps.search(/if\s*\(!res\.ok\)/);
      const suite = corps.search(/router\.push\(|setToast\(\{ text: "Marqué comme non lu\."/);
      expect(garde).toBeGreaterThan(-1);
      if (suite >= 0) expect(garde).toBeLessThan(suite);
    });
  }

  it("mail-thread-screen : les actions signalent le message renvoyé par l'API", () => {
    for (const nom of actionsFil) {
      const corps = corpsFonction(FIL, nom);
      expect(corps).toMatch(/res\.message/);
    }
  });

  it("mail-threads-screen : supprimerFilDefinitif retourne false et prévient si l'API refuse", () => {
    const corps = corpsFonction(LISTE, "supprimerFilDefinitif");
    expect(corps).toMatch(/const\s+res\s*=\s*await\s+api\.actionFil\(/);
    expect(corps).toMatch(/if\s*\(!res\.ok\)/);
    expect(corps).toMatch(/return\s+false/);
    expect(corps).toMatch(/return\s+true/);
  });

  it("mail-threads-screen : supprimerSelection et viderCorbeille ne rafraîchissent pas comme un succès en cas d'échec", () => {
    for (const nom of ["supprimerSelection", "viderCorbeille"] as const) {
      const corps = corpsFonction(LISTE, nom);
      expect(corps).toContain("supprimerFilDefinitif");
      // Chaque échec est compté puis annoncé.
      expect(corps).toMatch(/echecs\s*(\+\+|\+=)/);
    }
  });

  it("mail-correspondents-screen : viderCorbeille vérifie res.ok et compte les échecs", () => {
    const corps = corpsFonction(CORRESP, "viderCorbeille");
    expect(corps).toMatch(/const\s+res\s*=\s*await\s+api\.actionFil\(/);
    expect(corps).toMatch(/if\s*\(!res\.ok\)/);
    expect(corps).toMatch(/echecs/);
  });

  it("mail-correspondents-screen : r.ok est testé avant la boucle de suppression", () => {
    const corps = corpsFonction(CORRESP, "viderCorbeille");
    const garde = corps.search(/if\s*\(\s*!?r\.ok\s*\)/);
    const boucle = corps.search(/for\s*\(/);
    expect(garde).toBeGreaterThan(-1);
    expect(garde).toBeLessThan(boucle);
  });
});
