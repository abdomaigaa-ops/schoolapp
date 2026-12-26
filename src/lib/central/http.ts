/**
 * Client HTTP unique vers le système central.
 *
 * Conventions du contrat (voir docs/INTEGRATION-CENTRALE.md) :
 * - JSON en entrée et en sortie, dates ISO 8601, chaînes UTF-8 ;
 * - en-tête « Authorization: Bearer <CENTRAL_API_KEY> » si une clé est fournie ;
 * - erreur normalisée : { erreur: { code, message, details } } ou ProblemDetails
 *   ({ code, title, detail, status, traceId }) ; le code et le message sont
 *   conservés tels quels pour l'affichage et la trace.
 *
 * Le client ne connaît aucune règle métier : il transporte et normalise les
 * erreurs (délai dépassé, central injoignable, statut HTTP).
 */

import { getConfigCentrale } from "./config";

export class ErreurCentrale extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ErreurCentrale";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type MethodeCentrale = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ParamRequete = string | number | boolean | null | undefined;

export type OptionsAppel = {
  /** Paramètres de requête ; les valeurs null/undefined sont ignorées. */
  query?: Record<string, ParamRequete>;
  /** Corps JSON envoyé tel quel. */
  corps?: unknown;
  /** Délai spécifique pour cet appel (sinon CENTRAL_TIMEOUT_MS). */
  timeoutMs?: number;
  /** Jeton utilisateur à transmettre à la place de la clé de service. */
  jeton?: string;
};

function construireUrl(baseUrl: string, chemin: string, query?: Record<string, ParamRequete>): string {
  const cheminComplet = `${baseUrl}${chemin.startsWith("/") ? chemin : `/${chemin}`}`;
  if (!query) return cheminComplet;
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(query)) {
    if (valeur === null || valeur === undefined || valeur === "") continue;
    params.set(cle, String(valeur));
  }
  const qs = params.toString();
  return qs ? `${cheminComplet}?${qs}` : cheminComplet;
}

function messageDepuisCorps(data: unknown, status: number): { code: string; message: string; details?: unknown } {
  const corps = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const erreur = (corps?.erreur && typeof corps.erreur === "object" ? corps.erreur : null) as
    | Record<string, unknown>
    | null;
  const source = erreur ?? corps;
  const code =
    typeof source?.code === "string" && source.code.trim()
      ? source.code
      : `CENTRAL_${status}`;
  const brut =
    (typeof source?.message === "string" && source.message) ||
    (typeof source?.detail === "string" && source.detail) ||
    (typeof source?.title === "string" && source.title) ||
    `Le système central a répondu ${status}.`;
  const details = source?.details ?? source?.errors ?? corps?.traceId ?? undefined;
  return { code, message: brut, details };
}

/**
 * Appelle le système central. Lève ErreurCentrale en cas d'échec.
 * Si le central n'est pas configuré (CENTRAL_API_URL absent), lève 503.
 */
export async function appelCentral<T>(
  methode: MethodeCentrale,
  chemin: string,
  options: OptionsAppel = {},
): Promise<T> {
  const config = getConfigCentrale();
  if (!config.baseUrl) {
    throw new ErreurCentrale(
      503,
      "CENTRAL_INDISPONIBLE",
      "Le système central n'est pas configuré (CENTRAL_API_URL absent).",
    );
  }

  const timeoutMs = options.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : config.timeoutMs;
  const jeton = options.jeton ?? config.apiKey;
  const entetes: Record<string, string> = { Accept: "application/json" };
  if (options.corps !== undefined) entetes["Content-Type"] = "application/json";
  if (jeton) entetes.Authorization = `Bearer ${jeton}`;

  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), timeoutMs);
  let reponse: Response;
  try {
    reponse = await fetch(construireUrl(config.baseUrl, chemin, options.query), {
      method: methode,
      headers: entetes,
      body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
      signal: controle.signal,
      cache: "no-store",
    });
  } catch (erreur) {
    if ((erreur as { name?: string }).name === "AbortError") {
      throw new ErreurCentrale(504, "CENTRAL_DELAI_DEPASSE", "Le système central n'a pas répondu à temps.");
    }
    throw new ErreurCentrale(502, "CENTRAL_INJOIGNABLE", "Le système central est injoignable.");
  } finally {
    clearTimeout(minuteur);
  }

  const texte = await reponse.text();
  let data: unknown = null;
  if (texte) {
    try {
      data = JSON.parse(texte);
    } catch {
      data = null;
    }
  }

  if (!reponse.ok) {
    const status = reponse.status >= 400 && reponse.status < 600 ? reponse.status : 502;
    const { code, message, details } = messageDepuisCorps(data, reponse.status);
    throw new ErreurCentrale(status, code, message, details);
  }

  return data as T;
}

/** Appel GET qui retourne null pour un 404, sans masquer les autres erreurs. */
export async function appelCentralOuNull<T>(
  chemin: string,
  options: OptionsAppel = {},
): Promise<T | null> {
  try {
    return await appelCentral<T>("GET", chemin, options);
  } catch (erreur) {
    if (erreur instanceof ErreurCentrale && erreur.status === 404) return null;
    throw erreur;
  }
}
