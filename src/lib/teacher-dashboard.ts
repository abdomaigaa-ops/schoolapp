import "server-only";

import { db } from "@/lib/db";
import { getTeacherSchedule } from "@/lib/teacher-schedule-server";
import { getTeacherAssignments, getTeacherAffiliation } from "@/lib/teacher-assignments";
import { getUnreadCounter } from "@/features/encadrement/server/messaging-service";
import type { TeacherAffiliation } from "@/lib/teacher-assignments";
import type { EdtSlotView } from "@/lib/teacher-schedule";
import { prochainCours } from "@/lib/prochain-cours";

/**
 * Prochain cours à venir pour l'enseignant, en excluant les séances
 * annulées et déjà effectuées. Renvoie null si aucun cours à venir.
 */
export function findNextCourse(slots: EdtSlotView[]): EdtSlotView | null {
  return prochainCours(slots.filter((slot) => !slot.conducted));
}

export type TeacherDashboardData = {
  affiliation: TeacherAffiliation;
  nextCourse: EdtSlotView | null;
  notesASaisir: number;
  messagesNonLus: number;
  assignments: Awaited<ReturnType<typeof getTeacherAssignments>>;
};

export async function getTeacherDashboardData(
  teacherId: string,
  profil: Parameters<typeof getTeacherAffiliation>[1],
  brandStructure?: Parameters<typeof getTeacherAffiliation>[2],
): Promise<TeacherDashboardData> {
  const [slots, assignments, affiliation] = await Promise.all([
    getTeacherSchedule(teacherId),
    getTeacherAssignments(teacherId),
    getTeacherAffiliation(teacherId, profil, brandStructure),
  ]);

  const notesASaisir = await db.evaluationCentrale.count({
    where: { responsableId: teacherId, type: "EVAL", statut: "a_saisir" },
  });
  const messagesNonLus = await getUnreadCounter({ role: "enseignant", id: teacherId });

  return {
    affiliation,
    nextCourse: findNextCourse(slots),
    notesASaisir,
    messagesNonLus,
    assignments,
  };
}
