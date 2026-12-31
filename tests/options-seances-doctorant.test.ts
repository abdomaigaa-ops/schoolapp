import { beforeEach, describe, expect, it, vi } from "vitest";

const etat = vi.hoisted(() => ({
  student: null as { studentNumber: string } | null,
  document: null as unknown,
  affectations: [] as {
    id: string;
    studentId: string;
    ue: string;
    ueTitre: string;
    type: string;
    groupes: string;
    responsableId: string;
    responsableNom: string;
    du: string;
    au: string;
    statut: string;
  }[],
  seances: [] as {
    id: string;
    affectationId: string;
    ordre: number;
    jour: string;
    debut: string;
    fin: string;
    salle: string;
    groupe: string | null;
  }[],
  surveillances: [] as {
    id: string;
    intitule: string;
    ue: string;
    ueTitre: string;
    date: string;
    debut: string;
    fin: string;
    salle: string;
    effectif: number;
    surveillants: string;
    consignes: string;
  }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    student: { findUnique: vi.fn(async () => etat.student) },
    configurationEtablissement: {
      findUnique: vi.fn(async () => (etat.document ? { document: etat.document } : null)),
    },
    affectationCentrale: { findMany: vi.fn(async () => etat.affectations) },
    surveillanceCentrale: { findMany: vi.fn(async () => etat.surveillances) },
    seanceDoctorant: { findMany: vi.fn(async () => etat.seances) },
  },
}));

import { invalidate } from "@/lib/cache";
import { setCalendrierActif, type CalendrierPedagogique } from "@/lib/calendrier";
import { optionsAccueilPour } from "@/lib/options-accueil";
import { getCentralClient } from "@/features/doctorant/server/central-client";
import { getSeancesMoi } from "@/features/doctorant/server/moi";

const CALENDRIER_TEST: CalendrierPedagogique = {
  semestreDebut: "2026-10-05",
  nombreSemaines: 16,
  semaineCourante: 11,
  dateReference: "2026-12-17",
};

const CONFIG = {
  profilEtablissement: "UNIVERSITE_LMD",
  extra: {
    optionsAccueil: {
      defaut: { annee: "2026/2027", semestre: "Semestre 1" },
      parMatricule: {
        ETU2200035: { annee: "2026/2027", semestre: "Semestre 3" },
        ETU9999999: { annee: "2030/2031", semestre: "Semestre 9" },
      },
    },
  },
};

const g = globalThis as unknown as { __uconnectCentralClient?: unknown };

describe("4.2 — options d'accueil en base", () => {
  beforeEach(() => {
    etat.student = null;
    etat.document = null;
    etat.affectations = [];
    etat.seances = [];
    etat.surveillances = [];
    delete process.env.CENTRAL_CLIENT;
    delete g.__uconnectCentralClient;
    invalidate("brand");
  });

  it("lit les options dans la configuration (valeur par matricule, puis défaut)", async () => {
    etat.document = CONFIG;
    etat.student = { studentNumber: "ETU9999999" };
    expect(await getCentralClient().getOptions("etu1")).toEqual({
      annee: "2030/2031",
      semestre: "Semestre 9",
    });
    etat.student = { studentNumber: "INCONNU" };
    expect(await getCentralClient().getOptions("etu2")).toEqual({
      annee: "2026/2027",
      semestre: "Semestre 1",
    });
  });

  it("sans configuration en base, n'invente aucune option d'accueil", async () => {
    etat.document = null;
    etat.student = { studentNumber: "ETU2200035" };
    expect(await getCentralClient().getOptions("etu1")).toEqual({
      annee: null,
      semestre: null,
    });
    expect(optionsAccueilPour(null, "ETU2200035")).toEqual({
      annee: null,
      semestre: null,
    });
  });
});

describe("4.2 — séances doctorant en base", () => {
  beforeEach(() => {
    etat.affectations = [];
    etat.seances = [];
    etat.surveillances = [];
    setCalendrierActif(CALENDRIER_TEST);
    delete process.env.CENTRAL_CLIENT;
    delete g.__uconnectCentralClient;
  });

  it("affiche les séances lues en base, pas des séances codées en dur", async () => {
    etat.affectations = [
      {
        id: "aff_1",
        studentId: "etu1",
        ue: "UE-TEST",
        ueTitre: "UE de test",
        type: "TP",
        groupes: JSON.stringify(["7"]),
        responsableId: "ens1",
        responsableNom: "Enseignant",
        du: "2026-09-14",
        au: "2027-01-30",
        statut: "active",
      },
    ];
    etat.seances = [
      {
        id: "sea_test_1",
        affectationId: "aff_1",
        ordre: 1,
        jour: "mardi",
        debut: "09:00",
        fin: "11:00",
        salle: "Salle Z",
        groupe: null,
      },
    ];
    const seances = await getSeancesMoi({ id: "etu1" } as never);
    expect(seances).toEqual([
      {
        id: "sea_test_1",
        ue: "UE-TEST",
        ueTitre: "UE de test",
        role: "charge_tp",
        roleLabel: "Chargé de TP",
        jour: "Mardi",
        debut: "09:00",
        fin: "11:00",
        salle: "Salle Z",
        groupe: "7",
      },
    ]);
    expect(seances.some((s) => s.salle === "Labo info 2")).toBe(false);
  });

  it("aucune séance en base : aucune séance inventée pour l'affectation", async () => {
    etat.affectations = [
      {
        id: "aff_2",
        studentId: "etu1",
        ue: "UE-TEST",
        ueTitre: "UE de test",
        type: "TD",
        groupes: JSON.stringify(["A"]),
        responsableId: "ens1",
        responsableNom: "Enseignant",
        du: "2026-09-14",
        au: "2027-01-30",
        statut: "active",
      },
    ];
    etat.seances = [];
    const seances = await getSeancesMoi({ id: "etu1" } as never);
    expect(seances).toEqual([]);
  });
});
