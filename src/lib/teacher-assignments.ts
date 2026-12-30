import { db } from "@/lib/db";
import { structureEtudiant } from "@/lib/structure";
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

/**
 * Departements derives du prefixe du code cours (MAT, PHY, CHM...).
 * Referentiel local temporaire : la plateforme centrale fournira le
 * vrai rattachement de l'enseignant, qui se branchera ici sans changer
 * l'affichage (ou via brand.extra.structure.departementLibelle).
 */
const DEPARTEMENTS_PAR_PREFIXE: Record<string, { nom: string; label: string }> = {
  MAT: { nom: "Mathématiques", label: "Département de mathématiques" },
  STA: { nom: "Mathématiques", label: "Département de mathématiques" },
  PHY: { nom: "Physique", label: "Département de physique" },
  CHM: { nom: "Chimie", label: "Département de chimie" },
  BIO: { nom: "Biologie", label: "Département de biologie" },
  INF: { nom: "Informatique", label: "Département d'informatique" },
  GEO: { nom: "Géologie", label: "Département de géologie" },
  ANG: { nom: "Anglais", label: "Département d'anglais" },
};

export type TeacherAffiliation = {
  faculte: string | null;
  departement: string | null;
  departements: string[];
  departementLibelles: string[];
  label: string | null;
};

/**
 * Rattachement affiche sous « Espace enseignant » dans le menu et sur
 * l'accueil : faculte puis departement(s) de l'enseignant.
 * Ex. « FAST • Département de mathématiques ».
 * Aucun niveau etudiant (« Licence 2 ») ni parcours (« MPI ») : un
 * enseignant appartient a une faculte et a un departement.
 *
 * Le modele enseignant ne porte aucun champ faculte/departement : la
 * faculte est lue depuis les groupes de ses affectations actives
 * (programmes des etudiants inscrits, meme derivation que l'etudiant)
 * et le departement depuis le code de ses cours affectes. La
 * configuration de marque (extra.structure), quand elle est fournie,
 * reste prioritaire. Aucun libelle d'enseignant n'est ecrit en dur.
 * Renvoie des champs null si rien n'est connu : les lignes ne
 * s'affichent alors pas, sans casser l'ecran.
 */
export async function getTeacherAffiliation(
  teacherId: string,
  profil: ProfilEtablissement,
  brandStructure?: BrandStructureLike | null,
): Promise<TeacherAffiliation> {
  const vide: TeacherAffiliation = { faculte: null, departement: null, departements: [], departementLibelles: [], label: null };
  try {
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
      include: { course: { select: { code: true } } },
      orderBy: [{ course: { code: "asc" } }],
    });
    const actifs = assignments.filter((item) => hasPermission(item.permissionCodes, "ASSIGNMENT_READ"));
    const cfg = brandStructure ?? undefined;

    const departementLabels: string[] = [];
    const departementNoms: string[] = [];
    for (const item of actifs) {
      const prefixe = (item.course.code.match(/^[A-Za-z]+/)?.[0] ?? "").toUpperCase();
      const dept = DEPARTEMENTS_PAR_PREFIXE[prefixe];
      if (dept && !departementLabels.includes(dept.label)) {
        departementLabels.push(dept.label);
        departementNoms.push(dept.nom);
      }
    }
    if (cfg?.departementLibelle) {
      departementLabels.length = 0;
      departementNoms.length = 0;
      departementLabels.push(cfg.departementLibelle);
      departementNoms.push(cfg.departementLibelle.replace(/^Département\s+(d'|de\s+)/i, ""));
    }

    let faculte: string | null = cfg?.faculteCode ?? null;
    if (!faculte) {
      const groupCodes = [...new Set(actifs.map((item) => item.groupCode))];
      if (groupCodes.length) {
        const students = await db.student.findMany({
          where: {
            profilDonnees: "UNIVERSITE_LMD",
            enrollmentStatus: "INSCRIT",
            group: { in: groupCodes },
          },
          select: { program: true, level: true },
        });
        for (const stu of students) {
          const code = structureEtudiant({ program: stu.program, level: stu.level }, profil, cfg as never).faculte.code;
          if (code) { faculte = code; break; }
        }
      }
    }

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
