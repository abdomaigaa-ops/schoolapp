import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src");

/** Listes d'étudiants : charger l'identité seule, jamais Student en entier (passwordHash). */
const FICHIERS = [
  "features/notes/server/notes-service.ts",
  "features/surveillances/server/registre.ts",
  "features/doctorant/server/central-client.ts",
];

describe("colonnes Student chargées par les listes", () => {
  for (const relatif of FICHIERS) {
    it(`${relatif} sélectionne uniquement l'identité`, () => {
      const source = readFileSync(path.join(RACINE, relatif), "utf8");
      if (!source.includes("evaluationEtudiant.findMany")) return;
      expect(source).not.toContain("include: { student: true }");
      expect(source).toMatch(/student: \{ select: \{ id: true, studentNumber: true, (firstName: true, lastName: true|lastName: true, firstName: true) \} \}/);
    });
  }
});
