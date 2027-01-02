import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getAffectationsMoi } from "@/features/doctorant/server/moi";
import {
  SUPPORT_ALREADY_DELETED_MESSAGE,
  SUPPORT_FOREIGN_DELETE_MESSAGE,
  SUPPORT_MAX_UPLOAD_BYTES,
  analyserSuppressionDossier,
  accordElement,
  canModifyItem,
  compterElementsDirects,
  cheminDestination,
  duplicateNameMessage,
  formatCodeMatiere,
  formatDateHeureNiamey,
  formatDateNiamey,
  formatTailleFichier,
  libellesRole,
  validateSupportName,
  validateUploadedFileName,
  type SupportItemKind,
  type SupportItemMeta,
} from "../domain/rules";
import type {
  SupportCourseView,
  SupportFileItem,
  SupportFolderItem,
  SupportTeacherCourse,
} from "../types";

type DbClient = typeof db | Prisma.TransactionClient;

export class SupportError extends Error {
  status: number;
  code: string;
  title: string;
  detail: string;

  constructor(status: number, code: string, title: string, detail: string) {
    super(detail);
    this.name = "SupportError";
    this.status = status;
    this.code = code;
    this.title = title;
    this.detail = detail;
  }
}

function hasPermission(raw: string, permission: string): boolean {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.includes(permission);
  } catch {
    return false;
  }
}

const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

function invalidElement(detail = SUPPORT_ALREADY_DELETED_MESSAGE) {
  return new SupportError(404, "ELEMENT_INTROUVABLE", "Élément introuvable", detail);
}

function invalidCourse() {
  return new SupportError(404, "MATIERE_INTROUVABLE", "Matière introuvable", "Cette matière est introuvable.");
}

