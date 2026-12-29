import { acteurConnecte } from "@/features/encadrement/server/auth-route";
import { fichierAccessible } from "@/features/encadrement/server/mail-service";
import { ErreurApi, json, reponseErreur } from "@/features/encadrement/server/http";
import { getFichierMessage } from "@/features/fichiers/server/fichier-service";

export const dynamic = "force-dynamic";

/** Enregistrement d'une pièce jointe dans l'espace Drive / Cloud de l'utilisateur. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acteur = await acteurConnecte();
    const { id } = await params;
    const fichier = await getFichierMessage(id);
    if (!fichier) throw new ErreurApi(404, "FICHIER_INTROUVABLE", "Ce fichier n'existe plus.");
    if (!(await fichierAccessible(acteur, id))) {
      throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à ce fichier.");
    }
    throw new ErreurApi(501, "DRIVE_NON_CONFIGURE", "L'enregistrement dans le Drive n'est pas disponible.");
  } catch (error) {
    return reponseErreur(error);
  }
}
