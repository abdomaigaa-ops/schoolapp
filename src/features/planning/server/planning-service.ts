import "server-only";
import { db } from "@/lib/db";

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
