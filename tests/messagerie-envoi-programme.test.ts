import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const COMPOSER = lire("src/features/encadrement/components/mail-composer.tsx");
const PAGES_ENSEIGNANT = [
  "src/app/enseignant/messages/nouveau/page.tsx",
  "src/app/enseignant/messages/fil/[filId]/repondre/page.tsx",
];
const PAGES_DOCTORANT = [
  "src/app/doctorant/messages/nouveau/page.tsx",
  "src/app/doctorant/messages/fil/[filId]/repondre/page.tsx",
];

describe("messagerie — envoi programmé réservé à l'enseignant (L5)", () => {
  it("le composeur accepte la prop envoiProgramme, désactivée par défaut", () => {
    expect(COMPOSER).toMatch(/envoiProgramme\s*=\s*false/);
    expect(COMPOSER).toMatch(/envoiProgramme\?:/);
  });

  it("les trois contrôles d'envoi programmé sont conditionnés à envoiProgramme", () => {
    // Entrée du menu « Plus », chevron à côté de Envoyer, boîte de dialogue.
    const occurrences = COMPOSER.match(/envoiProgramme\s*(\?|&&)/g) ?? [];
    expect(occurrences.length).toBeGreaterThanOrEqual(3);
  });

  it("le bouton chevron et le menu ne s'ouvrent pas sans envoiProgramme", () => {
    expect(COMPOSER).toMatch(/envoiProgramme\s*\?\s*\(/);
    expect(COMPOSER).not.toMatch(/aria-label="Programmer l'envoi"[\s\S]{0,40}onClick=\{\(\) => setProgramOpen\(true\)\}/);
  });

  for (const fichier of PAGES_ENSEIGNANT) {
    it(`${fichier} active l'envoi programmé`, () => {
      const src = lire(fichier);
      expect(src).toMatch(/<MailComposer[\s\S]*?envoiProgramme[\s\S]*?\/>/);
    });
  }

  for (const fichier of PAGES_DOCTORANT) {
    it(`${fichier} ne transmet pas envoiProgramme (option masquée)`, () => {
      const src = lire(fichier);
      expect(src).not.toContain("envoiProgramme");
    });
  }
});
