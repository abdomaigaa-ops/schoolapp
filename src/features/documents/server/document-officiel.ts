import "server-only";
import { db } from "@/lib/db";
import {
  CopieLocaleErreur,
  annulerCopieLocale,
  recevoirCopieLocale,
} from "./copie-locale";

export const DOCUMENT_OFFICIEL_MAX_BYTES = 10 * 1024 * 1024;

export class DocumentOfficielErreur extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DocumentOfficielErreur";
  }
}

function versDocumentErreur(error: unknown): never {
  if (error instanceof CopieLocaleErreur) {
    throw new DocumentOfficielErreur(error.status, error.code, error.message);
  }
  throw error;
}

export type DocumentOfficielEntrant = {
  id: string;
  studentId: string;
  type: string;
  titre: string;
  numero: number;
  nomFichier: string;
  taille: number;
  sha256: string;
  contenu: Uint8Array;
};

type LigneDocument = {
  idCentral: string;
  version: number;
  nomFichier: string;
  taille: number;
  sha256: string;
  statut: string;
  studentId: string | null;
  typeDocument: string | null;
  titre: string | null;
  createdAt: Date;
};

export async function recevoirDocumentOfficiel(input: DocumentOfficielEntrant) {
  const student = await db.student.findUnique({
    where: { id: input.studentId },
    select: { id: true },
  });
  if (!student) {
    throw new DocumentOfficielErreur(422, "ETUDIANT_INCONNU", "L'étudiant cible n'existe pas.");
  }

  const existante = await db.copieLocale.findFirst({
    where: { entite: "DOCUMENT", idCentral: input.id },
    select: { studentId: true, typeDocument: true, titre: true, statut: true },
  });
  if (
    existante &&
    (existante.studentId !== input.studentId ||
      existante.typeDocument !== input.type ||
      existante.titre !== input.titre)
  ) {
    throw new DocumentOfficielErreur(
      409,
      "DOCUMENT_INCOHERENT",
      "Les métadonnées ne correspondent pas au document existant.",
    );
  }
  if (existante?.statut === "ANNULE") {
    throw new DocumentOfficielErreur(410, "DOCUMENT_ANNULE", "Ce document a été annulé.");
  }

  try {
    const result = await recevoirCopieLocale({
      entite: "DOCUMENT",
      idCentral: input.id,
      version: input.numero,
      nomFichier: input.nomFichier,
      typeMime: "application/pdf",
      taille: input.taille,
      sha256: input.sha256,
      contenu: input.contenu,
      studentId: input.studentId,
      typeDocument: input.type,
      titre: input.titre,
    });
    return { duplicate: result.duplicate, numero: result.version };
  } catch (error) {
    versDocumentErreur(error);
  }
}

export async function annulerDocumentOfficiel(id: string) {
  const rows = await db.copieLocale.findMany({
    where: { entite: "DOCUMENT", idCentral: id },
    select: { id: true },
  });
  if (rows.length === 0) {
    throw new DocumentOfficielErreur(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe pas.");
  }
  try {
    const result = await annulerCopieLocale("DOCUMENT", id);
    return { id: result.idCentral, statut: result.statut };
  } catch (error) {
    versDocumentErreur(error);
  }
}

export async function listerDocumentsOfficiels(studentId: string) {
  const rows: LigneDocument[] = await db.copieLocale.findMany({
    where: { entite: "DOCUMENT", studentId },
    orderBy: [{ idCentral: "asc" }, { version: "asc" }],
    select: {
      idCentral: true,
      version: true,
      nomFichier: true,
      taille: true,
      sha256: true,
      statut: true,
      studentId: true,
      typeDocument: true,
      titre: true,
      createdAt: true,
    },
  });
  const parDocument = new Map<string, {
    id: string;
    type: string;
    titre: string;
    statut: string;
    createdAt: Date;
    updatedAt: Date;
    versions: { numero: number; nomFichier: string; taille: number; sha256: string; createdAt: Date }[];
  }>();
  for (const row of rows) {
    let doc = parDocument.get(row.idCentral);
    if (!doc) {
      doc = {
        id: row.idCentral,
        type: row.typeDocument ?? "",
        titre: row.titre ?? "",
        statut: row.statut,
        createdAt: row.createdAt,
        updatedAt: row.createdAt,
        versions: [],
      };
      parDocument.set(row.idCentral, doc);
    }
    doc.statut = row.statut;
    if (row.createdAt > doc.updatedAt) doc.updatedAt = row.createdAt;
    doc.versions.unshift({
      numero: row.version,
      nomFichier: row.nomFichier,
      taille: row.taille,
      sha256: row.sha256,
      createdAt: row.createdAt,
    });
  }
  return [...parDocument.values()].sort(
    (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
  );
}

export async function obtenirFichierDocumentOfficiel(
  studentId: string,
  id: string,
  numero: number,
) {
  const document = await db.copieLocale.findFirst({
    where: { entite: "DOCUMENT", idCentral: id },
    orderBy: { version: "desc" },
    select: { studentId: true, statut: true },
  });
  if (!document || document.studentId !== studentId) {
    throw new DocumentOfficielErreur(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe pas.");
  }
  if (document.statut === "ANNULE") {
    throw new DocumentOfficielErreur(410, "DOCUMENT_ANNULE", "Ce document a été annulé.");
  }

  const version = await db.copieLocale.findUnique({
    where: { entite_idCentral_version: { entite: "DOCUMENT", idCentral: id, version: numero } },
  });
  if (!version) {
    throw new DocumentOfficielErreur(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe pas.");
  }
  if (version.contenu === null) {
    throw new DocumentOfficielErreur(
      503,
      "COPIE_ABSENTE",
      "La copie locale de cette version n'est pas disponible.",
    );
  }
  return version;
}
