import "server-only";
import { db } from "@/lib/db";

/** Service de domaine « étudiants » : demandes de documents et justificatifs d'absence. */

export async function getEtudiantParId(id: string) {
  return db.student.findUnique({ where: { id } });
}

export async function getDemandesDocumentEnAttente(studentId: string, type: string) {
  return db.documentRequest.findMany({
    where: { studentId, type, status: "EN_ATTENTE" },
    select: {
      academicYear: true,
      scope: true,
      semesterCode: true,
      stageStart: true,
      stageEnd: true,
    },
  });
}

export async function referenceDocumentExiste(reference: string): Promise<boolean> {
  const clash = await db.documentRequest.findUnique({ where: { reference } });
  return Boolean(clash);
}

export async function creerDemandeDocument(data: {
  reference: string;
  studentId: string;
  type: string;
  period: string;
  academicYear: string;
  scope: string | null;
  semesterCode: string | null;
  stageStart: Date | null;
  stageEnd: Date | null;
  status: string;
  serialNumber: string | null;
  processedAt: Date | null;
  deliveredAt: Date | null;
}) {
  return db.documentRequest.create({ data });
}

export async function getAbsenceEtudiant(id: string, studentId: string) {
  const absence = await db.absence.findUnique({ where: { id } });
  if (!absence || absence.annule || absence.studentId !== studentId) return null;
  return absence;
}

export async function mettreAJourJustificatifAbsence(
  id: string,
  data: { pending: boolean; justified: boolean; reason: string | null },
): Promise<void> {
  await db.absence.update({ where: { id }, data });
}