function isUniqueConstraint(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

async function getModalities(client: DbClient, teacherId: string, courseId: string): Promise<string[]> {
  const now = new Date();
  const rows = await client.teachingAssignment.findMany({
    where: {
      teacherId,
      courseId,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    select: { modality: true, permissionCodes: true },
  });
  const modalites = [
    ...new Set(
      rows
        .filter((row) => hasPermission(row.permissionCodes, "ASSIGNMENT_READ"))
        .map((row) => row.modality.trim().toUpperCase())
        .filter(Boolean),
    ),
  ];
  if (modalites.length > 0) return modalites;
  // Les séances de l'emploi du temps donnent aussi accès au support de cours.
  const slots = await client.scheduleSlot.findMany({ where: { teacherId, courseId }, select: { kind: true } });
  return [
    ...new Set(
      slots
        .map((slot) => slot.kind.trim().toUpperCase())
        .filter((kind) => kind === "CM" || kind === "TD" || kind === "TP"),
    ),
  ];
}

async function assertCourseAccess(client: DbClient, teacherId: string, courseId: string): Promise<string[]> {
  const modalities = await getModalities(client, teacherId, courseId);
  if (modalities.length === 0) throw invalidCourse();
  return modalities;
}

export async function getTeacherSupportCourses(teacherId: string): Promise<SupportTeacherCourse[]> {
  const now = new Date();
  const assignments = await db.teachingAssignment.findMany({
    where: {
      teacherId,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    include: { course: { select: { id: true, code: true, title: true } } },
  });

  const parMatiere = new Map<string, { course: { id: string; code: string; title: string }; modalities: string[] }>();
  for (const row of assignments) {
    if (!hasPermission(row.permissionCodes, "ASSIGNMENT_READ")) continue;
    const entree = parMatiere.get(row.courseId) ?? { course: row.course, modalities: [] };
    entree.modalities.push(row.modality);
    parMatiere.set(row.courseId, entree);
  }
  // Les séances de l'emploi du temps enseignant ouvrent aussi le support de cours.
  const scheduleSlots = await db.scheduleSlot.findMany({
    where: { teacherId },
    select: { kind: true, course: { select: { id: true, code: true, title: true } } },
  });
  for (const slot of scheduleSlots) {
    const kind = slot.kind.trim().toUpperCase();
    if (kind !== "CM" && kind !== "TD" && kind !== "TP") continue;
    const entree = parMatiere.get(slot.course.id) ?? { course: slot.course, modalities: [] };
    entree.modalities.push(kind);
    parMatiere.set(slot.course.id, entree);
  }

  return [...parMatiere.values()]
    .map(({ course, modalities }) => {
      const displayCode = formatCodeMatiere(course.code);
      return {
        id: course.id,
        code: course.code,
        displayCode,
        title: course.title,
        labels: libellesRole(modalities),
      };
    })
    .sort((a, b) => collator.compare(a.displayCode, b.displayCode) || collator.compare(a.title, b.title));
}

async function buildSupportCourseView(
  course: { id: string; code: string; title: string },
  labels: string[],
  folderId: string | null,
  ownerId: string | null,
): Promise<SupportCourseView> {
  const rows = await db.supportItem.findMany({
    where: { courseId: course.id },
    select: {
      id: true,
      parentId: true,
      kind: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      createdById: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const byId = new Map(rows.map((row) => [row.id, row] as const));
  const metaRows: SupportItemMeta[] = rows.map((row) => ({
    id: row.id,
    parentId: row.parentId,
    kind: row.kind as SupportItemKind,
    name: row.name,
    createdById: row.createdById,
  }));

  let folderMissing = false;
  let folderRow = null as (typeof rows)[number] | null;
  if (folderId) {
    const trouve = byId.get(folderId);
    if (!trouve || trouve.kind !== "FOLDER") {
      folderMissing = true;
    } else {
      folderRow = trouve;
    }
  }

  const chemin: { id: string; name: string }[] = [];
  if (folderRow) {
    const vus = new Set<string>();
    let courant: (typeof rows)[number] | null = folderRow;
    while (courant && !vus.has(courant.id)) {
      vus.add(courant.id);
      chemin.unshift({ id: courant.id, name: courant.name });
      courant = courant.parentId ? (byId.get(courant.parentId) ?? null) : null;
    }
  }
  const parentRow = folderRow?.parentId ? (byId.get(folderRow.parentId) ?? null) : null;
  const parentFolder = parentRow ? { id: parentRow.id, name: parentRow.name } : null;

  const currentParentId = folderRow?.id ?? null;
  const children = rows.filter((row) => row.parentId === currentParentId);
  const referenceYear = new Date().getFullYear();

  const folders: SupportFolderItem[] = children
    .filter((row) => row.kind === "FOLDER")
    .sort((a, b) => collator.compare(a.name, b.name))
    .map((row) => {
      const analyse = ownerId
        ? analyserSuppressionDossier(ownerId, row.id, metaRows)
        : { count: 0, containsForeign: false, allowed: true };
      return {
        id: row.id,
        kind: "FOLDER" as const,
        name: row.name,
        owned: ownerId ? canModifyItem(ownerId, row) : false,
        createdAt: row.createdAt.toISOString(),
        dateLabel: formatDateNiamey(row.createdAt, referenceYear),
        dateTimeLabel: formatDateHeureNiamey(row.createdAt),
        descendantCount: analyse.count,
        containsForeign: analyse.containsForeign,
        elementCount: compterElementsDirects(metaRows, row.id),
      };
    });

  const files: SupportFileItem[] = children
    .filter((row) => row.kind === "FILE")
    .sort((a, b) => collator.compare(a.name, b.name))
    .map((row) => ({
      id: row.id,
      kind: "FILE" as const,
      name: row.name,
      owned: ownerId ? canModifyItem(ownerId, row) : false,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      sizeLabel: formatTailleFichier(row.sizeBytes),
      createdAt: row.createdAt.toISOString(),
      dateLabel: formatDateNiamey(row.createdAt, referenceYear),
      dateTimeLabel: formatDateHeureNiamey(row.createdAt),
    }));

  const displayCode = formatCodeMatiere(course.code);
  return {
    course: { id: course.id, code: course.code, displayCode, title: course.title },
    labels,
    folder: folderRow ? { id: folderRow.id, name: folderRow.name } : null,
    parentFolder,
    folderPath: chemin,
    folders,
    files,
    totalChildren: folders.length + files.length,
    folderMissing,
  };
}

export async function getTeacherSupportCourseView(
  teacherId: string,
  courseId: string,
  folderId?: string | null,
): Promise<SupportCourseView | null> {
  const modalities = await getModalities(db, teacherId, courseId);
  if (modalities.length === 0) return null;
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, code: true, title: true },
  });
  if (!course) return null;
  return buildSupportCourseView(course, libellesRole(modalities), folderId ?? null, teacherId);
}

async function getStudentCourseModalities(
  studentId: string,
  courseId: string,
): Promise<string[] | null> {
  const student = await db.student.findUnique({ where: { id: studentId }, select: { group: true } });
  if (!student) return null;
  const now = new Date();
  const rows = await db.teachingAssignment.findMany({
    where: {
      courseId,
      groupCode: student.group,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    select: { modality: true },
  });
  if (rows.length === 0) return null;
  return [...new Set(rows.map((row) => row.modality.trim().toUpperCase()).filter(Boolean))];
}

export async function getStudentSupportCourses(studentId: string): Promise<SupportTeacherCourse[]> {
  const student = await db.student.findUnique({ where: { id: studentId }, select: { group: true } });
  if (!student) return [];
  const now = new Date();
  const assignments = await db.teachingAssignment.findMany({
    where: {
      groupCode: student.group,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    include: { course: { select: { id: true, code: true, title: true } } },
  });

  const parMatiere = new Map<string, { course: { id: string; code: string; title: string }; modalities: string[] }>();
  for (const row of assignments) {
    const entree = parMatiere.get(row.courseId) ?? { course: row.course, modalities: [] };
    entree.modalities.push(row.modality);
    parMatiere.set(row.courseId, entree);
  }

  return [...parMatiere.values()]
    .map(({ course, modalities }) => ({
      id: course.id,
      code: course.code,
      displayCode: formatCodeMatiere(course.code),
      title: course.title,
      labels: libellesRole(modalities),
    }))
    .sort((a, b) => collator.compare(a.displayCode, b.displayCode) || collator.compare(a.title, b.title));
}

export async function getStudentSupportCourseView(
  studentId: string,
  courseId: string,
  folderId?: string | null,
): Promise<SupportCourseView | null> {
  const modalities = await getStudentCourseModalities(studentId, courseId);
  if (modalities === null) return null;
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, code: true, title: true },
  });
  if (!course) return null;
  return buildSupportCourseView(course, libellesRole(modalities), folderId ?? null, null);
}

export async function getFileForStudentDownload(studentId: string, fileId: string) {
  const student = await db.student.findUnique({ where: { id: studentId }, select: { group: true } });
  if (!student) throw invalidElement();
  const file = await db.supportItem.findUnique({
    where: { id: fileId },
    select: {
      id: true,
      courseId: true,
      kind: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      content: true,
    },
  });
  if (!file || file.kind !== "FILE") throw invalidElement();
  const now = new Date();
  const assignments = await db.teachingAssignment.findMany({
    where: {
      courseId: file.courseId,
      groupCode: student.group,
      status: "ACTIVE",
      AND: [
        { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
        { OR: [{ validTo: null }, { validTo: { gte: now } }] },
      ],
    },
    select: { id: true },
  });
  if (assignments.length === 0) throw invalidElement();
  if (!file.content) throw invalidElement();
  return file;
}

async function verifyParentFolder(client: DbClient, courseId: string, parentId: string | null | undefined) {
  if (!parentId) return null;
  const parent = await client.supportItem.findFirst({
    where: { id: parentId, courseId, kind: "FOLDER" },
    select: { id: true, parentId: true, name: true },
  });
  if (!parent) {
    throw new SupportError(
      404,
      "DOSSIER_INTROUVABLE",
      "Dossier introuvable",
      "Le dossier de destination a été supprimé. La liste a été mise à jour.",
    );
  }
  return parent;
}

export async function createFolder(teacherId: string, input: { courseId: string; parentId?: string | null; name: string }) {
  const validation = validateSupportName(input.name, "FOLDER");
  if (!validation.ok) throw new SupportError(422, "NOM_INVALIDE", "Nom invalide", validation.error);
  const parentId = input.parentId ?? null;

  try {
    return await db.$transaction(async (tx) => {
      await assertCourseAccess(tx, teacherId, input.courseId);
      await verifyParentFolder(tx, input.courseId, parentId);
      const doublon = await tx.supportItem.findFirst({
        where: {
          courseId: input.courseId,
          parentId,
          kind: "FOLDER",
          nameKey: validation.nameKey,
        },
        select: { id: true },
      });
      if (doublon) {
        throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FOLDER", validation.name));
      }
      const item = await tx.supportItem.create({
        data: {
          courseId: input.courseId,
          parentId,
          parentKey: parentId ?? "ROOT",
          kind: "FOLDER",
          name: validation.name,
          nameKey: validation.nameKey,
          createdById: teacherId,
        },
        select: { id: true, name: true },
      });
      return { id: item.id, name: item.name, kind: "FOLDER" as const };
    });
  } catch (error) {
    if (error instanceof SupportError) throw error;
    if (isUniqueConstraint(error)) {
      throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FOLDER", validation.name));
    }
    throw error;
  }
}

export async function renameFolder(teacherId: string, folderId: string, name: string) {
  return renameItem(teacherId, folderId, "FOLDER", name);
}

export async function renameFile(teacherId: string, fileId: string, name: string) {
  return renameItem(teacherId, fileId, "FILE", name);
}

async function renameItem(teacherId: string, itemId: string, kind: SupportItemKind, rawName: string) {
  const validation = validateSupportName(rawName, kind);
  if (!validation.ok) throw new SupportError(422, "NOM_INVALIDE", "Nom invalide", validation.error);

  try {
    return await db.$transaction(async (tx) => {
      const item = await tx.supportItem.findUnique({
        where: { id: itemId },
        select: { id: true, courseId: true, parentId: true, kind: true, name: true, nameKey: true, createdById: true },
      });
      if (!item || item.kind !== kind) throw invalidElement();
      await assertCourseAccess(tx, teacherId, item.courseId);
      if (!canModifyItem(teacherId, item)) {
        throw new SupportError(
          403,
          "ELEMENT_PROTEGE",
          "Action interdite",
          "Seul l'enseignant qui a ajouté cet élément peut le modifier.",
        );
      }
      if (item.name === validation.name && item.nameKey === validation.nameKey) {
        return { id: item.id, name: item.name, kind };
      }
      const doublon = await tx.supportItem.findFirst({
        where: {
          courseId: item.courseId,
          parentId: item.parentId,
          kind,
          nameKey: validation.nameKey,
          NOT: { id: item.id },
        },
        select: { id: true },
      });
      if (doublon) {
        throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage(kind, validation.name));
      }
      const updated = await tx.supportItem.update({
        where: { id: item.id },
        data: { name: validation.name, nameKey: validation.nameKey },
        select: { id: true, name: true },
      });
      return { id: updated.id, name: updated.name, kind };
    });
  } catch (error) {
    if (error instanceof SupportError) throw error;
    if (isUniqueConstraint(error)) {
      throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage(kind, validation.name));
    }
    throw error;
  }
}

export async function deleteFolder(teacherId: string, folderId: string) {
  return db.$transaction(async (tx) => {
    const folder = await tx.supportItem.findUnique({
      where: { id: folderId },
      select: { id: true, courseId: true, kind: true, createdById: true },
    });
    if (!folder || folder.kind !== "FOLDER") throw invalidElement();
    await assertCourseAccess(tx, teacherId, folder.courseId);
    if (!canModifyItem(teacherId, folder)) {
      throw new SupportError(
        403,
        "ELEMENT_PROTEGE",
        "Action interdite",
        "Seul l'enseignant qui a ajouté cet élément peut le supprimer.",
      );
    }
    const rows = await tx.supportItem.findMany({
      where: { courseId: folder.courseId },
      select: { id: true, parentId: true, kind: true, name: true, createdById: true },
    });
    const metaRows: SupportItemMeta[] = rows.map((row) => ({
      id: row.id,
      parentId: row.parentId,
      kind: row.kind as SupportItemKind,
      name: row.name,
      createdById: row.createdById,
    }));
    const analyse = analyserSuppressionDossier(teacherId, folderId, metaRows);
    if (!analyse.allowed || analyse.containsForeign) {
      throw new SupportError(
        409,
        "SUPPRESSION_IMPOSSIBLE",
        "Suppression impossible",
        SUPPORT_FOREIGN_DELETE_MESSAGE,
      );
    }
    await tx.supportItem.delete({ where: { id: folderId } });
    return { ok: true as const, deletedCount: analyse.count + 1, summary: accordElement(analyse.count) };
  });
}

export async function deleteFile(teacherId: string, fileId: string) {
  return db.$transaction(async (tx) => {
    const file = await tx.supportItem.findUnique({
      where: { id: fileId },
      select: { id: true, courseId: true, kind: true, createdById: true },
    });
    if (!file || file.kind !== "FILE") throw invalidElement();
    await assertCourseAccess(tx, teacherId, file.courseId);
    if (!canModifyItem(teacherId, file)) {
      throw new SupportError(
        403,
        "ELEMENT_PROTEGE",
        "Action interdite",
        "Seul l'enseignant qui a ajouté cet élément peut le supprimer.",
      );
    }
    await tx.supportItem.delete({ where: { id: file.id } });
    return { ok: true as const, deletedCount: 1 };
  });
}

export async function uploadFile(
  teacherId: string,
  input: {
    courseId: string;
    parentId?: string | null;
    fileName: string;
    mimeType?: string | null;
    content: Uint8Array;
  },
) {
  const validation = validateUploadedFileName(input.fileName);
  if (!validation.ok) throw new SupportError(422, "NOM_INVALIDE", "Nom invalide", validation.error);
  const size = input.content.byteLength;
  if (size > SUPPORT_MAX_UPLOAD_BYTES) {
    throw new SupportError(413, "FICHIER_TROP_LOURD", "Fichier trop lourd", "Le fichier dépasse 50 Mo.");
  }
  const parentId = input.parentId ?? null;
  const mimeType = (input.mimeType ?? "").trim() || "application/octet-stream";

  try {
    return await db.$transaction(async (tx) => {
      await assertCourseAccess(tx, teacherId, input.courseId);
      await verifyParentFolder(tx, input.courseId, parentId);
      const doublon = await tx.supportItem.findFirst({
        where: {
          courseId: input.courseId,
          parentId,
          kind: "FILE",
          nameKey: validation.nameKey,
        },
        select: { id: true },
      });
      if (doublon) {
        throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FILE", validation.name));
      }
      const item = await tx.supportItem.create({
        data: {
          courseId: input.courseId,
          parentId,
          parentKey: parentId ?? "ROOT",
          kind: "FILE",
          name: validation.name,
          nameKey: validation.nameKey,
          mimeType,
          sizeBytes: size,
          content: new Uint8Array(input.content),
          createdById: teacherId,
        },
        select: { id: true, name: true, sizeBytes: true },
      });
      return {
        id: item.id,
        name: item.name,
        kind: "FILE" as const,
        sizeBytes: item.sizeBytes ?? size,
      };
    });
  } catch (error) {
    if (error instanceof SupportError) throw error;
    if (isUniqueConstraint(error)) {
      throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FILE", validation.name));
    }
    throw error;
  }
}

export async function getFileForDownload(teacherId: string, fileId: string) {
  const file = await db.supportItem.findUnique({
    where: { id: fileId },
    select: {
      id: true,
      courseId: true,
      kind: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      content: true,
    },
  });
  if (!file || file.kind !== "FILE") throw invalidElement();
  const modalities = await getModalities(db, teacherId, file.courseId);
  if (modalities.length === 0) throw invalidElement();
  if (!file.content) throw invalidElement();
  return file;
}

export function contentDispositionAttachment(fileName: string): string {
  // Nom ASCII de repli + nom UTF-8 (RFC 5987) pour conserver les accents.
  const ascii = fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/["\\\r\n]/g, "_")
    .replace(/[^\x20-\x7e]/g, "_");
  const utf8 = encodeURIComponent(fileName).replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

export function destinationForUpload(courseTitle: string, folderPath: readonly { name: string }[]): string {
  return cheminDestination(
    courseTitle,
    folderPath.map((f) => f.name),
  );
}



// ---------------------------------------------------------------------------
// Supports de cours — Espace doctorant (chargé de TP/TD)
// ---------------------------------------------------------------------------

async function getDoctorantAffectationUes(studentId: string): Promise<Set<string>> {
  const affs = await getAffectationsMoi({ id: studentId });
  const ues = new Set<string>();
  for (const a of affs) {
    if (a.statut !== "active" && a.statut !== "a_venir") continue;
    ues.add(a.ue.trim().toUpperCase());
  }
  return ues;
}

async function assertDoctorantCourseAccess(client: any, studentId: string, courseId: string): Promise<string[]> {
  const course = await client.course.findUnique({ where: { id: courseId }, select: { code: true } });
  if (!course) throw invalidCourse();
  const ues = await getDoctorantAffectationUes(studentId);
  if (!ues.has(course.code.trim().toUpperCase())) throw invalidCourse();
  const affs = await getAffectationsMoi({ id: studentId });
  const modalites = [
    ...new Set(
      affs
        .filter((a) => a.statut === "active" || a.statut === "a_venir")
        .filter((a) => a.ue.trim().toUpperCase() === course.code.trim().toUpperCase())
        .map((a) => a.type),
    ),
  ];
  return modalites.length > 0 ? modalites : ["TP"];
}

export async function getDoctorantSupportCourses(studentId: string): Promise<SupportTeacherCourse[]> {
  const affs = await getAffectationsMoi({ id: studentId });
  const actives = affs.filter((a) => a.statut === "active" || a.statut === "a_venir");
  const parUe = new Map<string, { ue: string; titre: string; types: Set<string> }>();
  for (const a of actives) {
    const entree = parUe.get(a.ue) ?? { ue: a.ue, titre: a.ueTitre, types: new Set() };
    entree.types.add(a.type);
    parUe.set(a.ue, entree);
  }
  const result: SupportTeacherCourse[] = [];
  for (const { ue, titre, types } of parUe.values()) {
    const course = await db.course.findFirst({ where: { code: ue }, select: { id: true, code: true, title: true } });
    if (!course) continue;
    result.push({
      id: course.id,
      code: course.code,
      displayCode: formatCodeMatiere(course.code),
      title: course.title || titre,
      labels: libellesRole([...types]),
    });
  }
  return result.sort((a, b) => collator.compare(a.displayCode, b.displayCode) || collator.compare(a.title, b.title));
}

export async function getDoctorantSupportCourseView(
  studentId: string,
  courseId: string,
  folderId?: string | null,
): Promise<SupportCourseView | null> {
  const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true, code: true, title: true } });
  if (!course) return null;
  const affs = await getAffectationsMoi({ id: studentId });
  const activeForCourse = affs.filter(
    (a) => (a.statut === "active" || a.statut === "a_venir") && a.ue.trim().toUpperCase() === course.code.trim().toUpperCase(),
  );
  if (activeForCourse.length === 0) return null;
  const modalites = [...new Set(activeForCourse.map((a) => a.type))];
  return buildSupportCourseView(course, libellesRole(modalites), folderId ?? null, studentId);
}

