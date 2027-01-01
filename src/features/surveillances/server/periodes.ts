import "server-only";
import { db } from "@/lib/db";
import {
  filtrerSurveillancesPeriode,
  type PeriodeSurveillanceView,
} from "../domain/periode";

/**
 * Lit la période de surveillance active reçue du central (table
 * PeriodeSurveillance). Retourne null si aucune période n'est activée.
 */
export async function getPeriodeSurveillanceActive(): Promise<PeriodeSurveillanceView | null> {
  try {
    const p = await db.periodeSurveillance.findFirst({
      where: { active: true, annule: false },
      orderBy: { createdAt: "desc" },
    });
    if (!p) return null;
    return { id: p.id, libelle: p.libelle, du: p.du, au: p.au, active: p.active };
  } catch {
    return null;
  }
}

/** Filter liste selon la période active. Sans période : liste vide. */
export async function filtrerParPeriodeActive<T extends { date: string }>(liste: T[]): Promise<T[]> {
  const periode = await getPeriodeSurveillanceActive();
  return filtrerSurveillancesPeriode(liste, periode);
}
