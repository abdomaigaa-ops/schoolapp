import { db } from "@/lib/db";
import { cached } from "@/lib/cache";

/**
 * Notifications (étape 4) : point d'accès unique.
 *
 * - Types fermés, icône et filtre décidés ici, jamais dans l'écran.
 * - Liens profonds VALIDÉS côté serveur (liste blanche de routes) : une
 *   notification ne peut ouvrir que les écrans prévus, jamais une URL libre.
 * - Compteur de non-lues DÉNORMALISÉ sur l'étudiant : incrémenté à la
 *   création, décrémenté à la lecture, réconcilié par le comptage réel à
 *   chaque lecture. La barre du haut ne fait plus de COUNT à chaque navigation.
 * - Pagination par curseur : 30 à la fois.
 */

export type NotificationType =
  | "NOTE"
  | "DOCUMENT"
  | "ABSENCE"
  | "CONVOCATION"
  | "SANCTION"
  | "ANNONCE"
  | "ANNONCE_URGENTE"
  | "EMPLOI_DU_TEMPS"
  | "CHOIX_FILIERE"
  | "MESSAGE"
  | "REUNION"
  | "ENCADREMENT"
  | "GENERAL";

export type NotificationView = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** Lien profond validé, prêt à ouvrir à l'écran cible. */
  href: string | null;
  important: boolean;
  read: boolean;
  createdAt: string; // ISO
};

const TYPES: NotificationType[] = [
  "NOTE",
  "DOCUMENT",
  "ABSENCE",
  "CONVOCATION",
  "SANCTION",
  "ANNONCE",
  "ANNONCE_URGENTE",
  "EMPLOI_DU_TEMPS",
  "CHOIX_FILIERE",
  "MESSAGE",
  "REUNION",
  "ENCADREMENT",
  "GENERAL",
];

function asType(value: string | null | undefined): NotificationType {
  return value && (TYPES as string[]).includes(value) ? (value as NotificationType) : "GENERAL";
}

/** Routes autorisées pour un lien profond de notification (liste blanche). */
const ALLOWED_ROUTES = new Set([
  "/notes",
  "/documents",
  "/absences",
  "/sanctions",
  "/annonces",
  "/emploi-du-temps",
  "/choix-filiere",
  "/tableau-de-bord",
  "/profil",
  "/historique",
  "/cours",
  "/support-de-cours",
  "/messages",
  "/ma-these",
  "/ma-these/documents",
  "/ma-these/reunions",
  "/ma-these/jalons",
]);

