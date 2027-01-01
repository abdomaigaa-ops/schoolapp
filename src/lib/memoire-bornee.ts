/**
 * Structures en mémoire bornées : évitent une croissance illimitée des limites
 * de débit et des clés d'idempotence par instance de serveur.
 * Ce ne sont pas des verrous partagés entre instances : une table ou un cache
 * partagé reste nécessaire en multi-instance (voir docs/AUDIT-QUALITE-2027-01.md).
 */

/** Plafond par défaut du nombre de clés d'un ensemble ou d'une table. */
export const PLAFOND_CLES = 5_000;

/** Ajoute une clé et retire les plus anciennes (ordre d'insertion) au-delà du plafond. */
export function ajouterBorne(
  ensemble: Set<string>,
  cle: string,
  plafond: number = PLAFOND_CLES,
): void {
  // Réinsère en fin pour que l'ordre reflète la dernière utilisation.
  ensemble.delete(cle);
  ensemble.add(cle);
  while (ensemble.size > plafond) {
    const plusAncienne = ensemble.values().next().value;
    if (plusAncienne === undefined) break;
    ensemble.delete(plusAncienne);
  }
}

/**
 * Enregistre une liste d'horodatages pour une clé, après purge des clés dont
 * toutes les dates sont antérieures à la fenêtre. Au-delà du plafond, purge
 * puis retire les clés les plus anciennes. Retourne la liste à jour.
 */
export function enregistrerHorodatage(
  table: Map<string, number[]>,
  cle: string,
  instants: number[],
  maintenant: number,
  fenetreMs: number,
  plafond: number = PLAFOND_CLES,
): number[] {
  const recents = instants.filter((t) => maintenant - t < fenetreMs);
  table.delete(cle);
  table.set(cle, recents);
  if (table.size > plafond) {
    purgerHorodatages(table, maintenant, fenetreMs);
    while (table.size > plafond) {
      const plusAncienne = table.keys().next().value;
      if (plusAncienne === undefined) break;
      table.delete(plusAncienne);
    }
  }
  return recents;
}

/** Retire les clés dont toutes les dates sont sorties de la fenêtre. */
export function purgerHorodatages(
  table: Map<string, number[]>,
  maintenant: number,
  fenetreMs: number,
): void {
  for (const [cle, instants] of table) {
    if (!instants.some((t) => maintenant - t < fenetreMs)) table.delete(cle);
  }
}