export async function createFolderDoctorant(studentId: string, input: { courseId: string; parentId?: string | null; name: string }) {
  const validation = validateSupportName(input.name, "FOLDER");
  if (!validation.ok) throw new SupportError(422, "NOM_INVALIDE", "Nom invalide", validation.error);
  const parentId = input.parentId ?? null;
  try {
    return await db.$transaction(async (tx) => {
      await assertDoctorantCourseAccess(tx, studentId, input.courseId);
      await verifyParentFolder(tx, input.courseId, parentId);
      const doublon = await tx.supportItem.findFirst({
        where: { courseId: input.courseId, parentId, kind: "FOLDER", nameKey: validation.nameKey },
        select: { id: true },
      });
      if (doublon) throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FOLDER", validation.name));
      const item = await tx.supportItem.create({
        data: {
          courseId: input.courseId,
          parentId,
          parentKey: parentId ?? "ROOT",
          kind: "FOLDER",
          name: validation.name,
          nameKey: validation.nameKey,
          createdById: studentId,
        },
        select: { id: true, name: true },
      });
      return { id: item.id, name: item.name, kind: "FOLDER" as const };
    });
  } catch (error) {
    if (error instanceof SupportError) throw error;
    if (isUniqueConstraint(error)) throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FOLDER", validation.name));
    throw error;
  }
}

