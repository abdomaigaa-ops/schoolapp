import { db } from "@/lib/db";
import { cached } from "@/lib/cache";
import type { TeacherNotificationType, TeacherNotificationView } from "../domain/types";

/**
 * Notifications de l'espace enseignant (cloche) : même modèle que côté
 * étudiant (compteur dénormalisé sur Teacher.unreadNotifs, liste paginée,
 * liens profonds validés par liste blanche, déduplication par dedupeKey).
 */

const TYPES: TeacherNotificationType[] = [
  "MESSAGE",
  "REUNION",
  "DOCUMENT",
  "JALON",
  "ENCADREMENT",
  "GENERAL",
];

function asType(value: string | null | undefined): TeacherNotificationType {
  return value && (TYPES as string[]).includes(value) ? (value as TeacherNotificationType) : "GENERAL";
}

const ALLOWED_LINKS: RegExp[] = [
  /^\/enseignant\/encadres$/,
  /^\/enseignant\/encadres\/[A-Za-z0-9_-]+$/,
  /^\/enseignant\/encadres\/[A-Za-z0-9_-]+\/documents$/,
  /^\/enseignant\/encadres\/[A-Za-z0-9_-]+\/jalons$/,
  /^\/enseignant\/encadres\/[A-Za-z0-9_-]+\/reunions\/nouvelle$/,
  /^\/enseignant\/messages$/,
  /^\/enseignant\/messages\/fil\/[A-Za-z0-9_-]+$/,
  /^\/enseignant\/messages\/[A-Za-z0-9_-]+$/,
  /^\/enseignant\/messages\/fil\/[A-Za-z0-9_-]+$/,
  /^\/enseignant\/notifications$/,
];

const DOSSIERS_MAIL = new Set([
  "reception",
  "suivis",
  "envoyes",
  "brouillons",
  "archives",
  "corbeille",
  "nouveau",
]);

export function validateTeacherHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const link = raw.trim();
  if (!link.startsWith("/")) return null;
  if (link.includes("//") || link.includes("..")) return null;
  return ALLOWED_LINKS.some((re) => re.test(link)) ? link : null;
}

/** Ancien lien « /enseignant/messages/<filId> » → « /enseignant/messages/fil/<filId> ». */
function normaliserLienMessage(raw: string | null | undefined): string | null {
  const link = validateTeacherHref(raw);
  if (!link) return null;
  const m = /^\/enseignant\/messages\/([A-Za-z0-9_-]+)$/.exec(link);
  if (m && !DOSSIERS_MAIL.has(m[1])) return `/enseignant/messages/fil/${m[1]}`;
  return link;
}

/** Lien de destination : lien stocké validé, sinon repli sur la source du type. */
function lienNotification(type: TeacherNotificationType, raw: string | null): string | null {
  const link = type === "MESSAGE" ? normaliserLienMessage(raw) : validateTeacherHref(raw);
  if (link) return link;
  switch (type) {
    case "MESSAGE":
      return "/enseignant/messages";
    case "REUNION":
    case "JALON":
    case "ENCADREMENT":
    case "DOCUMENT":
      return "/enseignant/encadres";
    default:
      return null;
  }
}

function toView(n: {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  important: boolean;
  readAt: Date | null;
  createdAt: Date;
}): TeacherNotificationView {
  const type = asType(n.type);
  return {
    id: n.id,
    type,
    title: n.title,
    body: n.body,
    href: lienNotification(type, n.link),
    important: n.important,
    read: n.readAt !== null,
    createdAt: n.createdAt.toISOString(),
  };
}

export type CreateTeacherNotificationInput = {
  teacherId: string;
  type: TeacherNotificationType;
  title: string;
  body: string;
  link?: string | null;
  important?: boolean;
  dedupeKey?: string | null;
};

/** Crée une notification et incrémente le compteur dénormalisé (idempotent par dedupeKey). */
export async function createTeacherNotification(input: CreateTeacherNotificationInput): Promise<boolean> {
  const link = validateTeacherHref(input.link ?? null);
  try {
    await db.teacherNotification.create({
      data: {
        teacherId: input.teacherId,
        type: input.type,
        title: input.title,
        body: input.body,
        link,
        important: input.important ?? false,
        dedupeKey: input.dedupeKey ?? null,
      },
    });
  } catch {
    return false;
  }
  await db.teacher.update({
    where: { id: input.teacherId },
    data: { unreadNotifs: { increment: 1 } },
  });
  return true;
}

export async function getTeacherUnreadCount(teacherId: string): Promise<number> {
  // Compteur tiré de la base des notifications réelles (jamais du compteur
  // dénormalisé, qui peut être désynchronisé). Ainsi, aucune notification ne
  // donne un compteur nul.
  return db.teacherNotification.count({ where: { teacherId, readAt: null } });
}

