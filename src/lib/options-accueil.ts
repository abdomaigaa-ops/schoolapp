/**
 * Options d'accueil d'un doctorant (année et semestre affichés sur son
 * tableau de bord). Module pur : les valeurs viennent du central
 * (`extra.optionsAccueil`). Aucune valeur par défaut inventée : une option
 * absente reste null.
 */

export type OptionsAccueil = { annee: string | null; semestre: string | null };

function texte(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function objet(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Options d'un doctorant : valeur par matricule, puis défaut, puis null. */
export function optionsAccueilPour(config: unknown, matricule?: string | null): OptionsAccueil {
  const c = objet(config);
  const parMatricule = objet(c?.parMatricule) ?? {};
  const perso = objet(matricule ? parMatricule[matricule] : null);
  const defaut = objet(c?.defaut);
  return {
    annee: texte(perso?.annee) ?? texte(defaut?.annee) ?? null,
    semestre: texte(perso?.semestre) ?? texte(defaut?.semestre) ?? null,
  };
}
