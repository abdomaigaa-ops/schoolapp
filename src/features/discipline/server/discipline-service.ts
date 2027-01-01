import "server-only";
import { db } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

/**
 * Service de domaine « discipline » : convocations et sanctions d'un étudiant.
 * La propriété est vérifiée ici : la ligne n'est retournée que si elle
 * appartient à l'étudiant authentifié.
 */

export type ConvocationEtudiant = NonNullable<Awaited<ReturnType<typeof findConvocation>>>;
export type SanctionEtudiant = NonNullable<Awaited<ReturnType<typeof findSanction>>>;

async function findConvocation(id: string) {
  return db.convocation.findUnique({ where: { id } });
}

async function findSanction(id: string) {
  return db.sanction.findUnique({ where: { id } });
}

export async function getConvocationEtudiant(id: string, studentId: string): Promise<ConvocationEtudiant | null> {
  const conv = await findConvocation(id);
  if (!conv || conv.studentId !== studentId) return null;
  return conv;
}

export async function getSanctionEtudiant(id: string, studentId: string): Promise<SanctionEtudiant | null> {
  const sanction = await findSanction(id);
  if (!sanction || sanction.studentId !== studentId) return null;
  return sanction;
}

/**
 * Crée la convocation automatique d'un étudiant au seuil d'absences non
 * justifiées, si elle n'existe pas déjà, et notifie l'étudiant.
 */
export async function assurerConvocationAutoEtudiant(
  studentId: string,
  nonJustified: number,
  threshold: number,
): Promise<void> {
  const existing = await db.convocation.findFirst({
    where: { studentId, autoFromAbsences: true },
  });
  if (existing) return;
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 7);
  date.setUTCHours(10, 0, 0, 0);
  const deadline = new Date(date);
  deadline.setUTCDate(deadline.getUTCDate() - 2);
  await db.convocation.create({
    data: {
      studentId,
      date,
      location: "Salle du conseil, bloc A",
      object: "Conseil de discipline",
      reference: `CONV-${100 + Math.floor(Math.random() * 900)}`,
      status: "Programmée",
      origin: `seuil d'absences atteint (${nonJustified} / ${threshold})`,
      convenedBy: "Scolarité",
      notifiedAt: new Date(),
      deadline,
      autoFromAbsences: true,
    },
  });
  await createNotification({
    studentId,
    type: "CONVOCATION",
    title: "Convocation créée",
    body: "Vous êtes convoqué(e) au conseil de discipline.",
    link: "/sanctions",
    important: true,
    dedupeKey: `convocation-auto:${studentId}`,
  });
}

export async function getIdentiteEtudiant(studentId: string) {
  return db.student.findUnique({
    where: { id: studentId },
    select: { firstName: true, lastName: true, studentNumber: true, program: true },
  });
}
