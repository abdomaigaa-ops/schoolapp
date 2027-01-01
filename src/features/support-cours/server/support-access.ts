import "server-only";
import { db } from "@/lib/db";
import { getAffectationsMoi } from "@/features/doctorant/server/moi";

/**
 * Contrôle d'accès aux fichiers de support de cours, sans lecture du contenu.
 * Utilisé par les routes de téléchargement en mode http pour que le web
 * vérifie lui-même les droits avant de relayer le contenu central.
 */

class SupportAccessError extends Error {
  status = 404;
  constructor() {
    super("Élément introuvable");
  }
}

function refus(): SupportAccessError {
  return new SupportAccessError();
}

export async function assertFileForStudentAccess(studentId: string, fileId: string): Promise<void> {
  const student = await db.student.findUnique({ where: { id: studentId }, select: { group: true } });
  if (!student) throw refus();
  const file = await db.supportItem.findUnique({
    where: { id: fileId },
    select: { id: true, courseId: true, kind: true },
  });
  if (!file || file.kind !== "FILE") throw refus();
  const now = new Date();
  const assignments = await db.teachingAssignment.findMany({
    where: {
      courseId: file.courseId,
      groupCode: student.group,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    select: { id: true },
  });
  if (assignments.length === 0) throw refus();
}

export async function assertFileForTeacherAccess(teacherId: string, fileId: string): Promise<void> {
  const file = await db.supportItem.findUnique({
    where: { id: fileId },
    select: { id: true, courseId: true, kind: true },
  });
  if (!file || file.kind !== "FILE") throw refus();
  const now = new Date();
  const rows = await db.teachingAssignment.findMany({
    where: {
      teacherId,
      courseId: file.courseId,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    select: { permissionCodes: true },
  });
  let acces = false;
  for (const row of rows) {
    try {
      const parsed: unknown = JSON.parse(row.permissionCodes);
      if (Array.isArray(parsed) && parsed.includes("ASSIGNMENT_READ")) acces = true;
    } catch {
      // permissionCodes illisible : pas d'accès.
    }
  }
  if (!acces) {
    const slots = await db.scheduleSlot.findMany({
      where: { teacherId, courseId: file.courseId },
      select: { kind: true },
    });
    acces = slots.some((s) => {
      const k = s.kind.trim().toUpperCase();
      return k === "CM" || k === "TD" || k === "TP";
    });
  }
  if (!acces) throw refus();
}

export async function assertFileForDoctorantAccess(studentId: string, fileId: string): Promise<void> {
  const file = await db.supportItem.findUnique({
    where: { id: fileId },
    select: { id: true, courseId: true, kind: true },
  });
  if (!file || file.kind !== "FILE") throw refus();
  const affs = await getAffectationsMoi({ id: studentId });
  const activeUes = new Set(
    affs
      .filter((a) => a.statut === "active" || a.statut === "a_venir")
      .map((a) => a.ue.trim().toUpperCase()),
  );
  const course = await db.course.findUnique({ where: { id: file.courseId }, select: { code: true } });
  if (!course || !activeUes.has(course.code.trim().toUpperCase())) throw refus();
}
