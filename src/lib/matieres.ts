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

/** Les deux semestres d'un niveau (« Licence 2 » → S3 et S4). */
export function semestresDuNiveau(level: string): string[] {
  const m = /(licence|master|doctorat)\s*(\d+)/i.exec(level ?? "");
  if (!m) return [];
  const n = Number(m[2]);
  if (!Number.isFinite(n) || n < 1 || n > 5) return [];
  return [`S${2 * n - 1}`, `S${2 * n}`];
}

/** Année scolaire en cours (« 2026/2027 » de septembre à août). */
export function anneeScolaireEnCours(date: Date = new Date()): string {
  const y = date.getFullYear();
  const debut = date.getMonth() >= 8 ? y : y - 1;
  return `${debut}/${debut + 1}`;
}

export type MatiereInscrite = { id: string; code: string; title: string; credits: number };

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
      coefficient: 1,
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

/** Matières (cours) inscrites à un semestre d'une année. */
export async function matieresInscrites(year: string, semester: string): Promise<MatiereInscrite[]> {
  return db.course.findMany({
    where: { year, semester },
    orderBy: { code: "asc" },
    select: { id: true, code: true, title: true, credits: true },
  });
}
