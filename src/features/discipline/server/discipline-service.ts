import "server-only";
import { db } from "@/lib/db";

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

export async function getIdentiteEtudiant(studentId: string) {
  return db.student.findUnique({
    where: { id: studentId },
    select: { firstName: true, lastName: true, studentNumber: true, program: true },
  });
}
