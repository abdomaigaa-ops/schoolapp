import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { verifierAccesAnnonce } from "@/features/annonces/server/annonce-service";
import {
  assertFileForDoctorantAccess,
  assertFileForStudentAccess,
  assertFileForTeacherAccess,
} from "@/features/support-cours/server/support-access";
import { estDoctorant } from "@/features/doctorant/server/moi";

export const COPIE_LOCALE_MAX_BYTES = 10 * 1024 * 1024;

export const ENTITES_COPIE_LOCALE = [
  "CONVOCATION",
  "SANCTION",
  "ANNONCE",
  "FICHIER_COURS",
  "DOCUMENT",
] as const;

export type EntiteCopieLocale = (typeof ENTITES_COPIE_LOCALE)[number];

export function estEntiteCopieLocale(valeur: string): valeur is EntiteCopieLocale {
  return (ENTITES_COPIE_LOCALE as readonly string[]).includes(valeur);
}

export class CopieLocaleErreur extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "CopieLocaleErreur";
  }
}

export type CopieLocaleEntrante = {
  entite: EntiteCopieLocale;
  idCentral: string;
  version: number;
  nomFichier: string;
  typeMime: string;
  taille: number;
  sha256: string;
  contenu: Uint8Array;
  studentId?: string;
  typeDocument?: string;
  titre?: string;
};

/** Reçoit une copie locale versionnée. Une version identique est un rejeu idempotent. */
export async function recevoirCopieLocale(input: CopieLocaleEntrante) {
  try {
    return await db.$transaction(
      async (tx) => {
        const existante = await tx.copieLocale.findUnique({
          where: {
            entite_idCentral_version: {
              entite: input.entite,
              idCentral: input.idCentral,
              version: input.version,
            },
          },
        });
        if (existante) {
          if (existante.sha256 === input.sha256) {
            return { duplicate: true, version: existante.version };
          }
          throw new CopieLocaleErreur(
            409,
            "VERSION_EXISTANTE",
            "Cette version existe déjà avec un contenu différent.",
          );
        }

        const derniere = await tx.copieLocale.findFirst({
          where: { entite: input.entite, idCentral: input.idCentral },
          orderBy: { version: "desc" },
          select: { version: true },
        });
        if (input.version !== (derniere?.version ?? 0) + 1) {
          throw new CopieLocaleErreur(
            409,
            "VERSION_INATTENDUE",
            "Les versions doivent être reçues dans l'ordre, sans écraser l'historique.",
          );
        }

        const creee = await tx.copieLocale.create({
          data: {
            entite: input.entite,
            idCentral: input.idCentral,
            version: input.version,
            nomFichier: input.nomFichier,
            typeMime: input.typeMime,
            taille: input.taille,
            sha256: input.sha256,
            contenu: Buffer.from(input.contenu),
            studentId: input.studentId ?? null,
            typeDocument: input.typeDocument ?? null,
            titre: input.titre ?? null,
          },
          select: { version: true },
        });
        return { duplicate: false, version: creee.version };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof CopieLocaleErreur) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new CopieLocaleErreur(
        409,
        "VERSION_CONCURRENT",
        "Une version concurrente existe déjà; relisez avant de réessayer.",
      );
    }
    throw error;
  }
}

/** Annule sans supprimer : les versions restent en base avec le statut ANNULE. */
export async function annulerCopieLocale(entite: EntiteCopieLocale, idCentral: string) {
  return db.$transaction(
    async (tx) => {
      const rows = await tx.copieLocale.findMany({
        where: { entite, idCentral },
        select: { id: true },
      });
      if (rows.length === 0) {
        throw new CopieLocaleErreur(404, "COPIE_INTROUVABLE", "Cette copie locale n'existe pas.");
      }
      await tx.copieLocale.updateMany({
        where: { entite, idCentral, statut: { not: "ANNULE" } },
        data: { statut: "ANNULE", annuleLe: new Date() },
      });
      return { entite, idCentral, statut: "ANNULE" as const };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Dernière version locale (ou version demandée). null si aucune copie n'existe. */
export async function obtenirCopieLocale(
  entite: EntiteCopieLocale,
  idCentral: string,
  version?: number,
) {
  const copie = await db.copieLocale.findFirst({
    where: {
      entite,
      idCentral,
      ...(version !== undefined ? { version } : {}),
    },
    orderBy: { version: "desc" },
  });
  if (!copie) return null;
  if (copie.statut === "ANNULE") {
    throw new CopieLocaleErreur(410, "COPIE_ANNULEE", "Cette copie locale a été annulée.");
  }
  if (copie.contenu === null) {
    throw new CopieLocaleErreur(
      503,
      "COPIE_ABSENTE",
      "La copie locale de ce fichier n'est pas disponible.",
    );
  }
  return copie;
}

/**
 * Contrôle d'accès d'une copie locale pour l'acteur de session. Renvoie null si
 * l'accès est autorisé, sinon le statut HTTP à répondre.
 */
export async function accesCopieLocale(
  entite: EntiteCopieLocale,
  idCentral: string,
  session: { teacherId: string | null; studentId: string | null },
): Promise<number | null> {
  if (entite === "CONVOCATION" || entite === "SANCTION") {
    if (!session.studentId) return 403;
    const where = {
      studentId: session.studentId,
      OR: [{ id: idCentral }, { reference: idCentral }],
    };
    const trouve =
      entite === "CONVOCATION"
        ? await db.convocation.findFirst({ where, select: { id: true } })
        : await db.sanction.findFirst({ where, select: { id: true } });
    return trouve ? null : 404;
  }
  if (entite === "DOCUMENT") {
    if (!session.studentId) return 403;
    const doc = await db.copieLocale.findFirst({
      where: { entite: "DOCUMENT", idCentral },
      orderBy: { version: "desc" },
      select: { studentId: true },
    });
    return doc && doc.studentId === session.studentId ? null : 404;
  }
  if (entite === "ANNONCE") {
    const acteur = session.teacherId
      ? { type: "ENSEIGNANT" as const, id: session.teacherId }
      : session.studentId
        ? { type: "ETUDIANT" as const, id: session.studentId }
        : null;
    if (!acteur) return 401;
    const acces = await verifierAccesAnnonce(acteur, idCentral);
    return acces.ok ? null : acces.status;
  }
  try {
    if (session.teacherId) {
      await assertFileForTeacherAccess(session.teacherId, idCentral);
    } else if (session.studentId) {
      const etudiant = await db.student.findUnique({
        where: { id: session.studentId },
        select: { level: true },
      });
      if (!etudiant) return 404;
      if (estDoctorant(etudiant)) await assertFileForDoctorantAccess(session.studentId, idCentral);
      else await assertFileForStudentAccess(session.studentId, idCentral);
    } else {
      return 401;
    }
    return null;
  } catch {
    return 404;
  }
}
