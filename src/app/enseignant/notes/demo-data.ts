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
  { id: "demo-eval-02", code: "MAT3011", course: "Suites et séries", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-03", code: "MAT3014", course: "Algèbre linéaire", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-04", code: "PHY3011", course: "Mécanique du point", evaluation: "Contrôle continu", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-05", code: "PHY3011", course: "Mécanique du point", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-06", code: "INF302", course: "Algorithmique et programmation", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-07", code: "INF-303-1", course: "Algorithmique", evaluation: "Contrôle continu", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-08", code: "INF-303-1", course: "Algorithmique", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-09", code: "CHM3011", course: "Chimie organique", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-10", code: "STA3011", course: "Statistiques descriptives", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-11", code: "ANG301", course: "Anglais scientifique", evaluation: "Contrôle continu", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-12", code: "ANG301", course: "Anglais scientifique", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-13", code: "PHY-302-1", course: "Mécanique quantique", evaluation: "Examen", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-14", code: "INF-303-1", course: "Algorithmique", evaluation: "TP — Algorithmique", session: "Ordinaire", group: "Groupe MPI-2", students: 8 },
  { id: "demo-eval-15", code: "INF-303-1", course: "Algorithmique", evaluation: "Examen — Rattrapage", session: "Rattrapage", group: "Groupe MPI-2", students: 8 },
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
