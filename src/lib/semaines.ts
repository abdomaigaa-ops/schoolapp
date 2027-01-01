import "server-only";
import { db } from "@/lib/db";

/**
 * Semaines pédagogiques reçues du central (table SemainePedagogique).
 * L'application ne calcule ni ne fige les numéros : elle n'affiche que les
 * semaines reçues avec `affichee = true` et non annulées.
 */
export type SemainePedagogiqueView = {
  id: string;
  semestre: string;
  numero: number;
  dateDebut: string;
  dateFin: string;
};

/**
 * Semaines affichées du ou des semestres donnés (issus de l'inscription ou
 * des affectations centrales). Sans semestre précis, retourne toutes les
 * semaines affichées par le central. Aucun semestre codé en dur.
 */
export async function getSemainesAffichees(
  semestres?: string | string[] | null,
): Promise<SemainePedagogiqueView[]> {
  const codes = (Array.isArray(semestres) ? semestres : semestres ? [semestres] : []).filter(Boolean);
  try {
    const rows = await db.semainePedagogique.findMany({
      where: {
        affichee: true,
        annule: false,
        ...(codes.length > 0 ? { semestre: { in: codes } } : {}),
      },
      orderBy: [{ semestre: "asc" }, { numero: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      semestre: r.semestre,
      numero: r.numero,
      dateDebut: r.dateDebut,
      dateFin: r.dateFin,
    }));
  } catch {
    return [];
  }
}
