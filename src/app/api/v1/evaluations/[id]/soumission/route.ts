import { ErreurApi, json, reponseErreur } from "@/features/encadrement/server/http";
import { enseignantAffecteUe } from "@/features/notes/server/notes-service";
import { acteurConnecteApi } from "@/features/doctorant/server/auth-route";
import { getLocalCentralClient } from "@/features/doctorant/server/central-client";

export const dynamic = "force-dynamic";

/**
 * Soumettre une évaluation (définitif). Autorisé : notes.soumettre (enseignant
 * responsable de l'UE ou chargé du TP concerné). Un doctorant reçoit 403.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acteur = await acteurConnecteApi();
    if (acteur.type !== "enseignant") {
      throw new ErreurApi(403, "ACCES_REFUSE", "La soumission est réservée à l'enseignant responsable.");
    }
    const { id } = await params;
    const client = getLocalCentralClient();
    const ev = await client.getEvaluation(id);
    if (!ev) throw new ErreurApi(404, "EVALUATION_INTROUVABLE", "Cette évaluation n'existe pas.");
    let autorise = ev.responsable_id === acteur.teacher.id;
    if (!autorise) {
      autorise = await enseignantAffecteUe(acteur.teacher.id, ev.ue);
    }
    if (!autorise) {
      throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas responsable de cette évaluation.");
    }
    const res = await client.soumettreEvaluation(id, {
      acteurId: acteur.teacher.id,
      acteurRole: "enseignant",
    });
    return json({ id: res.id, statut: res.statut, soumis_le: res.soumis_le });
  } catch (error) {
    return reponseErreur(error);
  }
}
