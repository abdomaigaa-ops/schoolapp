import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src");

/**
 * Encadrement : le détail, la création / mise à jour de réunion et la réponse
 * de l'étudiant chargeaient chaque Student en entier (passwordHash compris)
 * pour n'afficher que le nom, le prénom, le matricule et la formation.
 * listEncadrements (liste) est traité par fix/encadrements-liste-n-plus-1.
 */
describe("encadrement : colonnes Student chargées", () => {
  const source = readFileSync(
    path.join(RACINE, "features/encadrement/server/encadrement-service.ts"),
    "utf8",
  );

  it("le détail d'un encadrement ne charge que l'identité et la formation", () => {
    expect(source).toContain(
      "student: { select: { id: true, studentNumber: true, lastName: true, firstName: true, program: true } }",
    );
  });

  it("les réunions ne chargent que le nom et le prénom de l'étudiant", () => {
    const occurrences = source.match(/student: \{ select: \{ firstName: true, lastName: true \} \}/g) ?? [];
    expect(occurrences.length).toBeGreaterThanOrEqual(4);
  });

  it("aucun chargement complet d'étudiant hors liste (traitée à part)", () => {
    const occurrences = source.match(/student: true/g) ?? [];
    expect(occurrences.length).toBeLessThanOrEqual(1);
  });
});
