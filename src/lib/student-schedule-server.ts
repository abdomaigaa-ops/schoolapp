import "server-only";
import { db } from "@/lib/db";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";

export type StudentSlotDetail = {
  id: string;
  title: string;
  code: string;
  kind: string;
  room: string;
  oldRoom: string | null;
  week: number;
  day: number;
  start: string;
  end: string;
  oldDay: number | null;
  oldStart: string | null;
  oldEnd: string | null;
  teacher: string;
  cancelled: boolean;
  modified: boolean;
  changeOrigin: string | null;
  makeupInfo: string | null;
};

/**
 * Détail d'une séance pour l'étudiant connecté : la séance doit appartenir
 * à son groupe et à l'année affichée. Aucun identifiant client n'est cru.
 */
export async function getStudentSlotDetail(
  student: { id: string; group: string },
  year: string,
  slotId: string,
): Promise<StudentSlotDetail | null> {
  await getCalendrierPedagogique();
  const slot = await db.scheduleSlot.findFirst({
    where: { id: slotId, group: student.group, year },
    include: { course: { select: { code: true, title: true } } },
  });
  if (!slot) return null;
  return {
    id: slot.id,
    title: slot.course.title,
    code: slot.course.code,
    kind: slot.kind,
    room: slot.room,
    oldRoom: slot.oldRoom,
    week: slot.week,
    day: slot.day,
    start: slot.start,
    end: slot.end,
    oldDay: slot.oldDay,
    oldStart: slot.oldStart,
    oldEnd: slot.oldEnd,
    teacher: slot.teacher,
    cancelled: slot.cancelled,
    modified: slot.modified,
    changeOrigin: slot.changeOrigin,
    makeupInfo: slot.makeupInfo,
  };
}