/** Routes profondes autorisées (fil de message, dossier de support). */
const ALLOWED_PATTERNS = [
  /^\/messages\/fil\/[A-Za-z0-9_-]+$/,
  /^\/support-de-cours\/[A-Za-z0-9_-]+$/,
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

/**
 * Valide un lien profond : seule une route de la liste blanche, sans domaine
 * externe, sans protocole, passe. Le reste devient null (pas de navigation).
 */
export function validateHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const link = raw.trim();
  if (!link.startsWith("/")) return null;
  let url: URL;
  try {
    url = new URL(link, "https://schoolapp.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "https://schoolapp.invalid") return null;
  if (!ALLOWED_ROUTES.has(url.pathname) && !ALLOWED_PATTERNS.some((re) => re.test(url.pathname))) {
    return null;
  }
  return `${url.pathname}${url.search}`;
}

/** Ancien lien « /messages/<filId> » → « /messages/fil/<filId> ». */
function normaliserLienMessage(raw: string | null | undefined): string | null {
  const link = validateHref(raw);
  if (!link) return null;
  const [path, ...reste] = link.split("?");
  const query = reste.length ? `?${reste.join("?")}` : "";
  const m = /^\/messages\/([A-Za-z0-9_-]+)$/.exec(path);
  if (m && !DOSSIERS_MAIL.has(m[1])) return `/messages/fil/${m[1]}${query}`;
  return link;
}

/** Construit le lien profond d'une notification selon son type et sa cible. */
export function hrefFor(n: {
  type: NotificationType;
  link: string | null;
  targetWeek: string | null;
  targetSemester: string | null;
}): string | null {
  // Le lien stocké fait foi, mais seulement s'il passe la liste blanche.
  const validated = n.type === "MESSAGE" ? normaliserLienMessage(n.link) : validateHref(n.link);
  if (validated) return validated;

  switch (n.type) {
    case "NOTE": {
      const s = n.targetSemester?.trim();
      return s ? `/notes?s=${encodeURIComponent(s)}` : "/notes";
    }
    case "DOCUMENT":
      return "/documents";
    case "ABSENCE":
      return "/absences";
    case "CONVOCATION":
    case "SANCTION":
      return "/sanctions";
    case "ANNONCE":
    case "ANNONCE_URGENTE":
      return "/annonces";
    case "EMPLOI_DU_TEMPS": {
      const w = n.targetWeek ? `?semaine=${encodeURIComponent(n.targetWeek)}` : "";
      return `/emploi-du-temps${w}`;
    }
    case "CHOIX_FILIERE":
      return "/choix-filiere";
    case "MESSAGE":
      return "/messages";
    case "REUNION":
      return "/ma-these/reunions";
    case "ENCADREMENT":
      return "/ma-these";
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
  targetWeek: string | null;
  targetSemester: string | null;
  important: boolean;
  readAt: Date | null;
  createdAt: Date;
}): NotificationView {
  const type = asType(n.type);
  return {
    id: n.id,
    type,
    title: n.title,
    body: n.body,
    href: hrefFor({ type, link: n.link, targetWeek: n.targetWeek, targetSemester: n.targetSemester }),
    important: n.important,
    read: n.readAt !== null,
    createdAt: n.createdAt.toISOString(),
  };
}

/**
 * Anciennes notifications de message sans lien : retrouve le fil via
 * dedupeKey « message:<idMessage> » pour ouvrir directement la conversation.
 */
async function resoudreFilsMessages(
  studentId: string,
  rows: { dedupeKey: string | null }[],
  views: NotificationView[],
): Promise<NotificationView[]> {
  const ids = new Set<string>();
  rows.forEach((r, i) => {
    const v = views[i];
    if (v.type !== "MESSAGE" || (v.href && v.href !== "/messages")) return;
    const m = /^message:([A-Za-z0-9_-]+)/.exec(r.dedupeKey ?? "");
    if (m) ids.add(m[1]);
  });
  if (ids.size === 0) return views;
  const messages = await db.message.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, conversationId: true, conversation: { select: { studentId: true } } },
  });
  const parMessage = new Map(
    messages
      .filter((m) => m.conversation.studentId === studentId)
      .map((m) => [m.id, m.conversationId]),
  );
  return views.map((v, i) => {
    if (v.type !== "MESSAGE" || (v.href && v.href !== "/messages")) return v;
    const m = /^message:([A-Za-z0-9_-]+)/.exec(rows[i].dedupeKey ?? "");
    const convId = m ? parMessage.get(m[1]) : undefined;
    return convId ? { ...v, href: `/messages/fil/${convId}` } : v;
  });
}

export const NOTIFICATIONS_PAGE_SIZE = 30;

/** Une page de notifications (curseur = id de la dernière ligne vue). */
export async function getNotificationsPage(
  studentId: string,
  cursorId?: string | null,
): Promise<{ items: NotificationView[]; nextCursor: string | null }> {
  const rows = await db.notification.findMany({
    where: { studentId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: NOTIFICATIONS_PAGE_SIZE + 1,
    ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
  });
  const hasMore = rows.length > NOTIFICATIONS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, NOTIFICATIONS_PAGE_SIZE) : rows;
  return {
    items: await resoudreFilsMessages(studentId, page, page.map(toView)),
    nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
  };
}

