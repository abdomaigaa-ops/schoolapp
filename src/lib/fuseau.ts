/**
 * Fuseau horaire actif de l'établissement. Il vient de la configuration
 * centrale (champ `fuseau` de la grille horaire) et n'est jamais écrit en dur.
 * Sans fuseau configuré, aucun calcul d'heure locale n'est fait.
 */

let actif: string | null = null;

/** Vrai si la chaîne est un fuseau IANA reconnu par le moteur. */
export function fuseauValide(fuseau: unknown): fuseau is string {
  if (typeof fuseau !== "string" || !fuseau.trim()) return false;
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: fuseau });
    return true;
  } catch {
    return false;
  }
}

/** Pose le fuseau actif (ou l'efface si la valeur est absente ou invalide). */
export function setFuseauActif(fuseau: unknown): void {
  actif = fuseauValide(fuseau) ? fuseau : null;
}

/** Fuseau actif, ou null s'il n'est pas configuré. */
export function getFuseauActif(): string | null {
  return actif;
}
