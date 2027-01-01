import "server-only";

/** Authentification des points d'accès réservés au central (même clé que la synchro). */
export function cleCentraleValide(request: Request): boolean {
  const envKey = process.env.CENTRAL_API_KEY || process.env.CENTRAL_SYNC_KEY;
  if (!envKey) return false;
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  const headerKey = request.headers.get("x-central-key");
  const fournie = bearer || headerKey;
  return fournie === envKey;
}
