import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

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

export async function recevoirDocumentOfficiel(input: DocumentOfficielEntrant) {
  const student = await db.student.findUnique({
    where: { id: input.studentId },
    select: { id: true },
  });
  if (!student) {
    throw new DocumentOfficielErreur(422, "ETUDIANT_INCONNU", "L'étudiant cible n'existe pas.");
  }

  try {
    return await db.$transaction(
      async (tx) => {
        const document = await tx.documentOfficiel.findUnique({
          where: { id: input.id },
        });
        if (
          document &&
          (document.studentId !== input.studentId ||
            document.type !== input.type ||
            document.titre !== input.titre)
        ) {
          throw new DocumentOfficielErreur(
            409,
            "DOCUMENT_INCOHERENT",
            "Les métadonnées ne correspondent pas au document existant.",
          );
        }
        if (document?.statut === "ANNULE") {
          throw new DocumentOfficielErreur(410, "DOCUMENT_ANNULE", "Ce document a été annulé.");
        }

        const duplicate = await tx.documentOfficielVersion.findUnique({
          where: {
            documentId_numero: {
              documentId: input.id,
              numero: input.numero,
            },
          },
        });
        if (duplicate) {
          if (duplicate.sha256 === input.sha256) {
            return { duplicate: true, numero: duplicate.numero };
          }
          throw new DocumentOfficielErreur(
            409,
            "VERSION_EXISTANTE",
            "Cette version existe déjà avec un contenu différent.",
          );
        }

        const derniere = await tx.documentOfficielVersion.findFirst({
          where: { documentId: input.id },
          orderBy: { numero: "desc" },
          select: { numero: true },
        });
        if (input.numero !== (derniere?.numero ?? 0) + 1) {
          throw new DocumentOfficielErreur(
            409,
            "VERSION_INATTENDUE",
            "Les versions doivent être reçues dans l'ordre, sans écraser l'historique.",
          );
        }

        if (!document) {
          await tx.documentOfficiel.create({
            data: {
              id: input.id,
              studentId: input.studentId,
              type: input.type,
              titre: input.titre,
            },
          });
        }
        const version = await tx.documentOfficielVersion.create({
          data: {
            documentId: input.id,
            numero: input.numero,
            nomFichier: input.nomFichier,
            typeMime: "application/pdf",
            taille: input.taille,
            sha256: input.sha256,
            contenu: Buffer.from(input.contenu),
          },
          select: { numero: true },
        });
        return { duplicate: false, numero: version.numero };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof DocumentOfficielErreur) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new DocumentOfficielErreur(
        409,
        "VERSION_CONCURRENT",
        "Une version concurrente existe déjà; relisez l'historique avant de réessayer.",
      );
    }
    throw error;
  }
}

export async function annulerDocumentOfficiel(id: string) {
  return db.$transaction(
    async (tx) => {
      const document = await tx.documentOfficiel.findUnique({
        where: { id },
        select: { id: true, statut: true },
      });
      if (!document) {
        throw new DocumentOfficielErreur(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe pas.");
      }
      if (document.statut !== "ANNULE") {
        await tx.documentOfficiel.update({
          where: { id },
          data: { statut: "ANNULE", annuleLe: new Date() },
        });
      }
      return { id, statut: "ANNULE" as const };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function listerDocumentsOfficiels(studentId: string) {
  return db.documentOfficiel.findMany({
    where: { studentId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      type: true,
      titre: true,
      statut: true,
      createdAt: true,
      updatedAt: true,
      versions: {
        orderBy: { numero: "desc" },
        select: { numero: true, nomFichier: true, taille: true, sha256: true, createdAt: true },
      },
    },
  });
}

export async function obtenirFichierDocumentOfficiel(
  studentId: string,
  id: string,
  numero: number,
) {
  const document = await db.documentOfficiel.findUnique({
    where: { id },
    select: { studentId: true, statut: true },
  });
  if (!document || document.studentId !== studentId) {
    throw new DocumentOfficielErreur(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe pas.");
  }
  if (document.statut === "ANNULE") {
    throw new DocumentOfficielErreur(410, "DOCUMENT_ANNULE", "Ce document a été annulé.");
  }

  const version = await db.documentOfficielVersion.findUnique({
    where: { documentId_numero: { documentId: id, numero } },
  });
  if (!version?.contenu) {
    throw new DocumentOfficielErreur(
      503,
      "COPIE_ABSENTE",
      "La copie locale de cette version n'est pas disponible.",
    );
  }
  return version;
}