export async function renameFolderDoctorant(studentId: string, folderId: string, name: string) {
  return renameItemDoctorant(studentId, folderId, "FOLDER", name);
}

export async function renameFileDoctorant(studentId: string, fileId: string, name: string) {
  return renameItemDoctorant(studentId, fileId, "FILE", name);
}

async function renameItemDoctorant(studentId: string, itemId: string, kind: SupportItemKind, rawName: string) {
  const validation = validateSupportName(rawName, kind);
  if (!validation.ok) throw new SupportError(422, "NOM_INVALIDE", "Nom invalide", validation.error);
  try {
    return await db.$transaction(async (tx) => {
      const item = await tx.supportItem.findUnique({
        where: { id: itemId },
        select: { id: true, courseId: true, parentId: true, kind: true, name: true, nameKey: true, createdById: true },
      });
      if (!item || item.kind !== kind) throw invalidElement();
      await assertDoctorantCourseAccess(tx, studentId, item.courseId);
      if (!canModifyItem(studentId, item)) {
        throw new SupportError(403, "ELEMENT_PROTEGE", "Action interdite", "Seul l'utilisateur qui a ajouté cet élément peut le modifier.");
      }
      if (item.name === validation.name && item.nameKey === validation.nameKey) return { id: item.id, name: item.name, kind };
      const doublon = await tx.supportItem.findFirst({
        where: { courseId: item.courseId, parentId: item.parentId, kind, nameKey: validation.nameKey, NOT: { id: item.id } },
        select: { id: true },
      });
      if (doublon) throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage(kind, validation.name));
      const updated = await tx.supportItem.update({ where: { id: item.id }, data: { name: validation.name, nameKey: validation.nameKey }, select: { id: true, name: true } });
      return { id: updated.id, name: updated.name, kind };
    });
  } catch (error) {
    if (error instanceof SupportError) throw error;
    if (isUniqueConstraint(error)) throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage(kind, validation.name));
    throw error;
  }
}

