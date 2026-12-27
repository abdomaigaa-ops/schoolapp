/**
 * Options d'accueil d'un doctorant (année et semestre affichés sur son
 * tableau de bord). Module pur : les valeurs viennent de la configuration en
 * base (`extra.optionsAccueil`), avec un repli par défaut.
 */

export type OptionsAccueil = { annee: string; semestre: string };

export const OPTIONS_ACCUEIL_DEFAUT: OptionsAccueil = {
  annee: "2026/2027",
  semestre: "Semestre 1",
};

function texte(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function objet(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Options d'un doctorant : valeur par matricule, puis défaut, puis repli. */
export function optionsAccueilPour(config: unknown, matricule?: string | null): OptionsAccueil {
  const c = objet(config);
  const parMatricule = objet(c?.parMatricule) ?? {};
  const perso = objet(matricule ? parMatricule[matricule] : null);
  const defaut = objet(c?.defaut);
  return {
    annee: texte(perso?.annee) ?? texte(defaut?.annee) ?? OPTIONS_ACCUEIL_DEFAUT.annee,
    semestre: texte(perso?.semestre) ?? texte(defaut?.semestre) ?? OPTIONS_ACCUEIL_DEFAUT.semestre,
  };
}
