import { beforeEach, describe, expect, it, vi } from "vitest";

const etat = vi.hoisted(() => ({
  inscriptions: [] as unknown[],
  ecues: [] as unknown[],
  evaluations: [] as unknown[],
  courses: [] as unknown[],
  student: null as { group: string } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    inscriptionAnnuelle: { findMany: vi.fn(async () => etat.inscriptions) },
    eCUE: { findMany: vi.fn(async () => etat.ecues) },
    evaluationCentrale: { findMany: vi.fn(async () => etat.evaluations) },
    course: { findMany: vi.fn(async () => etat.courses) },
    student: { findUnique: vi.fn(async () => etat.student) },
  },
}));

import { adapter } from "@/lib/adapter";
import { libellePeriode } from "@/lib/periode";
import { optionsAccueilPour } from "@/lib/options-accueil";
import {
  inscriptionsEtudiant,
  lignesNotesEtudiant,
  matieresInscritesPourEtudiant,
} from "@/lib/matieres";
import { getEtudiantsRegistreSurveillance } from "@/features/surveillances/server/registre";
import { modulesAffichage, REGLES_UNIVERSITE_LMD } from "@/lib/modules";
import { periodeCouranteEtudiant } from "@/lib/inscription-courante";
import { codeFeuilleEvaluation } from "@/lib/code-feuille";

function inscription(id: string, formationCode: string, semestreCode: string) {
  return {
    idCentral: id,
    statut: "Active",
    annee: { code: "2026/2027" },
    formation: { code: formationCode, libelle: `Formation ${formationCode}` },
    niveau: {
      code: `${formationCode}-N2`,
      libelle: "Niveau 2",
      semestres: [
        {
          ordre: 1,
          semestre: {
            idCentral: `${formationCode}-${semestreCode}`,
            code: semestreCode,
            libelle: `Semestre ${semestreCode}`,
            ordre: 1,
          },
        },
      ],
    },
    groupeTd: { code: `${formationCode}-TD1` },
    groupeTp: { code: `${formationCode}-TP1` },
  };
}

beforeEach(() => {
  etat.inscriptions = [];
  etat.ecues = [];
  etat.evaluations = [];
  etat.courses = [];
  etat.student = null;
});

describe("Phase 4 — notes étudiant par inscription centrale", () => {
  it("deux formations partageant année et semestre : seules les matières de l'inscription sont rendues", async () => {
    etat.inscriptions = [inscription("insc-a", "FORM-A", "S3")];
    etat.ecues = [
      {
        idCentral: "ecue-a1",
        code: "MATH3011",
        libelle: "Algèbre",
        credits: "2.5",
        coefficient: null,
        ue: { credits: "2.5", coefficient: null },
      },
    ];
    const [insc] = await inscriptionsEtudiant("stu-a");
    expect(insc.formationCode).toBe("FORM-A");
    expect(insc.semestres.map((s) => s.code)).toEqual(["S3"]);

    const matieres = await matieresInscritesPourEtudiant("stu-a", "2026/2027", "S3");
    expect(matieres).toEqual([
      { id: "ecue-a1", code: "MATH3011", title: "Algèbre", credits: 2.5, coefficient: null },
    ]);
  });

  it("matière sans note : la ligne existe avec crédits décimaux et coefficient absent (null)", async () => {
    const lignes = lignesNotesEtudiant({
      grades: [],
      matieres: [
        { id: "ecue-a1", code: "MATH3011", title: "Algèbre", credits: 2.5, coefficient: null },
      ],
      exigences: new Map(),
      year: "2026/2027",
      semester: "S3",
    });
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({
      courseCode: "MATH3011",
      credits: 2.5,
      coefficient: null,
      final: null,
      status: "ATTENTE",
    });
  });

  it("aucun coefficient ni crédit : la moyenne du module n'est pas inventée", () => {
    const modules = modulesAffichage(
      [
        {
          id: "g1",
          courseCode: "MATH3011",
          courseTitle: "Algèbre",
          cc: null,
          tp: null,
          value: 14,
          retake: null,
          jury: null,
          final: 14,
          coefficient: null,
          credits: null,
          semester: "S3",
          published: true,
        },
      ],
      REGLES_UNIVERSITE_LMD,
    );
    expect(modules).toHaveLength(1);
    expect(modules[0].credits).toBeNull();
    expect(modules[0].note.finale).toBeNull();
  });

  it("getCourses lit les matières inscrites, sans aucun résultat ni note", async () => {
    etat.inscriptions = [inscription("insc-a", "FORM-A", "S3")];
    etat.ecues = [
      {
        idCentral: "ecue-a1",
        code: "MATH3011",
        libelle: "Algèbre",
        description: null,
        credits: "3.5",
        ue: { semestre: { code: "S3" } },
        affectations: [{ teacher: { firstName: "Awa", lastName: "Diallo" } }],
      },
    ];
    const courses = await adapter.getCourses("stu-a", "2026/2027");
    expect(courses).toEqual([
      {
        id: "ecue-a1",
        code: "MATH3011",
        title: "Algèbre",
        teacher: "Awa Diallo",
        credits: 3.5,
        semester: "S3",
        year: "2026/2027",
        description: "",
        resources: [],
      },
    ]);
  });

  it("sans inscription centrale : matières du groupe de l'étudiant, pas une année/semestre seule", async () => {
    etat.inscriptions = [];
    etat.student = { group: "MPI-2" };
    etat.courses = [
      { id: "c1", code: "MAT3011", title: "Algèbre", credits: 4 },
    ];
    const matieres = await matieresInscritesPourEtudiant("stu-a", "2026/2027", "S3");
    expect(matieres).toEqual([
      { id: "c1", code: "MAT3011", title: "Algèbre", credits: 4, coefficient: null },
    ]);
  });
});

