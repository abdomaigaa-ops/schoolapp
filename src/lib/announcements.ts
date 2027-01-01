import { db } from "@/lib/db";
import { ensureAnnouncementSchema } from "@/lib/ensure-announcement-schema";
import { cached } from "@/lib/cache";

/** Catégories d'annonces (affichage : Urgent · Examens · Information). */
export type AnnouncementCategory = "URGENT" | "EXAMENS" | "INFORMATION";

export type AnnouncementView = {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  category: AnnouncementCategory;
  attachment: { name: string; sizeKb: number | null; url: string | null } | null;
  action: { label: string; url: string } | null;
  read: boolean;
};

const PAGE_SIZE = 30;

/** Annonce épinglée active : bandeau de l'en-tête du tableau de bord. */
export type PinnedAnnouncementView = {
  id: string;
  title: string;
  category: AnnouncementCategory;
  publishedAt: string;
};

function categorieAnnonce(value: string): AnnouncementCategory {
  return (["URGENT", "EXAMENS", "INFORMATION"].includes(value)
    ? value
    : "INFORMATION") as AnnouncementCategory;
}

/**
 * Annonce épinglée par l'administration pour un étudiant, tant que sa durée
 * de vie (pinnedUntil) court. Null si aucune annonce n'est épinglée.
 */
export async function getPinnedStudentAnnouncement(student: {
  program: string;
  level: string;
  group: string;
}): Promise<PinnedAnnouncementView | null> {
  const now = new Date();
  const row = await db.announcement.findFirst({
    where: {
      annule: false,
      audience: "STUDENT",
      pinned: true,
      OR: [{ pinnedUntil: null }, { pinnedUntil: { gt: now } }],
      AND: [
        { OR: [{ program: null }, { program: student.program }] },
        { OR: [{ level: null }, { level: student.level }] },
        { OR: [{ group: null }, { group: student.group }] },
      ],
    },
    orderBy: { publishedAt: "desc" },
    select: { id: true, title: true, category: true, publishedAt: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: categorieAnnonce(row.category),
    publishedAt: row.publishedAt.toISOString(),
  };
}

/**
 * Annonce épinglée par l'administration pour les enseignants, tant que sa
 * durée de vie (pinnedUntil) court. Null si aucune annonce n'est épinglée.
 */
export async function getPinnedTeacherAnnouncement(): Promise<PinnedAnnouncementView | null> {
  await ensureAnnouncementSchema();
  const now = new Date();
  const row = await db.announcement.findFirst({
    where: {
      annule: false,
      audience: "TEACHER",
      pinned: true,
      OR: [{ pinnedUntil: null }, { pinnedUntil: { gt: now } }],
    },
    orderBy: { publishedAt: "desc" },
    select: { id: true, title: true, category: true, publishedAt: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: categorieAnnonce(row.category),
    publishedAt: row.publishedAt.toISOString(),
  };
}

/**
 * Annonce épinglée par l'administration pour les doctorants, tant que sa
 * durée de vie (pinnedUntil) court. Null si aucune annonce n'est épinglée.
 */
export async function getPinnedDoctorantAnnouncement(): Promise<PinnedAnnouncementView | null> {
  await ensureAnnouncementSchema();
  const now = new Date();
  const row = await db.announcement.findFirst({
    where: {
      annule: false,
      audience: "DOCTORANT",
      pinned: true,
      OR: [{ pinnedUntil: null }, { pinnedUntil: { gt: now } }],
    },
    orderBy: { publishedAt: "desc" },
    select: { id: true, title: true, category: true, publishedAt: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: categorieAnnonce(row.category),
    publishedAt: row.publishedAt.toISOString(),
  };
}

function targetingKey(student: { program: string; level: string; group: string }): string {
  return `${student.program}|${student.level}|${student.group}`;
}

/**
 * Annonces ciblées pour un étudiant : la liste par groupe de ciblage est
 * mise en cache (30 s, comme le cache HTTP court), l'état lu/non lu reste
 * propre à l'étudiant. Aucune requête N+1 : une requête annonces + une
 * requête des lectures de l'étudiant.
 */
export async function getStudentAnnouncements(student: {
  id: string;
  program: string;
  level: string;
  group: string;
}): Promise<AnnouncementView[]> {
  const key = targetingKey(student);
  const base = await cached(`annonces:${key}`, 30_000, async () => {
    const rows = await db.announcement.findMany({
      where: { annule: false,
        AND: [
          { OR: [{ program: null }, { program: student.program }] },
          { OR: [{ level: null }, { level: student.level }] },
          { OR: [{ group: null }, { group: student.group }] },
        ],
      },
      orderBy: { publishedAt: "desc" },
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        body: true,
        publishedAt: true,
        category: true,
        attachmentName: true,
        attachmentSize: true,
        attachmentUrl: true,
        actionLabel: true,
        actionUrl: true,
      },
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      publishedAt: r.publishedAt.toISOString(),
      category: (["URGENT", "EXAMENS", "INFORMATION"].includes(r.category)
        ? r.category
        : "INFORMATION") as AnnouncementCategory,
      attachment: r.attachmentName
        ? { name: r.attachmentName, sizeKb: r.attachmentSize, url: r.attachmentUrl }
        : null,
      action: r.actionLabel && r.actionUrl ? { label: r.actionLabel, url: r.actionUrl } : null,
    }));
  });

  const reads = await db.announcementRead.findMany({
    where: { studentId: student.id, announcementId: { in: base.map((a) => a.id) } },
    select: { announcementId: true },
  });
  const readSet = new Set(reads.map((r) => r.announcementId));

  const withRead: AnnouncementView[] = base.map((a) => ({ ...a, read: readSet.has(a.id) }));

  // Tri : urgentes non lues, puis non lues, puis date décroissante.
  const rank = (a: AnnouncementView) =>
    !a.read && a.category === "URGENT" ? 0 : !a.read ? 1 : 2;
  return withRead.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return b.publishedAt.localeCompare(a.publishedAt);
  });
}

/**
 * Annonces ciblées pour un enseignant : annonces avec audience TEACHER.
 */
export async function getTeacherAnnouncements(teacher: { id: string }): Promise<AnnouncementView[]> {
  await ensureAnnouncementSchema();
  const rows = await db.announcement.findMany({
    where: { annule: false, audience: "TEACHER" },
    orderBy: { publishedAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true,
      title: true,
      body: true,
      publishedAt: true,
      category: true,
      attachmentName: true,
      attachmentSize: true,
      attachmentUrl: true,
      actionLabel: true,
      actionUrl: true,
    },
  });
  const base = rows.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    publishedAt: r.publishedAt.toISOString(),
    category: (["URGENT", "EXAMENS", "INFORMATION"].includes(r.category)
      ? r.category
      : "INFORMATION") as AnnouncementCategory,
    attachment: r.attachmentName
      ? { name: r.attachmentName, sizeKb: r.attachmentSize, url: r.attachmentUrl }
      : null,
    action: r.actionLabel && r.actionUrl ? { label: r.actionLabel, url: r.actionUrl } : null,
  }));
  const reads = await db.announcementReadTeacher.findMany({
    where: { teacherId: teacher.id, announcementId: { in: base.map((a) => a.id) } },
    select: { announcementId: true },
  });
  const readSet = new Set(reads.map((r) => r.announcementId));
  const withRead: AnnouncementView[] = base.map((a) => ({ ...a, read: readSet.has(a.id) }));
  const rank = (a: AnnouncementView) =>
    !a.read && a.category === "URGENT" ? 0 : !a.read ? 1 : 2;
  return withRead.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return b.publishedAt.localeCompare(a.publishedAt);
  });
}