export async function deleteFolderDoctorant(studentId: string, folderId: string) {
  return db.$transaction(async (tx) => {
    const folder = await tx.supportItem.findUnique({ where: { id: folderId }, select: { id: true, courseId: true, kind: true, createdById: true } });
    if (!folder || folder.kind !== "FOLDER") throw invalidElement();
    await assertDoctorantCourseAccess(tx, studentId, folder.courseId);
    if (!canModifyItem(studentId, folder)) throw new SupportError(403, "ELEMENT_PROTEGE", "Action interdite", "Seul l'utilisateur qui a ajouté cet élément peut le supprimer.");
    const rows = await tx.supportItem.findMany({ where: { courseId: folder.courseId }, select: { id: true, parentId: true, kind: true, name: true, createdById: true } });
    const metaRows: SupportItemMeta[] = rows.map((row) => ({ id: row.id, parentId: row.parentId, kind: row.kind as SupportItemKind, name: row.name, createdById: row.createdById }));
    const analyse = analyserSuppressionDossier(studentId, folderId, metaRows);
    if (!analyse.allowed || analyse.containsForeign) throw new SupportError(409, "SUPPRESSION_IMPOSSIBLE", "Suppression impossible", SUPPORT_FOREIGN_DELETE_MESSAGE);
    await tx.supportItem.delete({ where: { id: folderId } });
    return { ok: true as const, deletedCount: analyse.count + 1, summary: accordElement(analyse.count) };
  });
}

