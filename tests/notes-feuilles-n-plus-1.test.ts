import { beforeEach, describe, expect, it, vi } from "vitest";

const { evaluationCentraleFindMany, evaluationEtudiantGroupBy, evaluationEtudiantFindMany, studentFindMany } = vi.hoisted(() => ({
  evaluationCentraleFindMany: vi.fn(),
  evaluationEtudiantGroupBy: vi.fn(),
  evaluationEtudiantFindMany: vi.fn(),
  studentFindMany: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    evaluationCentrale: {
      findMany: evaluationCentraleFindMany,
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    evaluationEtudiant: {
      groupBy: evaluationEtudiantGroupBy,
      findMany: evaluationEtudiantFindMany,
    },
    student: { findMany: studentFindMany },
  },
}));

import { getFeuillesEnseignant } from "@/features/notes/server/notes-service";

function ligne(id: string, etudiants = "[]") {
  return {
    id,
    responsableId: "ens-1",
    ue: `UE-${id}`,
    ueTitre: `Cours ${id}`,
    intitule: `Evaluation ${id}`,
    groupe: "G1",
    etudiants,
    statut: "a_saisir",
    statutCentral: null,
    annule: false,
    annee: null,
    semestre: null,
    ecue: null,
  };
}

describe("getFeuillesEnseignant (20 000 étudiants)", () => {
  beforeEach(() => {
    evaluationCentraleFindMany.mockReset();
    evaluationEtudiantGroupBy.mockReset();
    evaluationEtudiantFindMany.mockReset();
    studentFindMany.mockReset();
  });

  it("compte les étudiants en une requête groupée, sans une requête par feuille", async () => {
    evaluationCentraleFindMany.mockResolvedValue([
      ligne("e1"),
      ligne("e2"),
      ligne("e3", JSON.stringify([{ id: "a" }, { id: "b" }])),
      ligne("e4"),
    ]);
    evaluationEtudiantGroupBy.mockResolvedValue([
      { evaluationId: "e1", _count: { _all: 120 } },
      { evaluationId: "e2", _count: { _all: 3 } },
    ]);

    const feuilles = await getFeuillesEnseignant("ens-1");

    expect(feuilles.map((f) => [f.id, f.students])).toEqual([
      ["e1", 120],
      ["e2", 3],
      ["e3", 2],
      ["e4", 0],
    ]);
    expect(evaluationEtudiantGroupBy).toHaveBeenCalledTimes(1);
    expect(evaluationEtudiantFindMany).not.toHaveBeenCalled();
    expect(studentFindMany).not.toHaveBeenCalled();
  });

  it("ne lance aucune requête de comptage quand l'enseignant n'a aucune feuille", async () => {
    evaluationCentraleFindMany.mockResolvedValue([]);

    const feuilles = await getFeuillesEnseignant("ens-1");

    expect(feuilles).toEqual([]);
    expect(evaluationEtudiantGroupBy).not.toHaveBeenCalled();
  });
});
