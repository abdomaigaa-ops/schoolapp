import "server-only";
import { db } from "@/lib/db";
import { deposerJustificatifLmd } from "@/lib/absences-lmd-traitement";

/** Service de domaine « absences » : données LMD de l'étudiant et dépôt de justificatif. */
export async function getAbsencesLmdEtudiant(studentId: string) {
  const [compteurs, absences] = await Promise.all([
    db.compteurAbsence.findMany({ where: { studentId } }),
    db.absence.findMany({ where: { studentId, annule: false }, orderBy: { date: "desc" } }),
  ]);
  return { compteurs, absences };
}

export async function deposerJustificatifLmdEtudiant(
  args: Parameters<typeof deposerJustificatifLmd>[1],
): Promise<{ ok: boolean; status: number; error?: string }> {
  return deposerJustificatifLmd(db, args);
}
