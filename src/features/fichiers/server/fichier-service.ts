import "server-only";
import { db } from "@/lib/db";

/** Service de domaine « fichiers » : lecture d'une pièce jointe de messagerie. */
export async function getFichierMessage(id: string) {
  return db.fichierMessage.findUnique({ where: { id } });
}
