/**
 * Authentification des appels entrants du système central.
 *
 * Unique implémentation du contrôle de clé de service : `Authorization: Bearer <clé>`
 * ou en-tête `X-Central-Key: <clé>`. La clé attendue vient de CENTRAL_API_KEY, à
 * défaut CENTRAL_SYNC_KEY (voir docs/INTEGRATION-CENTRALE.md). Sans clé configurée,
 * ou avec une clé vide, tout appel est refusé. La comparaison passe par des empreintes
 * SHA-256 et `timingSafeEqual` : durée constante, indépendante de la longueur.
 */

import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

function empreinte(valeur: string): Buffer {
  return createHash("sha256").update(valeur, "utf8").digest();
}

/** Clé attendue, ou chaîne vide si aucune clé n'est configurée. */
export function cleCentraleAttendue(): string {
  return process.env.CENTRAL_API_KEY || process.env.CENTRAL_SYNC_KEY || "";
}

/** Clé fournie par la requête : jeton Bearer (insensible à la casse) ou en-tête X-Central-Key. */
function cleFournie(request: Request): string {
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  return bearer || request.headers.get("x-central-key") || "";
}

/** Vrai seulement si une clé est configurée et que la requête en porte une identique. */
export function cleValide(request: Request): boolean {
  const attendue = cleCentraleAttendue();
  if (!attendue) return false;
  const fournie = cleFournie(request);
  if (!fournie) return false;
  return timingSafeEqual(empreinte(attendue), empreinte(fournie));
}
