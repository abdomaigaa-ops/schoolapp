import { db } from "./db";
import type { GradeView } from "./adapter";

/** Colonne de note visée par une évaluation : CC, TP ou examen (ordinaire). */
export type CreneauNote = "cc" | "tp" | "value";

export function creneauEvaluation(type: string, intitule: string): CreneauNote {
  if (type === "TP") return "tp";
  const t = intitule.toLowerCase();
  if (t.includes("contrôle continu") || t.includes("controle continu") || /\bcc\b/.test(t)) return "cc";
  if (t.includes("travaux pratiques") || /\btp\b/.test(t)) return "tp";
  return "value";
}

export type ExigencesMatiere = {
  /** La matière comporte un contrôle continu : sa note est exigée. */
  exigeCc: boolean;
  /** La matière comporte un TP : sa note est exigée. */
  exigeTp: boolean;
};

/**
 * Composantes exigées d'une matière, déduites des évaluations déclarées
 * (feuilles de l'enseignant et évaluations TP du doctorant).
 */
export async function exigencesParMatiere(codes: string[]): Promise<Map<string, ExigencesMatiere>> {
  const map = new Map<string, ExigencesMatiere>();
  const uniques = [...new Set(codes)];
  for (const c of uniques) map.set(c, { exigeCc: false, exigeTp: false });
  if (uniques.length === 0) return map;
  const evals = await db.evaluationCentrale.findMany({
    where: { ue: { in: uniques } },
    select: { ue: true, type: true, intitule: true },
  });
  for (const e of evals) {
    const ex = map.get(e.ue);
    if (!ex) continue;
    const creneau = creneauEvaluation(e.type, e.intitule);
    if (creneau === "cc") ex.exigeCc = true;
    if (creneau === "tp") ex.exigeTp = true;
  }
  return map;
}

export async function exigencesMatiere(code: string): Promise<ExigencesMatiere> {
  const map = await exigencesParMatiere([code]);
  return map.get(code) ?? { exigeCc: false, exigeTp: false };
}

function decimalOuNull(valeur: unknown): number | null {
  if (valeur === null || valeur === undefined) return null;
  const n = Number(valeur);
  return Number.isFinite(n) ? n : null;
}

export type MatiereInscrite = {
  id: string;
  code: string;
  title: string;
  /** Crédits centraux (décimaux). Null si le central ne les a pas fournis. */
  credits: number | null;
  /** Coefficient central. Null s'il n'est pas fourni : aucune valeur inventée. */
  coefficient: number | null;
};

/**
 * Lignes de notes de l'étudiant pour un semestre : une ligne par matière
 * inscrite, même sans note (la ligne vide affiche des tirets). Les notes
 * sans matière correspondante sont ajoutées à la fin.
 */
export function lignesNotesEtudiant(args: {
  grades: GradeView[];
  matieres: MatiereInscrite[];
  exigences: Map<string, ExigencesMatiere>;
  year: string;
  semester: string;
}): GradeView[] {
  const { grades, matieres, exigences, year, semester } = args;
  const parCode = new Map(grades.map((g) => [g.courseCode, g]));
  const lignes: GradeView[] = matieres.map((m) => {
    const ex = exigences.get(m.code) ?? { exigeCc: false, exigeTp: false };
    const g = parCode.get(m.code);
    if (g) return { ...g, ...ex };
    return {
      id: `vide:${m.id}`,
      courseCode: m.code,
      courseTitle: m.title,
      cc: null,
      tp: null,
      value: null,
      retake: null,
      jury: null,
      final: null,
      status: "ATTENTE",
      validationCode: null,
      coefficient: m.coefficient,
      credits: m.credits,
      semester,
      year,
      published: false,
      statutDefaillance: "NORMAL",
      motifDefaillance: null,
      sourceDefaillance: null,
      ...ex,
    };
  });
  const codes = new Set(matieres.map((m) => m.code));
  for (const g of grades) if (!codes.has(g.courseCode)) lignes.push(g);
  return lignes;
}

export type SemestreInscription = {
  idCentral: string;
  code: string;
  libelle: string;
  ordre: number | null;
};

export type InscriptionPedagogique = {
  idCentral: string;
  anneeCode: string;
  formationCode: string;
  formationLibelle: string;
  niveauCode: string;
  niveauLibelle: string;
  groupes: string[];
  semestres: SemestreInscription[];
};

/**
 * Inscriptions académiques de l'étudiant (source centrale). Une nouvelle
 * inscription n'écrase jamais les précédentes : l'historique est conservé.
 */
