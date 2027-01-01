/**
 * Options de pool Prisma explicites (constat P1 de l'audit qualité).
 * Ajoute connection_limit, pool_timeout et connect_timeout à l'URL si elle
 * ne les porte pas déjà. Aucune valeur n'est affirmée comme optimale : les
 * valeurs par défaut de db.ts sont un point de départ, à ajuster après les
 * mesures de docs/CHARGE-HYPOTHESES.md.
 */
export function urlAvecOptionsPool(
  url: string | undefined,
  defauts: Record<string, string>,
): string | undefined {
  if (!url) return url;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  for (const [cle, valeur] of Object.entries(defauts)) {
    if (valeur && !u.searchParams.has(cle)) u.searchParams.set(cle, valeur);
  }
  return u.toString();
}
