import type { Campagne, Classement, EtatChoix, Etudiant, Filiere } from "./types";

/** Réglage serveur : un classement validé est définitif par défaut. */
export const ALLOW_EDIT_AFTER_VALIDATION = false;

export function estConcerne(e: Etudiant, c: Campagne | null): c is Campagne {
  return c !== null && c.niveauxConcernes.includes(e.niveau);
}

/**
 * « Choix de filière » n'est visible que si l'étudiant est concerné par une
 * campagne présente (dès l'ouverture, après validation et clôture en
 * consultation, jusqu'au retrait de la campagne par l'administration).
 */
export function peutVoirChoixFiliere(e: Etudiant | null, c: Campagne | null): boolean {
  return e !== null && estConcerne(e, c);
}

export function estOuverte(c: Campagne, maintenant: Date): boolean {
  const t = maintenant.getTime();
  return t >= Date.parse(c.ouvertureLe) && t <= Date.parse(c.clotureLe);
}

export function estPermutationValide(ids: string[], filieres: Filiere[]): boolean {
  return (
    ids.length === filieres.length &&
    new Set(ids).size === ids.length &&
    filieres.every((f) => ids.includes(f.id))
  );
}

export function deplacer<T>(liste: T[], index: number, sens: -1 | 1): T[] {
  const cible = index + sens;
  if (index < 0 || index >= liste.length || cible < 0 || cible >= liste.length) return liste;
  const copie = [...liste];
  [copie[index], copie[cible]] = [copie[cible], copie[index]];
  return copie;
}

export function construireEtat(
  etudiant: Etudiant,
  campagne: Campagne | null,
  classement: Classement | null,
  maintenant: Date,
): EtatChoix {
  if (!estConcerne(etudiant, campagne)) return { statut: "non-concerne" };
  const valideLe = classement?.valideLe ?? null;
  const filieres =
    valideLe && classement
      ? classement.filiereIds
          .map((id) => campagne.filieres.find((f) => f.id === id))
          .filter((f): f is Filiere => Boolean(f))
      : campagne.filieres;
  const statut = !estOuverte(campagne, maintenant)
    ? "cloture"
    : valideLe
      ? "valide"
      : "ouvert";
  return {
    statut,
    campagneId: campagne.id,
    ouvertureLe: campagne.ouvertureLe,
    clotureLe: campagne.clotureLe,
    filieres,
    valideLe,
    version: classement?.version ?? 0,
  };
}
