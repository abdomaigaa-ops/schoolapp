import { db } from "@/lib/db";
import {
  appliquerEvenement,
  appliquerModificationLocale,
  type EntiteLocale,
  type EvenementEntrant,
  type OperationSync,
} from "../domain/synchronisation";

export type EvenementEntrantInput = {
  idEvenement: string;
  entite: string;
  idCentral: string;
  version: number;
  date: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  auteur?: string;
  annule?: boolean;
};

function versEvenementEntrant(row: {
  idEvenement: string;
  entite: string;
  idCentral: string;
  version: number;
  date: string;
  operation: string;
  donnees: unknown;
  auteur: string | null;
  annule: boolean;
}): EvenementEntrant {
  return {
    idEvenement: row.idEvenement,
    entite: row.entite,
    idCentral: row.idCentral,
    version: row.version,
    date: row.date,
    operation: row.operation as OperationSync,
    donnees: (row.donnees ?? {}) as Record<string, unknown>,
    auteur: row.auteur ?? undefined,
    annule: row.annule,
  };
}

export async function lireEntite(entite: string, idCentral: string): Promise<EntiteLocale | null> {
  const rows = await db.syncEvenementEntrant.findMany({
    where: { entite, idCentral },
    orderBy: { dateReception: "asc" },
  });
  let current: EntiteLocale | null = null;
  for (const row of rows) {
    const res = appliquerEvenement(current, versEvenementEntrant(row), row.dateReception.toISOString());
    current = res.entite;
  }
  return current;
}

export type ResultatReception = {
  statut: "applique" | "doublon" | "obsolete" | "annulation" | "conflit" | "en_attente";
  idEvenement: string;
  conflit?: { versionLocale: number; versionEntrante: number; valeursLocale: Record<string, unknown>; valeursEntrante: Record<string, unknown> };
};

class DependanceManquante extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DependanceManquante";
  }
}

let rejeuEnCours = false;

