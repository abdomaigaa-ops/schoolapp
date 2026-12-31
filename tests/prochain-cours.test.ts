import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  students: [] as { program: string; level: string }[],
  teacher: null as {
    faculte: string | null;
    departement: string | null;
    etablissement: string | null;
    affiliations?: string | null;
  } | null,
}));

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
    teacher: { findUnique: vi.fn(async () => m.teacher) },
  },
}));

import {
  setCalendrierActif,
  dateHeureDansFuseau,
  type CalendrierPedagogique,
} from "@/lib/calendrier";
import { setFuseauActif } from "@/lib/fuseau";
import { prochainCours, prochaineSeanceHebdomadaire } from "@/lib/prochain-cours";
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
  beforeEach(() => {
    setCalendrierActif(CALENDRIER);
    setFuseauActif(null);
  });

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
    setCalendrierActif({ ...CALENDRIER, dateReference: "2027-01-07", semaineCourante: 14 });
    // 7 janvier 2027 = jeudi de la semaine 15 si le semestre commence le 28/09.
    setCalendrierActif({ ...CALENDRIER, dateReference: "2026-09-28" });
    const premier = [
      { id: "s1-lundi", week: 1, day: 1, start: "08:00", end: "10:00" },
      { id: "s1-mardi", week: 1, day: 2, start: "08:00", end: "10:00" },
    ];
    expect(prochainCours(premier)?.id).toBe("s1-mardi");
  });
});

describe("prochain cours : heure du fuseau configuré (Africa/Niamey)", () => {
  beforeEach(() => {
    setCalendrierActif(CALENDRIER);
    setFuseauActif("Africa/Niamey");
  });

  it("convertit un instant UTC en date et heure du fuseau configuré (UTC+1)", () => {
    expect(dateHeureDansFuseau(new Date("2026-12-17T08:15:00Z"), "Africa/Niamey")).toEqual({
      date: "2026-12-17",
      minutes: 9 * 60 + 15,
    });
    // 23:30 UTC = 00:30 le lendemain à Niamey.
    expect(dateHeureDansFuseau(new Date("2026-12-17T23:30:00Z"), "Africa/Niamey")).toEqual({
      date: "2026-12-18",
      minutes: 30,
    });
    // Sans fuseau configuré, aucun calcul d'heure locale.
    expect(dateHeureDansFuseau(new Date("2026-12-17T08:15:00Z"), null)).toBeNull();
  });

  it("sans fuseau configuré ni instant fourni, la date de référence du calendrier suffit", () => {
    setFuseauActif(null);
    expect(prochainCours(seances)?.id).toBe("prochaine");
    // Avec un instant, le fuseau est obligatoire : rien n'est inventé.
    expect(prochainCours(seances, CALENDRIER, new Date("2026-12-17T08:45:00Z"))).toBeNull();
  });

  it("compare avec l'heure du fuseau configuré, pas avec l'heure UTC du serveur", () => {
    // 09:15 UTC = 10:15 à Niamey : le cours 08:00-10:00 est terminé.
    expect(prochainCours(seances, CALENDRIER, new Date("2026-12-17T09:15:00Z"))?.id).toBe("prochaine");
    // 08:45 UTC = 09:45 à Niamey : le cours 08:00-10:00 n'est pas terminé.
    expect(prochainCours(seances, CALENDRIER, new Date("2026-12-17T08:45:00Z"))?.id).toBe(
      "aujourdhui-finie",
    );
    // 23:30 UTC le 17 = 00:30 le 18 à Niamey : le jeudi est passé, on passe au lundi.
    expect(prochainCours(seances, CALENDRIER, new Date("2026-12-17T23:30:00Z"))?.id).toBe("plus-tard");
  });

  it("séances hebdomadaires du doctorant : heure du Niger aussi", () => {
    const hebdo = [
      { id: "lundi", jour: "Lundi", debut: "08:00", fin: "10:00" },
      { id: "jeudi", jour: "Jeudi", debut: "10:00", fin: "12:00" },
    ];
    // Référence par défaut : jeudi 17 décembre midi → TD du jeudi fini → lundi 21.
    const apresMidi = prochaineSeanceHebdomadaire(hebdo, CALENDRIER);
    expect(apresMidi?.id).toBe("lundi");
    expect(apresMidi?.date).toBe("2026-12-21");
    // 11:15 UTC = 12:15 à Niamey : TD du jeudi (10:00-12:00) fini → lundi 21.
    // (En UTC, 11:15 < 12:00 aurait gardé le jeudi.)
    expect(prochaineSeanceHebdomadaire(hebdo, CALENDRIER, new Date("2026-12-17T11:15:00Z"))?.id).toBe(
      "lundi",
    );
    // 08:45 UTC = 09:45 à Niamey : TD du jeudi en cours → jeudi 17.
    const enCours = prochaineSeanceHebdomadaire(hebdo, CALENDRIER, new Date("2026-12-17T08:45:00Z"));
    expect(enCours?.id).toBe("jeudi");
    expect(enCours?.date).toBe("2026-12-17");
    // 23:30 UTC le jeudi = 00:30 le vendredi à Niamey → jeudi passé → lundi 21.
    const vendredi = prochaineSeanceHebdomadaire(hebdo, CALENDRIER, new Date("2026-12-17T23:30:00Z"));
    expect(vendredi?.id).toBe("lundi");
    expect(vendredi?.date).toBe("2026-12-21");
  });
});

