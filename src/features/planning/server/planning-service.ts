import "server-only";
import { db } from "@/lib/db";
import { enqueuerSortant } from "@/features/synchronisation/server/sync-service";

/**
 * Service de domaine « planning » : seules lectures de la table ScheduleSlot
 * utilisées par les routes d'emploi du temps. Les appels passent par une
 * identité issue de la session (groupe de l'étudiant, identifiant enseignant).
 */

async function findSlots(where: { group: string; year: string } | { teacherId: string }) {
  return db.scheduleSlot.findMany({
    where,
    include: { course: { select: { code: true, title: true } } },
    orderBy: [{ week: "asc" }, { day: "asc" }, { start: "asc" }],
  });
}

export type WeekSlotRow = Awaited<ReturnType<typeof findSlots>>[number];

export async function getStudentWeekSlots(group: string, year: string): Promise<WeekSlotRow[]> {
  return findSlots({ group, year });
}

export async function getTeacherWeekSlots(teacherId: string): Promise<WeekSlotRow[]> {
  return findSlots({ teacherId });
}

/** Séance d'un enseignant (propriété vérifiée par l'identifiant du propriétaire). */
export async function getSlotEnseignant(slotId: string, teacherId: string) {
  return db.scheduleSlot.findFirst({ where: { id: slotId, teacherId } });
}

/** Étudiants LMD inscrits d'un groupe (liste blanche de l'appel). */
export async function getEtudiantsLmdInscritsGroupe(group: string) {
  return db.student.findMany({
    where: { profilDonnees: "UNIVERSITE_LMD", enrollmentStatus: "INSCRIT", group },
    select: { id: true },
  });
}

/** Enregistre l'appel d'une séance dans une seule transaction. */
export async function enregistrerPresencesSeance(
  slotId: string,
  teacherId: string,
  entries: { studentId: string; status: string }[],
): Promise<void> {
  const recordedAt = new Date();
  await db.$transaction(async (tx) => {
    for (const entry of entries) {
      await tx.sessionAttendance.upsert({
        where: { slotId_studentId: { slotId, studentId: entry.studentId } },
        create: {
          slotId,
          studentId: entry.studentId,
          status: entry.status,
          recordedById: teacherId,
          recordedAt,
        },
        update: { status: entry.status, recordedById: teacherId, recordedAt },
      });
    }
    await enqueuerSortant(
      {
        cle: `appel:${slotId}`,
        entite: "appel",
        idCentral: slotId,
        operation: "mettre_a_jour",
        donnees: { slotId, teacherId, entries, recordedAt: recordedAt.toISOString() } as Record<string, unknown>,
      },
      tx,
    );
  });
}

export async function marquerCoursEffectue(slotId: string, teacherId: string): Promise<void> {
  await db.scheduleSlot.update({
    where: { id: slotId },
    data: { conductedAt: new Date(), conductedById: teacherId },
  });
}

export async function creerDemandeChangement(data: {
  reference: string;
  slotId: string;
  teacherId: string;
  type: string;
  motif: string;
  status: string;
  proposedRoom: string | null;
  proposedDay: number | null;
  proposedStart: string | null;
  proposedEnd: string | null;
  makeupInfo: string | null;
}): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.scheduleChangeRequest.create({ data });
    await enqueuerSortant(
      {
        cle: `signalement:${data.reference}`,
        entite: "signalement",
        idCentral: data.reference,
        operation: "creer",
        donnees: data as unknown as Record<string, unknown>,
      },
      tx,
    );
  });
}