/** Toutes les notifications (écran complet, borné pour les compteurs). */
export async function getAllNotifications(studentId: string): Promise<NotificationView[]> {
  const rows = await db.notification.findMany({
    where: { studentId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 500,
  });
  return resoudreFilsMessages(studentId, rows, rows.map(toView));
}

/**
 * Totaux pour le sous-titre et la barre du bas : lus sur la liste chargée
 * (l'écran la plafonne), jamais un COUNT séparé à chaque rendu.
 */
export function summarize(items: NotificationView[]): { total: number; unread: number } {
  return { total: items.length, unread: items.filter((n) => !n.read).length };
}

/** Totaux réels (sous-titre + barre du bas) : comptés en base, jamais déduits
 *  de la seule page chargée (30 lignes) — sinon « sur {total} » serait faux
 *  dès qu'il y a plus d'une page. */
export async function getNotificationTotals(
  studentId: string,
): Promise<{ total: number; unread: number }> {
  const [total, unread] = await Promise.all([
    db.notification.count({ where: { studentId } }),
    db.notification.count({ where: { studentId, readAt: null } }),
  ]);
  return { total, unread };
}

/** Types de notifications réellement présents pour l'étudiant (toutes pages). */
export async function getNotificationTypes(studentId: string): Promise<NotificationType[]> {
  const rows = await db.notification.groupBy({ by: ["type"], where: { studentId } });
  return [...new Set(rows.map((r) => asType(r.type)))];
}

/** Compteur dénormalisé : lu sur l'étudiant, réconcilié par le comptage réel
 * si l'écart est détecté. Lecture légère, sans COUNT dans le cas normal.
 */
export async function getUnreadCount(studentId: string): Promise<number> {
  const student = await db.student.findUnique({
    where: { id: studentId },
    select: { unreadNotifs: true },
  });
  if (!student) return 0;
  return Math.max(0, student.unreadNotifs);
}

/** Réconciliation : recalcule le compteur depuis les lignes réelles. */
export async function reconcileUnreadCount(studentId: string): Promise<number> {
  const [real, student] = await Promise.all([
    db.notification.count({ where: { studentId, readAt: null } }),
    db.student.findUnique({ where: { id: studentId }, select: { unreadNotifs: true } }),
  ]);
  if (!student) return real;
  if (student.unreadNotifs !== real) {
    await db.student.update({ where: { id: studentId }, data: { unreadNotifs: real } });
  }
  return real;
}

/** Compteur lu par le point d'accès léger (cache court 15 s, stale-while-revalidate). */
export async function getUnreadCountCached(studentId: string): Promise<number> {
  const value = await cached(`notif-unread:${studentId}`, 15_000, () =>
    getUnreadCount(studentId),
  );
  return value;
}

export type CreateNotificationInput = {
  studentId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  targetWeek?: string | null;
  targetSemester?: string | null;
  important?: boolean;
  dedupeKey?: string | null;
};

/**
 * Crée une notification et incrémente le compteur dénormalisé.
 * Idempotent par dedupeKey : la même clé ne crée jamais deux notifications.
 * Retourne false si la notification existait déjà.
 */
export async function createNotification(input: CreateNotificationInput): Promise<boolean> {
  const link = validateHref(input.link ?? null);
  try {
    await db.notification.create({
      data: {
        studentId: input.studentId,
        type: input.type,
        title: input.title,
        body: input.body,
        link,
        targetWeek: input.targetWeek ?? null,
        targetSemester: input.targetSemester ?? null,
        important: input.important ?? false,
        dedupeKey: input.dedupeKey ?? null,
      },
    });
  } catch {
    // Violation d'unicité dedupeKey : déjà créée, rien à incrémenter.
    return false;
  }
  await db.student.update({
    where: { id: input.studentId },
    data: { unreadNotifs: { increment: 1 } },
  });
  return true;
}

/** Marque UNE notification comme lue (idempotent). Retourne le nouveau compteur. */
export async function markNotificationRead(
  studentId: string,
  notificationId: string,
): Promise<number> {
  const res = await db.notification.updateMany({
    where: { id: notificationId, studentId, readAt: null },
    data: { readAt: new Date() },
  });
  if (res.count > 0) {
    await db.student.update({
      where: { id: studentId },
      data: { unreadNotifs: { decrement: 1 } },
    });
  }
  return reconcileUnreadCount(studentId);
}

/**
 * Tout marquer comme lue. Retourne les ids touchés (pour l'annulation) et le
 * nouveau compteur (0). L'annulation remet readAt = null sur ces mêmes ids.
 */
export async function markAllNotificationsRead(
  studentId: string,
): Promise<{ ids: string[]; unread: number }> {
  const unread = await db.notification.findMany({
    where: { studentId, readAt: null },
    select: { id: true },
  });
  const ids = unread.map((n) => n.id);
  if (ids.length === 0) return { ids, unread: 0 };
  await db.notification.updateMany({
    where: { id: { in: ids }, studentId },
    data: { readAt: new Date() },
  });
  await db.student.update({
    where: { id: studentId },
    data: { unreadNotifs: { decrement: ids.length } },
  });
  return { ids, unread: await reconcileUnreadCount(studentId) };
}

/** Annule un « tout marquer comme lu » : remet non lues les ids donnés. */
export async function restoreNotificationsRead(
  studentId: string,
  ids: string[],
): Promise<number> {
  if (ids.length === 0) return reconcileUnreadCount(studentId);
  const res = await db.notification.updateMany({
    where: { id: { in: ids }, studentId, readAt: { not: null } },
    data: { readAt: null },
  });
  if (res.count > 0) {
    await db.student.update({
      where: { id: studentId },
      data: { unreadNotifs: { increment: res.count } },
    });
  }
  return reconcileUnreadCount(studentId);
}
