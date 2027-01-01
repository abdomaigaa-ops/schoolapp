import "server-only";
import { db } from "@/lib/db";
import { setFuseauActif } from "./fuseau";

/**
 * Lit le fuseau horaire de la configuration centrale (grille horaire reçue et
 * stockée en base) et le pose comme fuseau actif. Aucune valeur par défaut :
 * si aucune grille n'est reçue, le fuseau reste non configuré.
 */
export async function chargerFuseauGrille(): Promise<string | null> {
  try {
    const row = await db.horaireGrille.findFirst({
      where: { fuseau: { not: "" } },
      orderBy: { createdAt: "desc" },
      select: { fuseau: true },
    });
    setFuseauActif(row?.fuseau ?? null);
    return row?.fuseau ?? null;
  } catch {
    setFuseauActif(null);
    return null;
  }
}