describe("Phase 4 — période courante et code de feuille sans valeur en dur", () => {
  it("période courante lue sur l'inscription centrale", async () => {
    etat.inscriptions = [inscription("insc-a", "FORM-A", "S3")];
    expect(await periodeCouranteEtudiant("stu-a")).toEqual({
      year: "2026/2027",
      semester: "S3",
    });
  });

  it("sans inscription : aucune année ni semestre inventés", async () => {
    etat.inscriptions = [];
    expect(await periodeCouranteEtudiant("stu-a")).toEqual({ year: "", semester: "" });
  });

  it("code de feuille construit depuis l'année et le semestre centraux", () => {
    expect(
      codeFeuilleEvaluation({ ue: "MAT-3011", type: "TP", annee: "2026/2027", semestre: "S1" }),
    ).toBe("MAT3011-TP-2026S1");
    expect(codeFeuilleEvaluation({ ue: "MAT-3011", type: "TP", annee: null, semestre: null })).toBe(
      "MAT3011-TP",
    );
  });
});

describe("Phase 4 — enseignant et doctorant", () => {
  it("en-têtes d'année et de semestre dynamiques depuis les évaluations reçues", () => {
    expect(libellePeriode([null, undefined, "  "])).toBe("—");
    expect(libellePeriode(["2026/2027", "2026/2027"])).toBe("2026/2027");
    expect(libellePeriode(["Semestre 3", null])).toBe("Semestre 3");
  });

  it("options d'accueil : valeurs centrales uniquement, rien d'inventé", () => {
    expect(optionsAccueilPour(null, "ETU1")).toEqual({ annee: null, semestre: null });
    expect(
      optionsAccueilPour(
        {
          defaut: { annee: "2026/2027", semestre: "Semestre 1" },
          parMatricule: { ETU1: { annee: "2027/2028", semestre: "Semestre 5" } },
        },
        "ETU1",
      ),
    ).toEqual({ annee: "2027/2028", semestre: "Semestre 5" });
  });

  it("registre d'appel : étudiants de l'évaluation liée à l'UE de la surveillance", async () => {
    etat.evaluations = [
      {
        id: "eval-tp-reelle",
        etudiants: "[]",
        etudiantsInscrits: [
          {
            student: { id: "stu-1", studentNumber: "ETU2400001", lastName: "Diallo", firstName: "Awa" },
          },
        ],
      },
    ];
    const registre = await getEtudiantsRegistreSurveillance({ ue: "UE-SURV" });
    expect(registre).toEqual([
      { id: "stu-1", matricule: "ETU2400001", nom: "Diallo", prenom: "Awa" },
    ]);
  });

  it("registre d'appel : aucune évaluation ne signifie aucun étudiant inventé", async () => {
    etat.evaluations = [];
    expect(await getEtudiantsRegistreSurveillance({ ue: "UE-SURV" })).toEqual([]);
  });
});
