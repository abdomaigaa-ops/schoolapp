import "server-only";

import { db } from "@/lib/db";
import { getTeacherSchedule } from "@/lib/teacher-schedule-server";
import { getTeacherAssignments, getTeacherAffiliation } from "@/lib/teacher-assignments";
import { getUnreadCounter } from "@/features/encadrement/server/messaging-service";
import type { TeacherAffiliation } from "@/lib/teacher-assignments";
import type { EdtSlotView } from "@/lib/teacher-schedule";
import { dateOfSlot, minutesOf } from "@/lib/teacher-schedule";
import { getCalendrierActif, todayFrom } from "@/lib/calendrier";

/**
 * Prochain cours à venir pour l'enseignant, en excluant les séances
 * annulées et déjà effectuées. Renvoie null si aucun cours à venir.
 */
export function findNextCourse(slots: EdtSlotView[]): EdtSlotView | null {
  const today = todayFrom(getCalendrierActif());
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const nowMinutes = today.getHours() * 60 + today.getMinutes();

  const upcoming = slots.filter((slot) => {
    if (slot.cancelled || slot.conducted) return false;
    const date = dateOfSlot(slot.week, slot.day);
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    if (dayStart > todayStart) return true;
    if (dayStart === todayStart) {
      return minutesOf(slot.end) > nowMinutes;
    }
    return false;
  });

  if (upcoming.length === 0) return null;
  upcoming.sort((a, b) => {
    const da = dateOfSlot(a.week, a.day).getTime();
    const db = dateOfSlot(b.week, b.day).getTime();
    if (da !== db) return da - db;
    return minutesOf(a.start) - minutesOf(b.start);
  });
  return upcoming[0];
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
    where: { responsableId: teacherId, statut: "a_saisir" },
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