export async function getTeacherUnreadCountCached(teacherId: string): Promise<number> {
  return cached(`teacher-notif-unread:${teacherId}`, 5_000, () => getTeacherUnreadCount(teacherId));
}

export async function reconcileTeacherUnread(teacherId: string): Promise<number> {
  const [real, teacher] = await Promise.all([
    db.teacherNotification.count({ where: { teacherId, readAt: null } }),
    db.teacher.findUnique({ where: { id: teacherId }, select: { unreadNotifs: true } }),
  ]);
  if (!teacher) return real;
  if (teacher.unreadNotifs !== real) {
    await db.teacher.update({ where: { id: teacherId }, data: { unreadNotifs: real } });
  }
  return real;
}

/**
 * Anciennes notifications de message sans lien : retrouve le fil via
 * dedupeKey « message:<idMessage> » pour ouvrir directement la conversation.
 */
async function resoudreFilsMessages(
  teacherId: string,
  rows: { dedupeKey: string | null }[],
  views: TeacherNotificationView[],
): Promise<TeacherNotificationView[]> {
  const ids = new Set<string>();
  rows.forEach((r, i) => {
    const v = views[i];
    if (v.type !== "MESSAGE" || (v.href && v.href !== "/enseignant/messages")) return;
    const m = /^message:([A-Za-z0-9_-]+)/.exec(r.dedupeKey ?? "");
    if (m) ids.add(m[1]);
  });
  if (ids.size === 0) return views;
  const messages = await db.message.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, conversationId: true, conversation: { select: { teacherId: true } } },
  });
  const parMessage = new Map(
    messages
      .filter((m) => m.conversation.teacherId === teacherId)
      .map((m) => [m.id, m.conversationId]),
  );
  return views.map((v, i) => {
    if (v.type !== "MESSAGE" || (v.href && v.href !== "/enseignant/messages")) return v;
    const m = /^message:([A-Za-z0-9_-]+)/.exec(rows[i].dedupeKey ?? "");
    const convId = m ? parMessage.get(m[1]) : undefined;
    return convId ? { ...v, href: `/enseignant/messages/fil/${convId}` } : v;
  });
}

export async function listTeacherNotifications(
  teacherId: string,
  take = 100,
): Promise<TeacherNotificationView[]> {
  const rows = await db.teacherNotification.findMany({
    where: { teacherId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });
  return resoudreFilsMessages(teacherId, rows, rows.map(toView));
}

export async function getTeacherNotificationTotals(
  teacherId: string,
): Promise<{ total: number; unread: number }> {
  const [total, unread] = await Promise.all([
    db.teacherNotification.count({ where: { teacherId } }),
    db.teacherNotification.count({ where: { teacherId, readAt: null } }),
  ]);
  return { total, unread };
}

/** Types de notifications réellement présents pour l'enseignant. */
export async function getTeacherNotificationTypes(teacherId: string): Promise<TeacherNotificationType[]> {
  const rows = await db.teacherNotification.groupBy({ by: ["type"], where: { teacherId } });
  return [...new Set(rows.map((r) => asType(r.type)))];
}

export async function markTeacherNotificationRead(teacherId: string, notificationId: string): Promise<number> {
  const res = await db.teacherNotification.updateMany({
    where: { id: notificationId, teacherId, readAt: null },
    data: { readAt: new Date() },
  });
  if (res.count > 0) {
    await db.teacher.update({
      where: { id: teacherId },
      data: { unreadNotifs: { decrement: 1 } },
    });
  }
  return reconcileTeacherUnread(teacherId);
}

export async function markAllTeacherNotificationsRead(
  teacherId: string,
): Promise<{ ids: string[]; unread: number }> {
  const unread = await db.teacherNotification.findMany({
    where: { teacherId, readAt: null },
    select: { id: true },
  });
  const ids = unread.map((n) => n.id);
  if (ids.length === 0) return { ids, unread: 0 };
  await db.teacherNotification.updateMany({
    where: { id: { in: ids }, teacherId },
    data: { readAt: new Date() },
  });
  await db.teacher.update({
    where: { id: teacherId },
    data: { unreadNotifs: { decrement: ids.length } },
  });
  return { ids, unread: await reconcileTeacherUnread(teacherId) };
}

export async function restoreTeacherNotificationsRead(teacherId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return reconcileTeacherUnread(teacherId);
  const res = await db.teacherNotification.updateMany({
    where: { id: { in: ids }, teacherId, readAt: { not: null } },
    data: { readAt: null },
  });
  if (res.count > 0) {
    await db.teacher.update({
      where: { id: teacherId },
      data: { unreadNotifs: { increment: res.count } },
    });
  }
  return reconcileTeacherUnread(teacherId);
}
