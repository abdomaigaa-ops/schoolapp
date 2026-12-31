export type EdtErrorKind = "network" | "session" | "no-grid" | "server" | "invalid";

export type EdtStatusClass = EdtErrorKind | "ok" | "not-modified";

export const EDT_ERROR_MESSAGES: Record<EdtErrorKind, string> = {
  network: "Problème de connexion. Vérifiez votre réseau puis réessayez.",
  session: "Votre session a expiré. Reconnectez-vous pour consulter votre emploi du temps.",
  "no-grid": "Grille horaire non configurée pour cette semaine.",
  server: "Le service de l'emploi du temps est momentanément indisponible. Réessayez dans un instant.",
  invalid: "La réponse du service est invalide. Réessayez.",
};

/**
 * Classe le statut HTTP d'une réponse de l'emploi du temps.
 * - 401 : session expirée (redirection connexion) ;
 * - 404 : aucune grille définie ;
 * - 5xx : erreur serveur ;
 * - 200 / 304 : réponse exploitable ;
 * - autre : réponse invalide.
 */
export function classifyEdtStatus(status: number): EdtStatusClass {
  if (status === 401) return "session";
  if (status === 404) return "no-grid";
  if (status >= 500) return "server";
  if (status >= 200 && status < 300) return "ok";
  if (status === 304) return "not-modified";
  return "invalid";
}
