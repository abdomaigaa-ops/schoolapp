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

/** Rejoue les événements persistés pour reconstruire l'entité locale courante. */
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
  statut: "applique" | "doublon" | "obsolete" | "annulation" | "conflit";
  idEvenement: string;
  conflit?: { versionLocale: number; versionEntrante: number; valeursLocale: Record<string, unknown>; valeursEntrante: Record<string, unknown> };
};

async function appliquerSurTables(e: EvenementEntrantInput): Promise<void> {
  const d = (e.donnees ?? {}) as Record<string, any>;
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
  if (e.entite === "etudiant") {
    const id = e.idCentral;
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
        enrollmentStatus: String(d.enrollmentStatus ?? "INSCRIT"),
        startYear: String(d.startYear ?? ""),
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

/** Reçoit un événement central, le persiste sans doublon, retourne le statut. */
export async function recevoirEvenement(e: EvenementEntrantInput): Promise<ResultatReception> {
  // Doublon direct par idEvenement.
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
    await appliquerSurTables(e);
  }

  return {
    statut: resultat.statut,
    idEvenement: e.idEvenement,
    conflit: resultat.conflit,
  };
}

// --- File sortante persistante ---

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

// Re-export pure helper for tests.
export { appliquerModificationLocale };