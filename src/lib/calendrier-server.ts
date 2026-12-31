import "server-only";
import { getBrand } from "./brand";
import { chargerFuseauGrille } from "./fuseau-serveur";
import {
  calendrierDepuisMarque,
  setCalendrierActif,
  type CalendrierPedagogique,
} from "./calendrier";

/**
 * Lit le calendrier pédagogique depuis la configuration en base (via la
 * marque) et le pose comme calendrier actif du rendu. À appeler dans les
 * pages, services et actions serveur avant tout calcul de date.
 * Sans calendrier central complet, retourne null (« non configuré »).
 */
export async function getCalendrierPedagogique(): Promise<CalendrierPedagogique | null> {
  const brand = await getBrand();
  const calendrier = calendrierDepuisMarque(brand);
  setCalendrierActif(calendrier);
  await chargerFuseauGrille();
  return calendrier;
}
