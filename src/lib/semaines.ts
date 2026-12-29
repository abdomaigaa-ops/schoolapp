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

/** Semestre courant des pages (même code que l'en-tête des espaces). */
export const SEMESTRE_COURANT = "S3";

export async function getSemainesAffichees(semestre: string): Promise<SemainePedagogiqueView[]> {
  try {
    const rows = await db.semainePedagogique.findMany({
      where: { semestre, affichee: true, annule: false },
      orderBy: { numero: "asc" },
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
