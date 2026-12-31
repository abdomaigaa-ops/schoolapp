import { db } from "@/lib/db";
import type { ProfilEtablissement } from "@/lib/vocabulaire";

const STUDENT_LIST_PERMISSION = "STUDENT_LIST_READ";

function hasPermission(raw: string, permission: string): boolean {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.includes(permission);
  } catch {
    return false;
  }
}

export async function getTeacherAssignments(teacherId: string) {
  const now = new Date();
  const assignments = await db.teachingAssignment.findMany({
    where: {
      teacherId,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    include: {
      course: { select: { code: true, title: true, year: true, semester: true } },
      semestreRef: { select: { code: true } },
    },
    orderBy: [{ academicYear: "desc" }, { semester: "asc" }, { course: { code: "asc" } }],
  });

  const groupCodes = [...new Set(assignments.map((item) => item.groupCode))];
  const students = groupCodes.length
    ? await db.student.findMany({
        where: { profilDonnees: "UNIVERSITE_LMD", enrollmentStatus: "INSCRIT", group: { in: groupCodes } },
        select: { group: true },
      })
    : [];
  const counts = new Map<string, number>();
  for (const student of students) counts.set(student.group, (counts.get(student.group) ?? 0) + 1);

  return assignments
    .filter((item) => hasPermission(item.permissionCodes, "ASSIGNMENT_READ"))
    .map((item) => ({ ...item, studentCount: counts.get(item.groupCode) ?? 0 }));
}

export async function getTeacherAssignmentStudents(teacherId: string, assignmentId: string) {
  const now = new Date();
  const assignment = await db.teachingAssignment.findFirst({
    where: {
      id: assignmentId,
      teacherId,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    include: { course: { select: { code: true, title: true, year: true, semester: true } } },
  });

  if (!assignment || !hasPermission(assignment.permissionCodes, STUDENT_LIST_PERMISSION)) return null;

  const students = await db.student.findMany({
    where: {
      profilDonnees: "UNIVERSITE_LMD",
      enrollmentStatus: "INSCRIT",
      group: assignment.groupCode,
    },
    select: { id: true, studentNumber: true, firstName: true, lastName: true, program: true, level: true, group: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  return { assignment, students };
}

type BrandStructureLike = {
  faculteCode?: string;
  faculteNom?: string;
  parcoursCode?: string;
  parcoursLibelle?: string;
  niveauCode?: string;
  niveauLibelle?: string;
  departementCode?: string;
  departementLibelle?: string;
};

export type TeacherAffiliation = {
  faculte: string | null;
  departement: string | null;
  departements: string[];
  departementLibelles: string[];
  label: string | null;
};

type AffiliationCentrale = {
  facultyId?: unknown;
  facultyLabel?: unknown;
  departmentId?: unknown;
  departmentLabel?: unknown;
};

/**
 * Lit la liste centrale des affiliations. Retourne null si le champ est
 * absent, vide ou illisible (aucun rattachement n'est alors déduit).
 */
function lireAffiliations(raw: string | null | undefined): { facultes: string[]; departements: string[] } | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const facultes: string[] = [];
    const departements: string[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const a = item as AffiliationCentrale;
      const facultyLabel = typeof a.facultyLabel === "string" ? a.facultyLabel.trim() : "";
      const departmentLabel = typeof a.departmentLabel === "string" ? a.departmentLabel.trim() : "";
      if (facultyLabel && !facultes.includes(facultyLabel)) facultes.push(facultyLabel);
      if (departmentLabel && !departements.includes(departmentLabel)) departements.push(departmentLabel);
    }
    if (facultes.length === 0 && departements.length === 0) return null;
    return { facultes, departements };
  } catch {
    return null;
  }
}

/**
 * Rattachement affiche sous « Espace enseignant » dans le menu et sur
 * l'accueil : faculte puis departement(s) de l'enseignant.
 * Ex. « FAST • Département de mathématiques ».
 * Aucun niveau etudiant (« Licence 2 ») ni parcours (« MPI ») : un
 * enseignant appartient a une faculte et a un departement.
 *
 * Seuls les champs centraux de l'enseignant (Teacher.faculte,
 * Teacher.departement, alimentes par la synchronisation « enseignant »)
 * et la configuration de marque (extra.structure), quand elle est fournie,
 * font foi. Aucune deduction depuis les etudiants, les affectations ou les
 * codes de cours (ENS-PROFIL). Aucun libelle n'est ecrit en dur.
 * Renvoie des champs null si rien n'est connu (non configure) : les lignes
 * ne s'affichent alors pas, sans casser l'ecran.
 */
export async function getTeacherAffiliation(
  teacherId: string,
  profil: ProfilEtablissement,
  brandStructure?: BrandStructureLike | null,
): Promise<TeacherAffiliation> {
  const vide: TeacherAffiliation = { faculte: null, departement: null, departements: [], departementLibelles: [], label: null };
  void profil;
  try {
    const cfg = brandStructure ?? undefined;
    const teacher = await db.teacher.findUnique({
      where: { id: teacherId },
      select: { faculte: true, departement: true, etablissement: true, affiliations: true },
    });

    // Affiliations institutionnelles reçues du central : liste de
    // { facultyId, facultyLabel, departmentId, departmentLabel }. Elles font
    // foi quand elles sont fournies ; sans donnée, rien n'est affiché.
    const affiliations = lireAffiliations(teacher?.affiliations);
    if (affiliations) {
      const fac = affiliations.facultes;
      const dep = affiliations.departements;
      return {
        faculte: fac.length ? fac.join(" • ") : null,
        departement: dep.length ? dep.join(", ") : null,
        departements: dep,
        departementLibelles: [...dep],
        label: [...fac, ...dep].join(" • ") || null,
      };
    }

    const departementLabels: string[] = [];
    const departementNoms: string[] = [];
    const departementCentral = teacher?.departement?.trim() || null;
    if (cfg?.departementLibelle) {
      departementLabels.push(cfg.departementLibelle);
      departementNoms.push(cfg.departementLibelle.replace(/^Département\s+(d'|de\s+)/i, ""));
    } else if (departementCentral) {
      departementLabels.push(departementCentral);
      departementNoms.push(departementCentral);
    }

    // Faculté : champ central de l'enseignant ou configuration, jamais déduite
    // des étudiants, des affectations ou des codes de cours.
    const faculte: string | null = cfg?.faculteCode ?? teacher?.faculte?.trim() ?? null;

    const label = [faculte, ...departementLabels].filter(Boolean).join(" • ") || null;
    return {
      faculte,
      departement: departementNoms.length ? departementNoms.join(", ") : null,
      departements: departementNoms,
      departementLibelles: [...departementLabels],
      label,
    };
  } catch {
    return vide;
  }
}

/** Ligne de rattachement pour le menu : delegue a getTeacherAffiliation. */
export async function getTeacherAffiliationLabel(
  teacherId: string,
  profil: ProfilEtablissement,
  brandStructure?: BrandStructureLike | null,
): Promise<string | null> {
  return (await getTeacherAffiliation(teacherId, profil, brandStructure)).label;
}