/**
 * Annonces ciblées pour un doctorant : annonces avec audience DOCTORANT.
 */
export async function getDoctorantAnnouncements(student: { id: string }): Promise<AnnouncementView[]> {
  await ensureAnnouncementSchema();
  const rows = await db.announcement.findMany({
    where: { annule: false, audience: "DOCTORANT" },
    orderBy: { publishedAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true,
      title: true,
      body: true,
      publishedAt: true,
      category: true,
      attachmentName: true,
      attachmentSize: true,
      attachmentUrl: true,
      actionLabel: true,
      actionUrl: true,
    },
  });
  const base = rows.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    publishedAt: r.publishedAt.toISOString(),
    category: (["URGENT", "EXAMENS", "INFORMATION"].includes(r.category)
      ? r.category
      : "INFORMATION") as AnnouncementCategory,
    attachment: r.attachmentName
      ? { name: r.attachmentName, sizeKb: r.attachmentSize, url: r.attachmentUrl }
      : null,
    action: r.actionLabel && r.actionUrl ? { label: r.actionLabel, url: r.actionUrl } : null,
  }));
  const reads = await db.announcementReadDoctorant.findMany({
    where: { studentId: student.id, announcementId: { in: base.map((a) => a.id) } },
    select: { announcementId: true },
  });
  const readSet = new Set(reads.map((r) => r.announcementId));
  const withRead: AnnouncementView[] = base.map((a) => ({ ...a, read: readSet.has(a.id) }));
  const rank = (a: AnnouncementView) =>
    !a.read && a.category === "URGENT" ? 0 : !a.read ? 1 : 2;
  return withRead.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return b.publishedAt.localeCompare(a.publishedAt);
  });
}