export async function deleteFileDoctorant(studentId: string, fileId: string) {
  return db.$transaction(async (tx) => {
    const file = await tx.supportItem.findUnique({ where: { id: fileId }, select: { id: true, courseId: true, kind: true, createdById: true } });
    if (!file || file.kind !== "FILE") throw invalidElement();
    await assertDoctorantCourseAccess(tx, studentId, file.courseId);
    if (!canModifyItem(studentId, file)) throw new SupportError(403, "ELEMENT_PROTEGE", "Action interdite", "Seul l'utilisateur qui a ajouté cet élément peut le supprimer.");
    await tx.supportItem.delete({ where: { id: file.id } });
    return { ok: true as const, deletedCount: 1 };
  });
}

export async function uploadFileDoctorant(studentId: string, input: { courseId: string; parentId?: string | null; fileName: string; mimeType?: string | null; content: Uint8Array }) {
  const validation = validateUploadedFileName(input.fileName);
  if (!validation.ok) throw new SupportError(422, "NOM_INVALIDE", "Nom invalide", validation.error);
  const size = input.content.byteLength;
  if (size > SUPPORT_MAX_UPLOAD_BYTES) throw new SupportError(413, "FICHIER_TROP_LOURD", "Fichier trop lourd", "Le fichier dépasse 50 Mo.");
  const parentId = input.parentId ?? null;
  const mimeType = (input.mimeType ?? "").trim() || "application/octet-stream";
  try {
    return await db.$transaction(async (tx) => {
      await assertDoctorantCourseAccess(tx, studentId, input.courseId);
      await verifyParentFolder(tx, input.courseId, parentId);
      const doublon = await tx.supportItem.findFirst({ where: { courseId: input.courseId, parentId, kind: "FILE", nameKey: validation.nameKey }, select: { id: true } });
      if (doublon) throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FILE", validation.name));
      const item = await tx.supportItem.create({
        data: {
          courseId: input.courseId,
          parentId,
          parentKey: parentId ?? "ROOT",
          kind: "FILE",
          name: validation.name,
          nameKey: validation.nameKey,
          mimeType,
          sizeBytes: size,
          content: new Uint8Array(input.content),
          createdById: studentId,
        },
        select: { id: true, name: true, sizeBytes: true },
      });
      return { id: item.id, name: item.name, kind: "FILE" as const, sizeBytes: item.sizeBytes ?? size };
    });
  } catch (error) {
    if (error instanceof SupportError) throw error;
    if (isUniqueConstraint(error)) throw new SupportError(409, "DOUBLON", "Doublon", duplicateNameMessage("FILE", validation.name));
    throw error;
  }
}

