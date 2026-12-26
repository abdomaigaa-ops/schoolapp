/**
 * Configuration fournie par le système central : marque (nom de l'application,
 * de l'école, logo, pieds de page), profil d'établissement, structure,
 * libellés, règles de calcul, calendrier et modèles de documents.
 *
 * Un seul appel : GET /configuration. Le document a la même forme que
 * BRAND_CONFIG_JSON (voir validateBrand dans src/lib/brand.ts) ; les sections
 * supplémentaires (structure, règles, calendrier, documents, libellés) sont
 * transportées dans « extra ». En mode local, ou si le central ne répond pas,
 * la fonction retourne null et l'application retombe sur la configuration
 * locale (démonstration).
 */

import { cached } from "@/lib/cache";
import { modeCentral } from "./config";
import { appelCentral } from "./http";

/** Durée de vie du cache de configuration (3 minutes, comme la marque). */
const DUREE_CACHE_MS = 3 * 60_000;

export type DocumentConfigurationCentrale = Record<string, unknown>;

export async function getConfigurationCentrale(): Promise<DocumentConfigurationCentrale | null> {
  if (modeCentral() !== "http") return null;
  return cached("central:configuration", DUREE_CACHE_MS, async () => {
    try {
      const doc = await appelCentral<unknown>("GET", "/configuration");
      return doc && typeof doc === "object" && !Array.isArray(doc)
        ? (doc as DocumentConfigurationCentrale)
        : null;
    } catch (erreur) {
      console.warn(
        "[central] configuration indisponible, repli sur la configuration locale :",
        erreur instanceof Error ? erreur.message : erreur,
      );
      return null;
    }
  });
}
