export type StatutFeuille = "a_saisir" | "enregistre" | "soumis";

/** Étudiant d'une évaluation, reçu du central ou lu dans EvaluationEtudiant. */
export type FeuilleEtudiant = {
  id: string;
  number: string;
  lastName: string;
  firstName: string;
};

/** Feuille de notes enseignant, construite depuis EvaluationCentrale. */
export type FeuilleEvaluation = {
  id: string;
  code: string;
  course: string;
  evaluation: string;
  session: string;
  group: string;
  students: number;
  /** Année et semestre reçus du central (null si non fournis). */
  year: string | null;
  semester: string | null;
};

export type EtatFeuilleEnseignant = {
  statut: StatutFeuille;
  statutCentral: string | null;
  verrouillee: boolean;
  notes: Record<string, number | null>;
  students: FeuilleEtudiant[];
};
