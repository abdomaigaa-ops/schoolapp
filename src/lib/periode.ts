/**
 * Libellé d'année ou de semestre à partir des valeurs reçues du central.
 * Aucune valeur par défaut inventée : sans donnée, le libellé est « — ».
 */
export function libellePeriode(valeurs: (string | null | undefined)[]): string {
  const uniques = [
    ...new Set(
      valeurs
        .map((v) => (typeof v === "string" ? v.trim() : ""))
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  if (uniques.length === 0) return "—";
  return uniques.join(" · ");
}