export async function inscriptionsEtudiant(studentId: string): Promise<InscriptionPedagogique[]> {
  const rows = await db.inscriptionAnnuelle.findMany({
    where: { studentId, annule: false },
    include: {
      formation: { select: { code: true, libelle: true } },
      annee: { select: { code: true } },
      niveau: {
        select: {
          code: true,
          libelle: true,
          semestres: {
            where: { annule: false, semestre: { annule: false } },
            select: {
              ordre: true,
              semestre: { select: { idCentral: true, code: true, libelle: true, ordre: true } },
            },
          },
        },
      },
      groupeTd: { select: { code: true } },
      groupeTp: { select: { code: true } },
    },
    orderBy: [{ annee: { code: "desc" } }, { idCentral: "asc" }],
  });
  return rows
    .filter((r) => r.statut !== "Annulee")
    .map((r) => {
      const vus = new Set<string>();
      const semestres: SemestreInscription[] = [];
      for (const lien of r.niveau.semestres) {
        const s = lien.semestre;
        if (vus.has(s.idCentral)) continue;
        vus.add(s.idCentral);
        semestres.push({
          idCentral: s.idCentral,
          code: s.code,
          libelle: s.libelle,
          ordre: s.ordre ?? lien.ordre ?? null,
        });
      }
      semestres.sort((a, b) => (a.ordre ?? Number.MAX_SAFE_INTEGER) - (b.ordre ?? Number.MAX_SAFE_INTEGER) || a.code.localeCompare(b.code));
      return {
        idCentral: r.idCentral,
        anneeCode: r.annee.code,
        formationCode: r.formation.code,
        formationLibelle: r.formation.libelle,
        niveauCode: r.niveau.code,
        niveauLibelle: r.niveau.libelle,
        groupes: [r.groupeTd?.code, r.groupeTp?.code].filter((x): x is string => Boolean(x)),
        semestres,
      };
    });
}

type EcueCentrale = {
  idCentral: string;
  code: string;
  libelle: string;
  credits: unknown;
  coefficient: unknown;
  ue: { credits: unknown; coefficient: unknown };
};

function matiereDepuisEcue(e: EcueCentrale): MatiereInscrite {
  return {
    id: e.idCentral,
    code: e.code,
    title: e.libelle,
    credits: decimalOuNull(e.credits ?? e.ue.credits),
    coefficient: decimalOuNull(e.coefficient ?? e.ue.coefficient),
  };
}

/** ECUE des UE d'un semestre central (lecture par relation, jamais par texte seul). */
async function matieresDuSemestreCentral(inscription: InscriptionPedagogique, semestreCode: string): Promise<MatiereInscrite[]> {
  const semestre = inscription.semestres.find((s) => s.code === semestreCode);
  if (!semestre) return [];
  const rows = await db.eCUE.findMany({
    where: { annule: false, ue: { annule: false, semestreId: semestre.idCentral } },
    include: { ue: { select: { credits: true, coefficient: true } } },
    orderBy: { code: "asc" },
  });
  return rows.map(matiereDepuisEcue);
}

/**
 * Matières inscrites d'un étudiant pour une année et un semestre :
 * - inscription annuelle centrale d'abord (formation, niveau, semestres et
 *   groupes de l'inscription) ;
 * - jeu de démonstration sans inscription : matières du groupe de l'étudiant
 *   (créneaux de son emploi du temps), jamais une simple année/semestre.
 */
export async function matieresInscritesPourEtudiant(
  studentId: string,
  year: string,
  semester: string,
): Promise<MatiereInscrite[]> {
  if (!year || !semester) return [];
  const inscriptions = await inscriptionsEtudiant(studentId);
  const deLAnnee = inscriptions.filter((i) => i.anneeCode === year);
  if (deLAnnee.length > 0) {
    const parCode = new Map<string, MatiereInscrite>();
    for (const inscription of deLAnnee) {
      for (const m of await matieresDuSemestreCentral(inscription, semester)) {
        if (!parCode.has(m.code)) parCode.set(m.code, m);
      }
    }
    return [...parCode.values()].sort((a, b) => a.code.localeCompare(b.code));
  }
  const student = await db.student.findUnique({ where: { id: studentId }, select: { group: true } });
  if (!student) return [];
  const rows = await db.course.findMany({
    where: {
      year,
      semester,
      annule: false,
      slots: { some: { group: student.group, year } },
    },
    orderBy: { code: "asc" },
    select: { id: true, code: true, title: true, credits: true },
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    credits: decimalOuNull(r.credits),
    coefficient: null,
  }));
}
