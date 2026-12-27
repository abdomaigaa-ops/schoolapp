import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ students: [] as { program: string; level: string }[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    teachingAssignment: {
      findMany: vi.fn(async () => [
        {
          id: "a1",
          groupCode: "G1",
          permissionCodes: JSON.stringify(["ASSIGNMENT_READ"]),
          course: { code: "MAT301" },
        },
      ]),
    },
    student: { findMany: vi.fn(async () => m.students) },
  },
}));

import { setCalendrierActif, CALENDRIER_DEFAUT, type CalendrierPedagogique } from "@/lib/calendrier";
import { prochainCours } from "@/lib/prochain-cours";
import { getTeacherAffiliation } from "@/lib/teacher-assignments";

const CALENDRIER: CalendrierPedagogique = {
  semestreDebut: "2026-09-28",
  nombreSemaines: 14,
  semaineCourante: 12,
  dateReference: "2026-12-17", // jeudi, midi
};

const seances = [
  { id: "passee", week: 1, day: 1, start: "08:00", end: "10:00", cancelled: false },
  { id: "aujourdhui-finie", week: 12, day: 4, start: "08:00", end: "10:00", cancelled: false },
  { id: "annulee", week: 12, day: 4, start: "14:00", end: "16:00", cancelled: true },
  { id: "prochaine", week: 12, day: 4, start: "14:00", end: "16:00", cancelled: false },
  { id: "plus-tard", week: 13, day: 1, start: "08:00", end: "10:00", cancelled: false },
];

describe("prochain cours", () => {
  beforeEach(() => setCalendrierActif(CALENDRIER));

  it("ignore les cours passés, terminés et annulés", () => {
    expect(prochainCours(seances)?.id).toBe("prochaine");
  });

  it("choisit le jour suivant quand la journée est finie", () => {
    setCalendrierActif({ ...CALENDRIER, dateReference: "2026-12-17" });
    const finDeJournee = [
      { id: "fini", week: 12, day: 4, start: "08:00", end: "10:00" },
      { id: "demain", week: 12, day: 5, start: "08:00", end: "10:00" },
    ];
    expect(prochainCours(finDeJournee)?.id).toBe("demain");
  });

  it("ne renvoie rien si tous les cours sont passés ou annulés", () => {
    setCalendrierActif({ ...CALENDRIER, dateReference: "2027-01-10" });
    expect(prochainCours(seances)).toBeNull();
  });

  it("utilise le calendrier actif (un autre semestre décale les dates)", () => {
    setCalendrierActif({ ...CALENDRIER, dateReference: "2026-09-28" });
    const premier = [
      { id: "s1-lundi", week: 1, day: 1, start: "08:00", end: "10:00" },
      { id: "s1-mardi", week: 1, day: 2, start: "08:00", end: "10:00" },
    ];
    expect(prochainCours(premier)?.id).toBe("s1-mardi");
  });
});

describe("faculté de l'enseignant", () => {
  beforeEach(() => {
    process.env.PROFIL_ETABLISSEMENT = "UNIVERSITE_LMD";
    delete process.env.BRAND_CONFIG_JSON;
    setCalendrierActif(CALENDRIER_DEFAUT);
  });

  it("vient des données des étudiants inscrits, pas d'une constante", async () => {
    m.students = [{ program: "FAC — Licence 2 MPI", level: "Licence 2" }];
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.faculte).toBe("FAC");
    expect(aff.label).toBe("FAC • Département de mathématiques");
  });

  it("reste vide sans étudiant rattaché (aucun « FAST » inventé)", async () => {
    m.students = [];
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.faculte).toBeNull();
  });
});
