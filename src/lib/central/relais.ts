/**
 * Relais des documents officiels et des fichiers binaires du système central.
 *
 * Contrat (docs/INTEGRATION-CENTRALE.md §5.5) : le web vérifie la session et
 * le rôle, puis diffuse le contenu reçu du central sans le modifier. Le
 * central peut répondre :
 * - le fichier lui-même (PDF, image, texte…) avec son type MIME et son
 *   Content-Disposition ;
 * - un JSON { url, expireLe } vers un stockage externe : le web redirige ;
 * - 404 : document absent (la route web répond NOT_FOUND) ;
 * - une erreur normalisée : elle est transmise avec son statut et son code.
 *
 * La clé de service n'est jamais exposée au navigateur.
 */

import { createHash } from "node:crypto";
import { getConfigCentrale } from "./config";
import { ErreurCentrale } from "./http";

/** Identité vérifiée côté web (session) transmise au central pour le contrôle de propriété. */
export type ActeurRelais = {
  type: "ETUDIANT" | "ENSEIGNANT" | "DOCTORANT";
  id: string;
};

export type FichierCentral =
  | {
      type: "contenu";
      contenu: Uint8Array;
      contentType: string | null;
      contentDisposition: string | null;
    }
  | { type: "url"; url: string };

function construireUrl(baseUrl: string, chemin: string, query?: Record<string, string>): string {
  const complet = `${baseUrl}${chemin.startsWith("/") ? chemin : `/${chemin}`}`;
  if (!query) return complet;
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(query)) {
    if (valeur) params.set(cle, valeur);
  }
  const qs = params.toString();
  return qs ? `${complet}?${qs}` : complet;
}

function erreurDepuisCorps(data: unknown, status: number): ErreurCentrale {
  const corps = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const erreur = (corps?.erreur && typeof corps.erreur === "object" ? corps.erreur : null) as Record<string, unknown> | null;
  const source = erreur ?? corps;
  const code = typeof source?.code === "string" && source.code.trim() ? source.code : `CENTRAL_${status}`;
  const message =
    (typeof source?.message === "string" && source.message) ||
    (typeof source?.detail === "string" && source.detail) ||
    (typeof source?.title === "string" && source.title) ||
    `Le système central a répondu ${status}.`;
  return new ErreurCentrale(status, code, message, source?.details ?? undefined);
}

/** Lit un document officiel ou un fichier central. Renvoie null si le central répond 404. */
export async function lireFichierCentral(
  chemin: string,
  query?: Record<string, string>,
  acteur?: ActeurRelais,
): Promise<FichierCentral | null> {
  const config = getConfigCentrale();
  if (!config.baseUrl) {
    throw new ErreurCentrale(
      503,
      "CENTRAL_INDISPONIBLE",
      "Le système central n'est pas configuré (CENTRAL_API_URL absent).",
    );
  }

  const entetes: Record<string, string> = { Accept: "application/pdf, application/json, */*" };
  if (config.apiKey) entetes.Authorization = `Bearer ${config.apiKey}`;
  // Identité vérifiée par la session web : le central contrôle le propriétaire.
  if (acteur) {
    entetes["X-Acteur-Type"] = acteur.type;
    entetes["X-Acteur-Id"] = acteur.id;
  }

  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), config.timeoutMs);
  let reponse: Response;
  try {
    reponse = await fetch(construireUrl(config.baseUrl, chemin, query), {
      method: "GET",
      headers: entetes,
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

  if (reponse.status === 404) return null;

  const contentType = reponse.headers.get("content-type");
  if (!reponse.ok) {
    let data: unknown = null;
    try {
      data = await reponse.json();
    } catch {
      data = null;
    }
    const status = reponse.status >= 400 && reponse.status < 600 ? reponse.status : 502;
    throw erreurDepuisCorps(data, status);
  }

  if (contentType && contentType.toLowerCase().includes("application/json")) {
    let data: unknown = null;
    try {
      data = await reponse.json();
    } catch {
      data = null;
    }
    const corps = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
    if (corps && typeof corps.url === "string" && /^https?:\/\//i.test(corps.url)) {
      return { type: "url", url: corps.url };
    }
    throw new ErreurCentrale(
      502,
      "CENTRAL_REPONSE_INVALIDE",
      "Le système central a renvoyé une réponse inattendue pour ce fichier.",
    );
  }

  return {
    type: "contenu",
    contenu: new Uint8Array(await reponse.arrayBuffer()),
    contentType,
    contentDisposition: reponse.headers.get("content-disposition"),
  };
}

/** Empreinte SHA-256 (hexadécimal) d'un contenu binaire. */
export function empreinteSha256(contenu: Uint8Array): string {
  return createHash("sha256").update(contenu).digest("hex");
}

/** Construit la réponse HTTP diffusée au navigateur à partir du fichier central. */
export function reponseFichierCentral(fichier: FichierCentral): Response {
  if (fichier.type === "url") return Response.redirect(fichier.url, 302);
  const entetes: Record<string, string> = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Length": String(fichier.contenu.byteLength),
    "X-Content-SHA256": empreinteSha256(fichier.contenu),
  };
  if (fichier.contentType) entetes["Content-Type"] = fichier.contentType;
  if (fichier.contentDisposition) entetes["Content-Disposition"] = fichier.contentDisposition;
  return new Response(Buffer.from(fichier.contenu), { status: 200, headers: entetes });
}

/**
 * Relaie un fichier central vers le navigateur.
 * - null : le central a répondu 404 (la route web décide de sa réponse).
 * - Response : le fichier, la redirection ou l'erreur normalisée du central.
 */
export async function relayerOuErreur(
  chemin: string,
  query?: Record<string, string>,
  acteur?: ActeurRelais,
): Promise<Response | null> {
  try {
    const fichier = await lireFichierCentral(chemin, query, acteur);
    if (!fichier) return null;
    return reponseFichierCentral(fichier);
  } catch (erreur) {
    if (erreur instanceof ErreurCentrale) {
      return Response.json(
        { erreur: { code: erreur.code, message: erreur.message } },
        { status: erreur.status },
      );
    }
    throw erreur;
  }
}
