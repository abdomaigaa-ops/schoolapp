import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const lire = (p: string) => readFileSync(path.join(racine, p), "utf8");

const CORRESPONDANT_PAGES = [
  "src/app/enseignant/messages/[dossier]/[correspondantId]/page.tsx",
  "src/app/doctorant/messages/[dossier]/[correspondantId]/page.tsx",
];
const DOSSIER_PAGES = [
  "src/app/enseignant/messages/[dossier]/page.tsx",
  "src/app/doctorant/messages/[dossier]/page.tsx",
];
const RACINE_PAGES = [
  "src/app/enseignant/messages/page.tsx",
  "src/app/doctorant/messages/page.tsx",
];

describe("messagerie — la recherche q est appliquée côté serveur", () => {
  for (const fichier of CORRESPONDANT_PAGES) {
    it(`${fichier} transmet q à listMessagesCorrespondant`, () => {
      const src = lire(fichier);
      expect(src).toMatch(/listMessagesCorrespondant\(acteur,\s*\{[^}]*\bq:\s*q\b/s);
    });
    it(`${fichier} transmet q à listCorrespondants`, () => {
      const src = lire(fichier);
      expect(src).toMatch(/listCorrespondants\(acteur,\s*\{[^}]*\bq:\s*q\b/s);
    });
  }
  for (const fichier of [...DOSSIER_PAGES, ...RACINE_PAGES]) {
    it(`${fichier} transmet q à listCorrespondants`, () => {
      const src = lire(fichier);
      expect(src).toMatch(/listCorrespondants\(acteur,\s*\{[^}]*\bq:\s*q\b/s);
    });
  }
});

describe("messagerie — chargement de la suite via pagination.suivant", () => {
  it("la route API des messages d'un correspondant existe et est authentifiée", () => {
    const route = "src/app/api/v1/messages/correspondants/[id]/messages/route.ts";
    expect(existsSync(path.join(racine, route))).toBe(true);
    const src = lire(route);
    expect(src).toContain("acteurConnecte");
    expect(src).toContain("listMessagesCorrespondant");
    expect(src).toContain("correspondant:");
    expect(src).toContain("curseur");
    expect(src).toContain("reponseErreur");
  });

  it("le client expose messagesCorrespondant avec curseur", () => {
    const src = lire("src/features/encadrement/api/client.ts");
    expect(src).toMatch(/messagesCorrespondant\(\s*correspondantId/);
    expect(src).toContain("/messages/correspondants/");
    expect(src).toMatch(/messagesCorrespondant[\s\S]*?curseur/);
  });

  it("l'écran des messages utilise pagination.suivant et charge la suite par l'API", () => {
    const src = lire("src/features/encadrement/components/mail-threads-screen.tsx");
    expect(src).toContain("pagination.suivant");
    expect(src).toMatch(/api\.messagesCorrespondant\(/);
    expect(src).toMatch(/curseur:\s*\w*suivant/i);
    expect(src).toContain("Afficher plus de messages");
  });

  it("l'écran des correspondants utilise pagination.suivant et charge la suite par l'API", () => {
    const src = lire("src/features/encadrement/components/mail-correspondents-screen.tsx");
    expect(src).toMatch(/api\.correspondants\(/);
    expect(src).toMatch(/curseur:\s*\w*suivant/i);
    expect(src).toContain("Afficher plus de correspondants");
  });

  for (const fichier of [...DOSSIER_PAGES, ...RACINE_PAGES]) {
    it(`${fichier} transmet la pagination des correspondants à l'écran`, () => {
      const src = lire(fichier);
      expect(src).toMatch(/pagination=\{/);
    });
  }
});