/**
 * Marque une annonce comme lue pour un enseignant.
 */
export async function markTeacherAnnouncementRead(teacherId: string, announcementId: string): Promise<boolean> {
  await ensureAnnouncementSchema();
  const targeted = await db.announcement.findFirst({
    where: { annule: false, id: announcementId, audience: "TEACHER" },
    select: { id: true },
  });
  if (!targeted) return false;
  await db.announcementReadTeacher.upsert({
    where: { announcementId_teacherId: { announcementId, teacherId } },
    update: {},
    create: { announcementId, teacherId },
  });
  return true;
}

/**
 * Marque une annonce comme lue pour un doctorant.
 */
export async function markDoctorantAnnouncementRead(studentId: string, announcementId: string): Promise<boolean> {
  await ensureAnnouncementSchema();
  const targeted = await db.announcement.findFirst({
    where: { annule: false, id: announcementId, audience: "DOCTORANT" },
    select: { id: true },
  });
  if (!targeted) return false;
  await db.announcementReadDoctorant.upsert({
    where: { announcementId_studentId: { announcementId, studentId } },
    update: {},
    create: { announcementId, studentId },
  });
  return true;
}

/**
 * Marque une annonce comme lue (idempotent, écriture légère).
 * Si l'annonce ciblée n'existe pas pour l'étudiant, rien n'est écrit.
 */
export async function markAnnouncementRead(
  student: { id: string; program: string; level: string; group: string },
  announcementId: string,
): Promise<boolean> {
  const targeted = await db.announcement.findFirst({
    where: { annule: false,
      id: announcementId,
      AND: [
        { OR: [{ program: null }, { program: student.program }] },
        { OR: [{ level: null }, { level: student.level }] },
        { OR: [{ group: null }, { group: student.group }] },
      ],
    },
    select: { id: true },
  });
  if (!targeted) return false;
  await db.announcementRead.upsert({
    where: { announcementId_studentId: { announcementId, studentId: student.id } },
    update: {},
    create: { announcementId, studentId: student.id },
  });
  return true;
}

/** Marque toutes les annonces ciblées comme lues (idempotent). */
export async function markAllAnnouncementsRead(student: {
  id: string;
  program: string;
  level: string;
  group: string;
}): Promise<void> {
  const items = await getStudentAnnouncements(student);
  const unreadIds = items.filter((a) => !a.read).map((a) => a.id);
  const unreadIds2 = unreadIds;
  if (unreadIds2.length === 0) return;
  await db.announcementRead.createMany({
    data: unreadIds2.map((announcementId) => ({ announcementId, studentId: student.id })),
  });
}

/**
 * Crée la notification de cloche pour une nouvelle annonce urgente.
 * À appeler par le logiciel de gestion lors de la publication.
 */
/** Taille d'un lot d'écriture des notifications d'annonce urgente. */
export const ANNONCE_URGENTE_LOT_MAX = 1000;

export async function notifyUrgentAnnouncement(announcementId: string): Promise<void> {
  const ann = await db.announcement.findUnique({
    where: { id: announcementId },
    select: { title: true, program: true, level: true, group: true, category: true, annule: true },
  });
  if (!ann || ann.annule || ann.category !== "URGENT") return;
  const where: { program?: string; level?: string; group?: string } = {};
  if (ann.program) where.program = ann.program;
  if (ann.level) where.level = ann.level;
  if (ann.group) where.group = ann.group;
  // Identifiants seuls : jamais Student en entier (20 000 étudiants).
  const students = await db.student.findMany({ where, select: { id: true } });
  // Pour une annonce sans ciblage, tous les étudiants sont concernés.
  if (students.length === 0) return;
  // Écriture par lots : une seule requête de création et une de compteur par lot,
  // au lieu de deux requêtes par étudiant.
  for (let debut = 0; debut < students.length; debut += ANNONCE_URGENTE_LOT_MAX) {
    const lot = students.slice(debut, debut + ANNONCE_URGENTE_LOT_MAX);
    const crees = await db.notification.createManyAndReturn({
      data: lot.map((s) => ({
        studentId: s.id,
        type: "ANNONCE_URGENTE",
        title: "Annonce urgente",
        body: ann.title,
        link: "/annonces",
        important: true,
        dedupeKey: `annonce-urgente:${announcementId}:${s.id}`,
      })),
      select: { studentId: true },
      skipDuplicates: true,
    });
    const idsCrees = crees.map((n) => n.studentId);
    if (idsCrees.length === 0) continue;
    await db.student.updateMany({
      where: { id: { in: idsCrees } },
      data: { unreadNotifs: { increment: 1 } },
    });
  }
}