export async function getFileForDoctorantDownload(studentId: string, fileId: string) {
  const file = await db.supportItem.findUnique({ where: { id: fileId }, select: { id: true, courseId: true, kind: true, name: true, mimeType: true, sizeBytes: true, content: true } });
  if (!file || file.kind !== "FILE") throw invalidElement();
  const affs = await getAffectationsMoi({ id: studentId });
  const activeUes = new Set(affs.filter((a) => a.statut === "active" || a.statut === "a_venir").map((a) => a.ue.trim().toUpperCase()));
  const course = await db.course.findUnique({ where: { id: file.courseId }, select: { code: true } });
  if (!course || !activeUes.has(course.code.trim().toUpperCase())) throw invalidElement();
  if (!file.content) throw invalidElement();
  return file;
}

// ---------------------------------------------------------------------------
// Lecteur de documents intégré — fichiers d'une matière (lecture, pas téléchargement)
// ---------------------------------------------------------------------------

export type SupportCourseFileRef = {
  id: string;
  name: string;
  sizeBytes: number | null;
};

async function listSupportCourseFiles(courseId: string): Promise<SupportCourseFileRef[]> {
  return db.supportItem.findMany({
    where: { courseId, kind: "FILE" },
    select: { id: true, name: true, sizeBytes: true },
    orderBy: { name: "asc" },
  });
}

