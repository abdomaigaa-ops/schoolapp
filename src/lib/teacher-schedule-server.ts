import "server-only";
import { db } from "@/lib/db";
import type { EdtSlotView } from "@/lib/teacher-schedule";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";

/**
 * Séances de l'enseignant connecté : toujours filtrées côté serveur par
 * l'identifiant issu de la session (aucun identifiant client n'est cru).
 */
export async function getTeacherSchedule(teacherId: string): Promise<EdtSlotView[]> {
  await getCalendrierPedagogique();
  const slots = await db.scheduleSlot.findMany({
    where: { teacherId },
    include: { course: { select: { code: true, title: true } } },
    orderBy: [{ week: "asc" }, { day: "asc" }, { start: "asc" }],
  });

  const groupCodes = [...new Set(slots.map((slot) => slot.group))];
  const students = groupCodes.length
    ? await db.student.findMany({
        where: {
          profilDonnees: "UNIVERSITE_LMD",
          enrollmentStatus: "INSCRIT",
          group: { in: groupCodes },
        },
        select: { group: true },
      })
    : [];
  const counts = new Map<string, number>();
  for (const student of students) counts.set(student.group, (counts.get(student.group) ?? 0) + 1);

  return slots.map((slot) => ({
    id: slot.id,
    week: slot.week,
    day: slot.day,
    start: slot.start,
    end: slot.end,
    kind: slot.kind,
    room: slot.room,
    publicLabel: slot.publicLabel ?? slot.group,
    group: slot.group,
    course: { code: slot.course.code, title: slot.course.title },
    studentCount: counts.get(slot.group) ?? 0,
    conducted: Boolean(slot.conductedAt),
    cancelled: slot.cancelled,
    modified: slot.modified,
    oldRoom: slot.oldRoom,
    oldDay: slot.oldDay,
    oldStart: slot.oldStart,
    oldEnd: slot.oldEnd,
    changeOrigin: slot.changeOrigin,
    makeupInfo: slot.makeupInfo,
  }));
}

export type EdtStudentRow = {
  id: string;
  studentNumber: string;
  lastName: string;
  firstName: string;
};

export type TeacherSlotDetail = {
  slot: EdtSlotView & { courseId: string };
  students: EdtStudentRow[];
  /** Statut enregistré par étudiant : PRESENT | ABSENT (absent = non enregistré). */
  attendance: Record<string, "PRESENT" | "ABSENT">;
  attendanceSaved: boolean;
};

export async function getTeacherSlotDetail(teacherId: string, slotId: string): Promise<TeacherSlotDetail | null> {
  await getCalendrierPedagogique();
  const slot = await db.scheduleSlot.findFirst({
    where: { id: slotId, teacherId },
    include: {
      course: { select: { id: true, code: true, title: true } },
      attendances: { select: { studentId: true, status: true } },
    },
  });
  if (!slot) return null;

  const students = await db.student.findMany({
    where: {
      profilDonnees: "UNIVERSITE_LMD",
      enrollmentStatus: "INSCRIT",
      group: slot.group,
    },
    select: { id: true, studentNumber: true, lastName: true, firstName: true },
    orderBy: { studentNumber: "asc" },
  });

  const attendance: Record<string, "PRESENT" | "ABSENT"> = {};
  for (const row of slot.attendances) {
    attendance[row.studentId] = row.status === "ABSENT" ? "ABSENT" : "PRESENT";
  }

  return {
    slot: {
      id: slot.id,
      week: slot.week,
      day: slot.day,
      start: slot.start,
      end: slot.end,
      kind: slot.kind,
      room: slot.room,
      publicLabel: slot.publicLabel ?? slot.group,
      group: slot.group,
      courseId: slot.course.id,
      course: { code: slot.course.code, title: slot.course.title },
      studentCount: students.length,
      conducted: Boolean(slot.conductedAt),
      cancelled: slot.cancelled,
      modified: slot.modified,
      oldRoom: slot.oldRoom,
      oldDay: slot.oldDay,
      oldStart: slot.oldStart,
      oldEnd: slot.oldEnd,
      changeOrigin: slot.changeOrigin,
      makeupInfo: slot.makeupInfo,
    },
    students,
    attendance,
    attendanceSaved: slot.attendances.length > 0,
  };
}

/** Séances à venir pour signalement : contrôle d'appartenance côté serveur. */
export async function getOwnedSlot(teacherId: string, slotId: string) {
  return db.scheduleSlot.findFirst({
    where: { id: slotId, teacherId },
    include: { course: { select: { id: true, code: true, title: true } } },
  });
}

/**
 * Applique une demande de changement validée par l'administration à la séance.
 * C'est ce traitement qui rend le changement effectif dans l'emploi du temps.
 * Retourne false si la demande n'existe pas ou n'est plus en attente.
 */
export async function validateChangeRequest(requestId: string): Promise<boolean> {
  const request = await db.scheduleChangeRequest.findUnique({
    where: { id: requestId },
    include: { slot: true },
  });
  if (!request || request.status !== "EN_ATTENTE") return false;
  const slot = request.slot;

  const data: {
    cancelled?: boolean;
    modified?: boolean;
    oldRoom?: string;
    room?: string;
    oldDay?: number;
    oldStart?: string;
    oldEnd?: string;
    day?: number;
    start?: string;
    end?: string;
    changeOrigin?: string;
    makeupInfo?: string | null;
  } = { changeOrigin: "ENSEIGNANT" };

  if (request.makeupInfo) data.makeupInfo = request.makeupInfo;

  switch (request.type) {
    case "ANNULATION":
      data.cancelled = true;
      break;
    case "SALLE":
      if (!request.proposedRoom) return false;
      data.modified = true;
      data.oldRoom = slot.room;
      data.room = request.proposedRoom;
      break;
    case "REPORT":
      if (!request.proposedDay || !request.proposedStart || !request.proposedEnd) return false;
      data.modified = true;
      data.oldDay = slot.day;
      data.oldStart = slot.start;
      data.oldEnd = slot.end;
      data.day = request.proposedDay;
      data.start = request.proposedStart;
      data.end = request.proposedEnd;
      break;
    case "HORAIRE":
      if (!request.proposedStart || !request.proposedEnd) return false;
      data.modified = true;
      data.oldStart = slot.start;
      data.oldEnd = slot.end;
      data.start = request.proposedStart;
      data.end = request.proposedEnd;
      break;
    default:
      data.modified = true;
      break;
  }

  await db.$transaction([
    db.scheduleSlot.update({ where: { id: slot.id }, data }),
    db.scheduleChangeRequest.update({
      where: { id: request.id },
      data: { status: "VALIDEE", validatedAt: new Date() },
    }),
  ]);
  return true;
}

/** Refuse une demande de changement en attente. */
export async function rejectChangeRequest(requestId: string): Promise<boolean> {
  const request = await db.scheduleChangeRequest.findUnique({ where: { id: requestId } });
  if (!request || request.status !== "EN_ATTENTE") return false;
  await db.scheduleChangeRequest.update({
    where: { id: request.id },
    data: { status: "REFUSEE", validatedAt: new Date() },
  });
  return true;
}