describe("faculté de l'enseignant", () => {
  beforeEach(() => {
    process.env.PROFIL_ETABLISSEMENT = "UNIVERSITE_LMD";
    delete process.env.BRAND_CONFIG_JSON;
    setCalendrierActif(null);
    m.teacher = null;
    m.students = [];
  });

  it("vient des champs centraux de l'enseignant, pas d'une constante", async () => {
    m.teacher = { faculte: "FAC", departement: "Département de mathématiques", etablissement: null };
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.faculte).toBe("FAC");
    expect(aff.departement).toBe("Département de mathématiques");
    expect(aff.label).toBe("FAC • Département de mathématiques");
  });

  it("ne déduit plus la faculté depuis les étudiants : champ central absent = vide", async () => {
    m.students = [{ program: "FAC — Licence 2 MPI", level: "Licence 2" }];
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.faculte).toBeNull();
    expect(aff.departement).toBeNull();
    expect(aff.label).toBeNull();
  });

  it("reste vide sans donnée centrale (aucun « FAST » ni département inventé)", async () => {
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.faculte).toBeNull();
    expect(aff.departement).toBeNull();
    expect(aff.label).toBeNull();
  });

  it("lit les affiliations reçues du central (facultyLabel, departmentLabel)", async () => {
    m.teacher = {
      faculte: null,
      departement: null,
      etablissement: null,
      affiliations: JSON.stringify([
        {
          facultyId: "fac-1",
          facultyLabel: "Faculté des Sciences",
          departmentId: "dep-1",
          departmentLabel: "Département de mathématiques",
        },
        {
          facultyId: "fac-2",
          facultyLabel: "Faculté des Lettres",
          departmentId: "dep-2",
          departmentLabel: "Département de physique",
        },
      ]),
    };
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.faculte).toBe("Faculté des Sciences • Faculté des Lettres");
    expect(aff.departements).toEqual(["Département de mathématiques", "Département de physique"]);
    expect(aff.label).toBe(
      "Faculté des Sciences • Faculté des Lettres • Département de mathématiques • Département de physique",
    );
  });

  it("affiliations vides ou illisibles : aucun rattachement affiché", async () => {
    m.teacher = { faculte: null, departement: null, etablissement: null, affiliations: "[]" };
    const aff = await getTeacherAffiliation("ens1", "UNIVERSITE_LMD");
    expect(aff.label).toBeNull();
  });
});