async function appliquerSurTables(e: EvenementEntrantInput): Promise<void> {
  const d = (e.donnees ?? {}) as Record<string, any>;
  const annulation = e.operation === "annuler" || e.annule === true;

  if (e.entite === "note") {
    const evaluationId = e.idCentral;
    await db.evaluationCentrale.upsert({
      where: { id: evaluationId },
      create: {
        id: evaluationId,
        responsableId: String(d.teacherId ?? ""),
        ue: String(d.code ?? ""),
        ueTitre: String(d.course ?? ""),
        type: "EVAL",
        groupe: String(d.group ?? ""),
        intitule: String(d.evaluation ?? ""),
        etudiants: typeof d.etudiants === "string" ? d.etudiants : "[]",
        statut: String(d.statut ?? "enregistre"),
      },
      update: {
        responsableId: String(d.teacherId ?? ""),
        ue: String(d.code ?? ""),
        ueTitre: String(d.course ?? ""),
        groupe: String(d.group ?? ""),
        intitule: String(d.evaluation ?? ""),
        etudiants: typeof d.etudiants === "string" ? d.etudiants : "[]",
        statut: String(d.statut ?? "enregistre"),
      },
    });
    const notes = Array.isArray(d.notes) ? d.notes : [];
    for (const n of notes) {
      await db.noteEvaluation.upsert({
        where: { evaluationId_etudiantId: { evaluationId, etudiantId: String(n.etudiantId) } },
        create: { evaluationId, etudiantId: String(n.etudiantId), valeur: n.valeur ?? null, updatedBy: String(d.teacherId ?? "") },
        update: { valeur: n.valeur ?? null, updatedBy: String(d.teacherId ?? "") },
      });
    }
    return;
  }

  if (e.entite === "appel") {
    const entries = Array.isArray(d.entries) ? d.entries : [];
    const recordedAt = d.recordedAt ? new Date(d.recordedAt) : new Date();
    for (const entry of entries) {
      await db.sessionAttendance.upsert({
        where: { slotId_studentId: { slotId: String(d.slotId), studentId: String(entry.studentId) } },
        create: {
          slotId: String(d.slotId),
          studentId: String(entry.studentId),
          status: String(entry.status),
          recordedById: String(d.teacherId ?? ""),
          recordedAt,
        },
        update: { status: String(entry.status), recordedById: String(d.teacherId ?? ""), recordedAt },
      });
    }
    return;
  }

  if (e.entite === "message") {
    const conversationId = String(d.conversationId ?? "");
    const conv = await db.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) return;
    const existant = await db.message.findUnique({ where: { id: e.idCentral } });
    if (existant) return;
    await db.message.create({
      data: {
        id: e.idCentral,
        conversationId,
        auteurRole: String(d.auteurRole ?? "enseignant"),
        auteurId: d.auteurId ? String(d.auteurId) : null,
        texte: String(d.texte ?? ""),
        piecesJointes: JSON.stringify(d.pieces ?? []),
        statut: "envoye",
        creeLe: d.creeLe ? new Date(d.creeLe) : new Date(),
      },
    });
    return;
  }

  if (e.entite === "configuration") {
    const id = String(d.id ?? "default");
    await db.configurationEtablissement.upsert({
      where: { id },
      create: { id, document: (d.document ?? {}) as any },
      update: { document: (d.document ?? {}) as any },
    });
    return;
  }

  if (e.entite === "etudiant" || e.entite === "compte") {
    const id = e.idCentral;
    const student = await db.student.findUnique({ where: { id } });
    if (annulation) {
      if (student) await db.student.update({ where: { id }, data: { enrollmentStatus: "DESACTIVE" } });
      await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      return;
    }
    await db.student.upsert({
      where: { id },
      create: {
        id,
        studentNumber: String(d.studentNumber ?? id),
        firstName: String(d.firstName ?? ""),
        lastName: String(d.lastName ?? ""),
        email: String(d.email ?? `${id}@example.com`),
        passwordHash: String(d.passwordHash ?? ""),
        program: String(d.program ?? ""),
        level: String(d.level ?? ""),
        group: String(d.group ?? ""),
        profilDonnees: String(d.profilDonnees ?? "UNIVERSITE_LMD"),
        enrollmentStatus: String(d.enrollmentStatus ?? "INSCRIT"),
        startYear: String(d.startYear ?? ""),
      },
      update: {
        studentNumber: String(d.studentNumber ?? id),
        firstName: String(d.firstName ?? ""),
        lastName: String(d.lastName ?? ""),
        email: String(d.email ?? `${id}@example.com`),
        program: String(d.program ?? ""),
        level: String(d.level ?? ""),
        group: String(d.group ?? ""),
        profilDonnees: String(d.profilDonnees ?? "UNIVERSITE_LMD"),
        enrollmentStatus: String(d.enrollmentStatus ?? "INSCRIT"),
        startYear: String(d.startYear ?? ""),
        ...(d.passwordHash ? { passwordHash: String(d.passwordHash) } : {}),
      },
    });
    if (String(d.enrollmentStatus ?? "INSCRIT") !== "INSCRIT") {
      await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    return;
  }

  if (e.entite === "inscription") {
    const studentId = e.idCentral;
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    if (annulation) {
      await db.student.update({ where: { id: studentId }, data: { enrollmentStatus: "ANNULE" } });
      return;
    }
    await db.student.update({
      where: { id: studentId },
      data: {
        enrollmentStatus: String(d.enrollmentStatus ?? "INSCRIT"),
        program: d.program ? String(d.program) : student.program,
        level: d.level ? String(d.level) : student.level,
        group: d.group ? String(d.group) : student.group,
        startYear: d.startYear ? String(d.startYear) : student.startYear,
      },
    });
    return;
  }

  if (e.entite === "cours") {
    const id = e.idCentral;
    if (annulation) return;
    await db.course.upsert({
      where: { id },
      create: {
        id,
        code: String(d.code ?? id),
        title: String(d.title ?? ""),
        teacher: String(d.teacher ?? ""),
        credits: Number(d.credits ?? 0),
        semester: String(d.semester ?? ""),
        year: String(d.year ?? ""),
        description: String(d.description ?? ""),
      },
      update: {
        code: String(d.code ?? id),
        title: String(d.title ?? ""),
        teacher: String(d.teacher ?? ""),
        credits: Number(d.credits ?? 0),
        semester: String(d.semester ?? ""),
        year: String(d.year ?? ""),
        description: String(d.description ?? ""),
      },
    });
    return;
  }

  if (e.entite === "affectation") {
    const teacherId = String(d.teacherId ?? "");
    const courseId = String(d.courseId ?? "");
    const teacher = await db.teacher.findUnique({ where: { id: teacherId } });
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!teacher || !course) throw new DependanceManquante("enseignant ou cours manquant");
    const groupCode = String(d.groupCode ?? "");
    const modality = String(d.modality ?? "CM");
    const academicYear = String(d.academicYear ?? "");
    const semester = String(d.semester ?? "");
    const existing = await db.teachingAssignment.findFirst({
      where: { teacherId, courseId, groupCode, modality, academicYear, semester },
    });
    if (annulation) {
      if (existing) await db.teachingAssignment.update({ where: { id: existing.id }, data: { status: "REVOQUEE" } });
      return;
    }
    if (existing) {
      await db.teachingAssignment.update({
        where: { id: existing.id },
        data: { status: String(d.status ?? "ACTIVE"), responsibility: String(d.responsibility ?? existing.responsibility), permissionCodes: d.permissionCodes ? JSON.stringify(d.permissionCodes) : existing.permissionCodes },
      });
    } else {
      await db.teachingAssignment.create({
        data: {
          id: e.idCentral,
          teacherId,
          courseId,
          groupCode,
          modality,
          responsibility: String(d.responsibility ?? "RESPONSABLE"),
          academicYear,
          semester,
          status: String(d.status ?? "ACTIVE"),
          permissionCodes: d.permissionCodes ? JSON.stringify(d.permissionCodes) : "[]",
        },
      });
    }
    return;
  }

  if (e.entite === "emploiDuTemps") {
    const courseId = String(d.courseId ?? "");
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!course) throw new DependanceManquante("cours manquant");
    const id = e.idCentral;
    if (annulation) {
      await db.scheduleSlot.updateMany({ where: { id }, data: { cancelled: true } });
      return;
    }
    await db.scheduleSlot.upsert({
      where: { id },
      create: {
        id,
        courseId,
        week: Number(d.week ?? 12),
        day: Number(d.day ?? 1),
        start: String(d.start ?? "08:00"),
        end: String(d.end ?? "10:00"),
        kind: String(d.kind ?? "CM"),
        room: String(d.room ?? ""),
        teacher: String(d.teacher ?? ""),
        group: String(d.group ?? ""),
        semester: String(d.semester ?? ""),
        year: String(d.year ?? ""),
        cancelled: Boolean(d.cancelled ?? false),
        teacherId: d.teacherId ? String(d.teacherId) : null,
      },
      update: {
        courseId,
        week: Number(d.week ?? 12),
        day: Number(d.day ?? 1),
        start: String(d.start ?? "08:00"),
        end: String(d.end ?? "10:00"),
        kind: String(d.kind ?? "CM"),
        room: String(d.room ?? ""),
        teacher: String(d.teacher ?? ""),
        group: String(d.group ?? ""),
        semester: String(d.semester ?? ""),
        year: String(d.year ?? ""),
        cancelled: Boolean(d.cancelled ?? false),
        teacherId: d.teacherId ? String(d.teacherId) : null,
      },
    });
    return;
  }

  if (e.entite === "resultat") {
    const studentId = String(d.studentId ?? "");
    const courseId = String(d.courseId ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!student || !course) throw new DependanceManquante("etudiant ou cours manquant");
    const year = String(d.year ?? "");
    const semester = String(d.semester ?? "");
    if (annulation) {
      await db.grade.deleteMany({ where: { studentId, courseId, year, semester } });
      return;
    }
    const existing = await db.grade.findFirst({ where: { studentId, courseId, year, semester } });
    const data = {
      cc: d.cc !== undefined ? (d.cc === null ? null : Number(d.cc)) : (existing?.cc ?? null),
      tp: d.tp !== undefined ? (d.tp === null ? null : Number(d.tp)) : (existing?.tp ?? null),
      value: d.value !== undefined ? (d.value === null ? null : Number(d.value)) : (existing?.value ?? null),
      retake: d.retake !== undefined ? (d.retake === null ? null : Number(d.retake)) : (existing?.retake ?? null),
      jury: d.jury !== undefined ? (d.jury === null ? null : Number(d.jury)) : (existing?.jury ?? null),
      coefficient: Number(d.coefficient ?? existing?.coefficient ?? 1),
      credits: Number(d.credits ?? existing?.credits ?? 0),
      statutDefaillance: String(d.statutDefaillance ?? existing?.statutDefaillance ?? "NORMAL"),
      motifDefaillance: d.motifDefaillance !== undefined ? (d.motifDefaillance === null ? null : String(d.motifDefaillance)) : (existing?.motifDefaillance ?? null),
      sourceDefaillance: d.sourceDefaillance !== undefined ? (d.sourceDefaillance === null ? null : String(d.sourceDefaillance)) : (existing?.sourceDefaillance ?? null),
      publishedAt: d.publishedAt ? new Date(d.publishedAt) : (existing?.publishedAt ?? null),
    };
    if (existing) {
      await db.grade.update({ where: { id: existing.id }, data });
    } else {
      await db.grade.create({ data: { id: e.idCentral.startsWith("g") ? e.idCentral : undefined, studentId, courseId, year, semester, ...data } });
    }
    return;
  }

  if (e.entite === "absence") {
    const studentId = String(d.studentId ?? e.idCentral.split(":")[0] ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    const date = new Date(d.date);
    if (annulation) {
      await db.absence.deleteMany({ where: { studentId, date } });
      return;
    }
    const existing = await db.absence.findFirst({ where: { studentId, date, start: String(d.start ?? ""), end: String(d.end ?? "") } });
    const data = {
      courseCode: d.courseCode ? String(d.courseCode) : null,
      ecueCode: d.ecueCode ? String(d.ecueCode) : null,
      modalite: d.modalite ? String(d.modalite) : null,
      statutLmd: d.statutLmd ? String(d.statutLmd) : null,
      enregistreeLe: d.enregistreeLe ? new Date(d.enregistreeLe) : null,
      justificatifCode: d.justificatifCode ? String(d.justificatifCode) : null,
      start: String(d.start ?? "08:00"),
      end: String(d.end ?? "10:00"),
      kind: String(d.kind ?? "CM"),
      justified: Boolean(d.justified ?? false),
      pending: Boolean(d.pending ?? false),
      reason: d.reason ? String(d.reason) : null,
    };
    if (existing) {
      await db.absence.update({ where: { id: existing.id }, data });
    } else {
      await db.absence.create({ data: { studentId, date, ...data } });
    }
    return;
  }

  if (e.entite === "convocation") {
    const studentId = String(d.studentId ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    const reference = d.reference ? String(d.reference) : e.idCentral;
    if (annulation) {
      await db.convocation.updateMany({ where: { reference }, data: { status: "Annulée" } });
      return;
    }
    const existing = await db.convocation.findFirst({ where: { reference } });
    const data = {
      date: d.date ? new Date(d.date) : new Date(),
      location: String(d.location ?? ""),
      object: String(d.object ?? "Conseil de discipline"),
      status: String(d.status ?? "Programmée"),
      origin: d.origin ? String(d.origin) : null,
      convenedBy: d.convenedBy ? String(d.convenedBy) : null,
      deadline: d.deadline ? new Date(d.deadline) : null,
    };
    if (existing) {
      await db.convocation.update({ where: { id: existing.id }, data });
    } else {
      await db.convocation.create({ data: { studentId, reference, ...data } });
    }
    return;
  }

  if (e.entite === "sanction") {
    const studentId = String(d.studentId ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    const reference = d.reference ? String(d.reference) : e.idCentral;
    if (annulation) {
      await db.sanction.updateMany({ where: { reference }, data: { status: "Annulée" } });
      return;
    }
    const existing = await db.sanction.findFirst({ where: { reference } });
    const data = {
      date: d.date ? new Date(d.date) : new Date(),
      motif: String(d.motif ?? ""),
      decision: String(d.decision ?? ""),
      status: String(d.status ?? "Active"),
      detailedMotif: d.detailedMotif ? String(d.detailedMotif) : null,
      startDate: d.startDate ? new Date(d.startDate) : null,
      endDate: d.endDate ? new Date(d.endDate) : null,
      appealDelay: d.appealDelay ? String(d.appealDelay) : null,
    };
    if (existing) {
      await db.sanction.update({ where: { id: existing.id }, data });
    } else {
      await db.sanction.create({ data: { studentId, reference, ...data } });
    }
    return;
  }

  const entiteDoc = e.entite.toLowerCase();
  if (entiteDoc === "documentofficiel" || entiteDoc === "document_officiel" || entiteDoc === "document") {
    const d = (e.donnees ?? {}) as Record<string, any>;
    const idCentral = e.idCentral;
    const type = String(d.type ?? d.documentType ?? d.kind ?? "DOCUMENT");
    const studentId = d.studentId ?? d.etudiantId ?? d.idEtudiant ?? null;
    const audience = d.audience ? String(d.audience) : null;
    const annulation = e.operation === "annuler" || e.annule === true;

    if (studentId) {
      const student = await db.student.findUnique({ where: { id: String(studentId) } });
      if (!student) throw new DependanceManquante("etudiant manquant");
    }

    if (annulation) {
      await db.documentOfficiel.updateMany({ where: { idCentral }, data: { etat: "annule" } });
      return;
    }

    const contenuB64 = d.contenu ?? d.content ?? d.contenuBase64 ?? d.file ?? d.fichier ?? d.data;
    if (typeof contenuB64 !== "string" || !contenuB64.trim()) {
      throw new Error("DOCUMENT_INVALIDE: contenu manquant");
    }
    let buffer: Buffer;
    try {
      buffer = Buffer.from(contenuB64, "base64");
    } catch {
      throw new Error("DOCUMENT_INVALIDE: contenu illisible");
    }
    if (buffer.length === 0) throw new Error("DOCUMENT_INVALIDE: contenu vide");

    const tailleMax = 5 * 1024 * 1024;
    const tailleAnnoncee = d.taille ?? d.size ?? d.sizeBytes;
    if (tailleAnnoncee !== undefined && Number(tailleAnnoncee) > tailleMax) {
      throw new Error("DOCUMENT_INVALIDE: taille depassee");
    }
    if (buffer.length > tailleMax) {
      throw new Error("DOCUMENT_INVALIDE: taille depassee");
    }

    const mimeType = String(d.typeMime ?? d.mimeType ?? d.contentType ?? d.mime ?? "application/pdf");
    const typesAcceptes = new Set([
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
      "text/plain",
    ]);
    if (!typesAcceptes.has(mimeType)) {
      throw new Error("DOCUMENT_INVALIDE: type non accepte");
    }

    const empreinteAnnoncee = String(d.sha256 ?? d.empreinte ?? d.hash ?? d.sha ?? "").toLowerCase();
    const { createHash } = await import("node:crypto");
    const empreinteCalculee = createHash("sha256").update(buffer).digest("hex");
    if (!empreinteAnnoncee || empreinteAnnoncee !== empreinteCalculee) {
      throw new Error("DOCUMENT_INVALIDE: empreinte incorrecte");
    }

    const version = Number(e.version ?? d.version ?? 1);
    const existant = await db.documentOfficiel.findUnique({ where: { idCentral_version: { idCentral, version } } });
    if (existant) return;

    await db.documentOfficiel.create({
      data: {
        idCentral,
        type,
        studentId: studentId ? String(studentId) : null,
        audience,
        content: new Uint8Array(buffer),
        mimeType,
        version,
        sha256: empreinteCalculee,
        etat: "disponible",
      },
    });
    return;
  }

  if (e.entite === "annonce") {
    const id = e.idCentral;
    if (annulation) {
      await db.announcement.deleteMany({ where: { id } });
      return;
    }
    await db.announcement.upsert({
      where: { id },
      create: {
        id,
        title: String(d.title ?? ""),
        body: String(d.body ?? ""),
        publishedAt: d.publishedAt ? new Date(d.publishedAt) : new Date(),
        category: String(d.category ?? "INFORMATION"),
        audience: String(d.audience ?? "STUDENT"),
        program: d.program ? String(d.program) : null,
        level: d.level ? String(d.level) : null,
        group: d.group ? String(d.group) : null,
        attachmentName: d.attachmentName ? String(d.attachmentName) : null,
        attachmentSize: d.attachmentSize ? Number(d.attachmentSize) : null,
        attachmentUrl: d.attachmentUrl ? String(d.attachmentUrl) : null,
        actionLabel: d.actionLabel ? String(d.actionLabel) : null,
        actionUrl: d.actionUrl ? String(d.actionUrl) : null,
      },
      update: {
        title: String(d.title ?? ""),
        body: String(d.body ?? ""),
        publishedAt: d.publishedAt ? new Date(d.publishedAt) : new Date(),
        category: String(d.category ?? "INFORMATION"),
        audience: String(d.audience ?? "STUDENT"),
        program: d.program ? String(d.program) : null,
        level: d.level ? String(d.level) : null,
        group: d.group ? String(d.group) : null,
        attachmentName: d.attachmentName ? String(d.attachmentName) : null,
        attachmentSize: d.attachmentSize ? Number(d.attachmentSize) : null,
        attachmentUrl: d.attachmentUrl ? String(d.attachmentUrl) : null,
        actionLabel: d.actionLabel ? String(d.actionLabel) : null,
        actionUrl: d.actionUrl ? String(d.actionUrl) : null,
      },
    });
    return;
  }

  if (e.entite === "signalement") {
    const reference = String(d.reference ?? e.idCentral);
    const existant = await db.scheduleChangeRequest.findUnique({ where: { reference } });
    if (existant) return;
    await db.scheduleChangeRequest.create({
      data: {
        reference,
        slotId: String(d.slotId),
        teacherId: String(d.teacherId),
        type: String(d.type),
        motif: String(d.motif),
        status: String(d.status ?? "EN_ATTENTE"),
        proposedRoom: d.proposedRoom ?? null,
        proposedDay: d.proposedDay ?? null,
        proposedStart: d.proposedStart ?? null,
        proposedEnd: d.proposedEnd ?? null,
        makeupInfo: d.makeupInfo ?? null,
      },
    });
    return;
  }
}

async function rejouerEnAttente() {
  if (rejeuEnCours) return;
  rejeuEnCours = true;
  try {
    let changed = true;
    while (changed) {
      changed = false;
      const enAttente = await db.syncEvenementEntrant.findMany({
        where: { statut: "en_attente" },
        orderBy: { dateReception: "asc" },
      });
      for (const row of enAttente) {
        const e: EvenementEntrantInput = {
          idEvenement: row.idEvenement,
          entite: row.entite,
          idCentral: row.idCentral,
          version: row.version,
          date: row.date,
          operation: row.operation as OperationSync,
          donnees: (row.donnees ?? {}) as Record<string, unknown>,
          auteur: row.auteur ?? undefined,
          annule: row.annule,
        };
        try {
          await appliquerSurTables(e);
          await db.syncEvenementEntrant.update({ where: { idEvenement: row.idEvenement }, data: { statut: "applique" } });
          changed = true;
        } catch (err: any) {
          if (err?.name === "DependanceManquante") {
            // reste en attente
          } else {
            throw err;
          }
        }
      }
    }
  } finally {
    rejeuEnCours = false;
  }
}

export async function recevoirEvenement(e: EvenementEntrantInput): Promise<ResultatReception> {
  await rejouerEnAttente();

  const existant = await db.syncEvenementEntrant.findUnique({ where: { idEvenement: e.idEvenement } });
  if (existant) {
    return { statut: "doublon", idEvenement: e.idEvenement };
  }

  const current = await lireEntite(e.entite, e.idCentral);
  const resultat = appliquerEvenement(current, e, new Date().toISOString());

  try {
    await db.syncEvenementEntrant.create({
      data: {
        idEvenement: e.idEvenement,
        entite: e.entite,
        idCentral: e.idCentral,
        version: e.version,
        date: e.date,
        operation: e.operation,
        donnees: e.donnees as any,
        auteur: e.auteur ?? null,
        annule: e.annule ?? e.operation === "annuler",
        statut: resultat.statut,
      },
    });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return { statut: "doublon", idEvenement: e.idEvenement };
    }
    throw err;
  }

  if (resultat.statut !== "obsolete") {
    try {
      await appliquerSurTables(e);
    } catch (err: any) {
      if (err?.name === "DependanceManquante") {
        await db.syncEvenementEntrant.update({ where: { idEvenement: e.idEvenement }, data: { statut: "en_attente" } });
        await rejouerEnAttente();
        return { statut: "en_attente", idEvenement: e.idEvenement };
      }
      if (err instanceof Error && err.message.startsWith("DOCUMENT_INVALIDE")) {
        await db.syncEvenementEntrant.delete({ where: { idEvenement: e.idEvenement } }).catch(() => {});
        throw err;
      }
      throw err;
    }
  }

  await rejouerEnAttente();

  return {
    statut: resultat.statut,
    idEvenement: e.idEvenement,
    conflit: resultat.conflit,
  };
}

export type ElementSortantInput = {
  cle: string;
  entite: string;
  idCentral?: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  creeLe?: string;
};

export async function enqueuerSortant(input: ElementSortantInput, client: any = db) {
  try {
    return await client.syncFileSortante.create({
      data: {
        cle: input.cle,
        entite: input.entite,
        idCentral: input.idCentral ?? null,
        operation: input.operation,
        donnees: input.donnees as any,
        creeLe: input.creeLe ? new Date(input.creeLe) : new Date(),
      },
    });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return client.syncFileSortante.findUnique({ where: { cle: input.cle } });
    }
    throw err;
  }
}

export async function marquerEnvoyeSortant(cle: string) {
  return db.syncFileSortante.update({
    where: { cle },
    data: { statut: "envoye", tentatives: { increment: 1 } },
  });
}

export async function acquitterSortant(cle: string, acquitteLe?: string) {
  return db.syncFileSortante.update({
    where: { cle },
    data: { statut: "acquitte", acquitteLe: acquitteLe ? new Date(acquitteLe) : new Date() },
  });
}

export async function echecSortant(cle: string, erreur: string) {
  return db.syncFileSortante.update({
    where: { cle },
    data: { statut: "echec", erreur },
  });
}

export async function listerAReenvoyer() {
  return db.syncFileSortante.findMany({
    where: { statut: { not: "acquitte" } },
    orderBy: { creeLe: "asc" },
  });
}

export async function reinitialiserEnvoyeNonAcquittes() {
  return db.syncFileSortante.updateMany({
    where: { statut: "envoye" },
    data: { statut: "en_attente" },
  });
}

export { appliquerModificationLocale };
