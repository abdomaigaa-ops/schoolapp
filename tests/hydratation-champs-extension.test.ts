import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Les extensions du navigateur (Grammarly et assimilées) ajoutent des attributs
 * (ex. `__gcruniqueid`) aux champs de formulaire avant l'hydratation, ce qui
 * déclenche un avertissement React « A tree hydrated but some attributes … »
 * affiché par l'indicateur de développement Next.js. `suppressHydrationWarning`
 * sur chaque champ du formulaire de connexion neutralise ce bruit sans masquer
 * les vrais problèmes d'hydratation du reste de la page.
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const LOGIN = "src/app/connexion/login-form.tsx";

function baliseInput(src: string, id: string): string | null {
  const i = src.indexOf(`id="${id}"`);
  if (i < 0) return null;
  const debut = src.lastIndexOf("<input", i);
  const fin = src.indexOf("/>", i);
  if (debut < 0 || fin < 0) return null;
  return src.slice(debut, fin + 2);
}

describe("connexion — hydratation tolérante aux attributs d'extensions", () => {
  for (const id of ["identifiant", "motDePasse", "remember"]) {
    it(`le champ #${id} porte suppressHydrationWarning`, () => {
      const src = lire(LOGIN);
      const balise = baliseInput(src, id);
      expect(balise, `balise <input id="${id}">`).not.toBeNull();
      expect(balise).toContain("suppressHydrationWarning");
    });
  }

  it("le formulaire garde son propre suppressHydrationWarning", () => {
    const src = lire(LOGIN);
    expect(src).toMatch(/<form\b[^>]*suppressHydrationWarning[^>]*>/);
  });
});
