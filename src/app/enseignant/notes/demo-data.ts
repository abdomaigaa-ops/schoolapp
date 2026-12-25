export type DemoEvaluation = {
  id: string;
  code: string;
  course: string;
  evaluation: string;
  session: string;
  group: string;
  students: number;
};

/**
 * Feuilles de notes de l'espace enseignant.
 * Les codes, les matières et le groupe correspondent aux cours réels et aux
 * étudiants actifs du groupe MPI-2 (voir aussi prisma/harmoniser.mjs).
 */
export const DEMO_EVALUATIONS: readonly DemoEvaluation[] = [
  { id: "demo-eval-01", code: "MAT3011", course: "Suites et séries", evaluation: "Contrôle continu", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-02", code: "MAT3012", course: "Intégrales généralisées", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-03", code: "MAT3014", course: "Algèbre linéaire", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
];

/** Étudiants actifs du groupe MPI-2 (mêmes matricules et noms que la base). */
export const DEMO_STUDENTS = [
  { number: "ETU2400001", lastName: "Hamid Garba", firstName: "Aminata" },
  { number: "ETU2400002", lastName: "Bâchir Souleymane", firstName: "Mariamou" },
  { number: "ETU2400003", lastName: "Maïga", firstName: "Abdou Razack" },
  { number: "ETU2400004", lastName: "Alzouma Garba", firstName: "Fatimata Zahra" },
  { number: "ETU2400005", lastName: "Hamidou Garba Souleymane", firstName: "Issoufou" },
  { number: "ETU2400006", lastName: "Diop", firstName: "Aminatou Ramatou" },
  { number: "ETU2400007", lastName: "Ousseini Abdoulaye", firstName: "Segga" },
  { number: "ETU2400008", lastName: "Garba Chatta", firstName: "Rahila" },
];
