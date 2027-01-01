import "server-only";
import { db } from "@/lib/db";

/** Service de domaine « documents » : demande, périodes et PDF de l'étudiant. */

export async function getPeriodeDocumentsEtudiant(studentId: string) {
  return db.grade.findMany({
    where: { studentId },
    select: { year: true, semester: true },
    distinct: ["year", "semester"],
  });
}

export async function getDemandesDocumentEtudiant(studentId: string) {
  return db.documentRequest.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
  });
}

export type AccesDocumentPdf =
  | { status: "OK"; request: NonNullable<Awaited<ReturnType<typeof db.documentRequest.findUnique>>>; student: NonNullable<Awaited<ReturnType<typeof db.student.findUnique>>> }
  | { status: "NOT_FOUND" }
  | { status: "NOT_READY" };

/**
 * Prépare le PDF d'un document : vérifie la propriété (l'étudiant de session
 * doit être le demandeur), fige la date de délivrance et journalise le
 * téléchargement.
 */
export async function preparerDocumentPdfEtudiant(studentId: string, id: string): Promise<AccesDocumentPdf> {
  const request = await db.documentRequest.findUnique({ where: { id } });
  if (!request || request.studentId !== studentId) return { status: "NOT_FOUND" };
  if (request.status !== "DISPONIBLE") return { status: "NOT_READY" };

  // Date de délivrance d'origine : figée à la première émission, jamais modifiée.
  if (!request.deliveredAt) {
    const origin = request.processedAt ?? request.createdAt;
    await db.documentRequest.update({
      where: { id: request.id },
      data: { deliveredAt: origin, processedAt: request.processedAt ?? origin },
    });
    request.deliveredAt = origin;
  }

  // Journal du téléchargement : étudiant, document, date.
  await db.documentDownload.create({ data: { requestId: request.id, studentId } });

  const student = await db.student.findUnique({ where: { id: studentId } });
  if (!student) return { status: "NOT_FOUND" };
  return { status: "OK", request, student };
}
