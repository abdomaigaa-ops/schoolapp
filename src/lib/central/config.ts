/**
 * Commutateur unique vers le système central.
 *
 * - mode « local » (défaut) : les données de démonstration viennent de la base
 *   SQLite locale (Prisma). L'application reste utilisable sans central.
 * - mode « http » : les lectures et écritures passent par l'API HTTP du
 *   système central, configurée par CENTRAL_API_URL et CENTRAL_API_KEY.
 *
 * Aucun écran ne lit ces variables directement : tout passe par ce module et
 * par les clients qui l'utilisent (adaptateur étudiant, CentralClient,
 * configuration/marque).
 */

export type ModeCentral = "local" | "http";

/** Mode actif : « http » seulement si CENTRAL_CLIENT=http est positionné. */
export function modeCentral(): ModeCentral {
  return process.env.CENTRAL_CLIENT === "http" ? "http" : "local";
}

export type ConfigCentrale = {
  mode: ModeCentral;
  /** URL de base de l'API centrale, sans slash final (ex. http://central.local:5080/api). */
  baseUrl: string;
  /** Clé de service envoyée en « Authorization: Bearer … ». Vide si le central n'en demande pas. */
  apiKey: string;
  /** Délai maximal d'une requête centrale, en millisecondes. */
  timeoutMs: number;
};

export function getConfigCentrale(): ConfigCentrale {
  const timeout = Number(process.env.CENTRAL_TIMEOUT_MS ?? "8000");
  return {
    mode: modeCentral(),
    baseUrl: (process.env.CENTRAL_API_URL ?? "").trim().replace(/\/+$/, ""),
    apiKey: (process.env.CENTRAL_API_KEY ?? "").trim(),
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 8000,
  };
}
