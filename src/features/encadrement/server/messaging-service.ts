import { db } from "@/lib/db";
import { ErreurApi } from "./http";
import { type PieceJointeView } from "../domain/types";
import { MESSAGE_FICHIER_MAX_BYTES, fichierAccepte, versionDepuisNom } from "../domain/validation";
import type { Acteur } from "./actor";

/**
 * Service de messagerie commun aux espaces (enseignant, étudiant, doctorant).
 * Les routes `/api/v1/conversations` héritées ont été retirées : la messagerie
 * passe par `mail-service.ts` (`/api/v1/messages…`) ; ce module ne garde que le
 * compteur non lus, l'envoi de pièces jointes et les canaux du flux temps réel.
 */

export async function getUnreadCounter(acteur: Pick<Acteur, "role" | "id">): Promise<number> {
  if (acteur.role === "enseignant") {
    return db.message.count({
      where: {
        auteurRole: { in: ["encadre", "administration"] },
        statut: { not: "lu" },
        conversation: { teacherId: acteur.id, teacherFolder: "reception" },
      },
    });
  }
  return db.message.count({
    where: {
      auteurRole: "enseignant",
      statut: { not: "lu" },
      conversation: { studentId: acteur.id, studentFolder: "reception" },
    },
  });
}

export async function uploadFichier(acteur: Acteur, file: File): Promise<PieceJointeView> {
  if (!file || file.size <= 0) {
    throw new ErreurApi(422, "FICHIER_VIDE", "Le fichier est vide.");
  }
  if (file.size > MESSAGE_FICHIER_MAX_BYTES) {
    throw new ErreurApi(413, "FICHIER_TROP_VOLUMINEUX", "Le fichier dépasse la taille maximale autorisée (10 Mo).");
  }
  if (!fichierAccepte(file.name)) {
    throw new ErreurApi(415, "TYPE_FICHIER_REFUSE", "Ce type de fichier n'est pas accepté.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.includes(".") ? file.name.split(".").pop()?.toUpperCase() ?? "Fichier" : "Fichier";
  const type = ext || "Fichier";
  const version = versionDepuisNom(file.name);
  const cree = await db.fichierMessage.create({
    data: {
      nom: file.name.slice(0, 180),
      type,
      taille: file.size,
      version,
      content: buffer,
      uploadedPar: `${acteur.role}:${acteur.id}`,
    },
  });
  return { id: cree.id, nom: cree.nom, type: cree.type, taille: cree.taille, version: cree.version };
}

export function canauxActeur(acteur: Pick<Acteur, "role" | "id">): string[] {
  return [acteur.role === "enseignant" ? `teacher:${acteur.id}` : `student:${acteur.id}`];
}
