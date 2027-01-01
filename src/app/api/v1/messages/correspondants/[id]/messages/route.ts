import { acteurConnecte } from "@/features/encadrement/server/auth-route";
import { listMessagesCorrespondant } from "@/features/encadrement/server/mail-service";
import { json, reponseErreur } from "@/features/encadrement/server/http";

export const dynamic = "force-dynamic";

/**
 * Messages échangés avec un correspondant (écran des messages), page suivante
 * via `curseur` = dernier identifiant reçu, recherche via `q`.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acteur = await acteurConnecte();
    const { id } = await params;
    const p = new URL(request.url).searchParams;
    const limite = Number(p.get("limite") ?? "200");
    const data = await listMessagesCorrespondant(acteur, {
      dossier: p.get("dossier"),
      libelle: p.get("libelle"),
      filtre: p.get("filtre"),
      q: p.get("q"),
      correspondant: decodeURIComponent(id),
      curseur: p.get("curseur"),
      limite: Number.isFinite(limite) ? limite : 200,
    });
    return json(data);
  } catch (error) {
    return reponseErreur(error);
  }
}
