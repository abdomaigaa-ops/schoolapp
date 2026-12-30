import { describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { feuilleVerrouillee } from "@/features/notes/server/notes-service";

vi.mock("server-only", () => ({}));

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((entree) => {
    const complet = path.join(dir, entree);
    return statSync(complet).isDirectory() ? fichiers(complet) : [complet];
  });
}

describe("verrouillage de la saisie des notes", () => {
  it("verrouille dès en_controle, valide ou publie", () => {
    for (const statutCentral of ["en_controle", "valide", "publie", "VALIDATED", "PUBLISHED"]) {
      expect(feuilleVerrouillee({ statut: "a_saisir", statutCentral }), statutCentral).toBe(true);
    }
  });

  it("laisse la saisie ouverte si rejetée, absente ou seulement brouillon", () => {
    expect(feuilleVerrouillee({ statut: "soumis", statutCentral: "rejete" })).toBe(false);
    expect(feuilleVerrouillee({ statut: "soumis", statutCentral: "REJECTED" })).toBe(false);
    expect(feuilleVerrouillee({ statut: "enregistre", statutCentral: null })).toBe(false);
    expect(feuilleVerrouillee({ statut: "a_saisir", statutCentral: "recu" })).toBe(false);
  });

  it("verrouille une feuille locale déjà transmise", () => {
    expect(feuilleVerrouillee({ statut: "soumis", statutCentral: null })).toBe(true);
  });
});

describe("aucune donnée de démonstration dans les chemins de production", () => {
  const racine = path.resolve(__dirname, "..", "src");
  const sources = fichiers(racine).filter((f) => /\.(ts|tsx)$/.test(f));

  it("DEMO_EVALUATIONS et DEMO_STUDENTS ne sont plus utilisés", () => {
    for (const fichier of sources) {
      const contenu = readFileSync(fichier, "utf8");
      expect(contenu, fichier).not.toMatch(/DEMO_EVALUATIONS|DEMO_STUDENTS|demo-eval-01/);
    }
  });

  it("les composants enseignant reçoivent les étudiants du serveur", () => {
    const feuille = readFileSync(
      path.join(racine, "app", "enseignant", "notes", "teacher-note-sheet.tsx"),
      "utf8",
    );
    expect(feuille).toContain("students: FeuilleEtudiant[]");
    expect(feuille).not.toContain("CC-2026S1");
    const service = readFileSync(
      path.join(racine, "features", "notes", "server", "notes-service.ts"),
      "utf8",
    );
    expect(service).toContain("evaluationEtudiant.findMany");
  });
});