/** Fichiers de la matière accessibles à l'enseignant, pour le lecteur intégré. */
export async function getSupportCourseFilesForTeacher(
  teacherId: string,
  courseId: string,
): Promise<SupportCourseFileRef[] | null> {
  const modalities = await getModalities(db, teacherId, courseId);
  if (modalities.length === 0) return null;
  return listSupportCourseFiles(courseId);
}

/** Fichiers de la matière accessibles à l'étudiant, pour le lecteur intégré. */
export async function getSupportCourseFilesForStudent(
  studentId: string,
  courseId: string,
): Promise<SupportCourseFileRef[] | null> {
  const modalities = await getStudentCourseModalities(studentId, courseId);
  if (modalities === null) return null;
  return listSupportCourseFiles(courseId);
}

/** Fichiers de la matière accessibles au doctorant (UE affectée), pour le lecteur intégré. */
export async function getSupportCourseFilesForDoctorant(
  studentId: string,
  courseId: string,
): Promise<SupportCourseFileRef[] | null> {
  const course = await db.course.findUnique({ where: { id: courseId }, select: { code: true } });
  if (!course) return null;
  const ues = await getDoctorantAffectationUes(studentId);
  if (!ues.has(course.code.trim().toUpperCase())) return null;
  return listSupportCourseFiles(courseId);
}
