import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * E-L1 (constat E1) — Deux dialogues n'avaient ni fermeture par Échap ni,
 * pour l'un, de nom accessible : la confirmation d'abandon du formulaire de
 * réunion (reunion-form.tsx) et la modale « Tout télécharger »
 * (mail-thread-screen.tsx). Les tests lisent la source (pas de jsdom).
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const REUNION = "src/features/encadrement/components/reunion-form.tsx";
const FIL = "src/features/encadrement/components/mail-thread-screen.tsx";

describe("dialogues — fermeture par Échap et nom accessible (E-L1)", () => {
  it("reunion-form : Échap ferme la confirmation d'abandon", () => {
    const src = lire(REUNION);
    expect(src).toMatch(/if \(event\.key === "Escape"\) setConfirmLeave\(false\)[\s\S]{0,200}?addEventListener\("keydown"/);
  });

  it("reunion-form : l'écouteur Échap n'est actif que pendant la confirmation", () => {
    const src = lire(REUNION);
    const i = src.indexOf('addEventListener("keydown"');
    expect(i, "écouteur keydown présent").toBeGreaterThan(-1);
    const avant = src.slice(Math.max(0, i - 400), i);
    expect(avant).toContain("if (!confirmLeave) return;");
  });

  it("mail-thread-screen : Échap ferme la modale « Tout télécharger »", () => {
    const src = lire(FIL);
    expect(src).toMatch(/if \(event\.key === "Escape"\) setModalToutTelecharger\(null\)[\s\S]{0,200}?addEventListener\("keydown"/);
  });

  it("mail-thread-screen : la modale « Tout télécharger » porte un nom accessible", () => {
    const src = lire(FIL);
    expect(src).toMatch(/role="dialog" aria-modal="true" aria-labelledby="mail-tout-telecharger-titre"/);
    expect(src).toContain('id="mail-tout-telecharger-titre"');
  });
});
