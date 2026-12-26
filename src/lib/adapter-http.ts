/**
 * Adaptateur étudiant — mode HTTP central.
 *
 * Même interface que l'adaptateur local (UniversityAdapter) : les écrans de
 * l'espace étudiant n'ont pas à changer. Chaque méthode appelle un endpoint
 * du système central et renvoie directement les DTO documentés dans
 * docs/INTEGRATION-CENTRALE.md. Le calcul des notes finales, des décisions
 * et des statistiques appartient au central ; aucune règle n'est recalculée ici.
 */

import { appelCentral, appelCentralOuNull } from "./central/http";
import type {
  AbsenceView,
  ConvocationView,
  CourseStats,
  CourseView,
  DisciplineEvent,
  GradeView,
  SanctionView,
  SlotView,
  StudentView,
  UniversityAdapter,
} from "./adapter";

function cheminEtudiant(studentId: string, suite: string): string {
  return `/etudiants/${encodeURIComponent(studentId)}${suite}`;
}

function heureIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** Même règle de sélection que l'adaptateur local : prochaine convocation programmée, sinon la plus récente. */
function convocationCourante(all: ConvocationView[]): ConvocationView | null {
  if (all.length === 0) return null;
  const upcoming = all.filter((c) => c.status === "Programmée" || c.status === "Reportée");
  return upcoming.length > 0 ? upcoming[0] : all[0];
}

export const httpAdapter: UniversityAdapter = {
  async listStudents() {
    return (await appelCentral<StudentView[]>("GET", "/etudiants")) ?? [];
  },
  async getStudent(id) {
    return appelCentralOuNull<StudentView>(cheminEtudiant(id, ""));
  },
  async getGrades(studentId, year, semester) {
    const rows = await appelCentral<GradeView[]>("GET", cheminEtudiant(studentId, "/notes"), {
      query: { annee: year, semestre: semester },
    });
    return rows ?? [];
  },
  async getCourseStats(studentId, year, semester, courseCode) {
    const stats = await appelCentralOuNull<CourseStats>(
      cheminEtudiant(studentId, "/statistiques"),
      { query: { annee: year, semestre: semester, matiere: courseCode } },
    );
    if (stats) return stats;
    // Statistiques non fournies : réponse neutre, jamais un calcul local.
    const vide = { count: 0, min: null, max: null, average: null, median: null, q1: null, q3: null, studentValue: null, rank: null };
    return {
      courseCode,
      courseTitle: courseCode,
      metrics: { final: { ...vide }, cc: { ...vide }, tp: { ...vide }, value: { ...vide }, retake: { ...vide } },
    };
  },
  async getSchedule(studentId, year, week) {
    const rows = await appelCentral<SlotView[]>("GET", cheminEtudiant(studentId, "/emploi-du-temps"), {
      query: { annee: year, semaine: week },
    });
    return rows ?? [];
  },
  async getAbsences(studentId, year) {
    const rows = await appelCentral<AbsenceView[]>("GET", cheminEtudiant(studentId, "/absences"), {
      query: { annee: year },
    });
    return rows ?? [];
  },
  async getConvocations(studentId) {
    const rows = await appelCentral<ConvocationView[]>("GET", cheminEtudiant(studentId, "/convocations"));
    return rows ?? [];
  },
  async getConvocation(studentId) {
    return convocationCourante(await this.getConvocations(studentId));
  },
  async getSanctions(studentId) {
    const rows = await appelCentral<SanctionView[]>("GET", cheminEtudiant(studentId, "/sanctions"));
    return rows ?? [];
  },
  async getDisciplineEvents(studentId) {
    const [convocations, sanctions] = await Promise.all([
      this.getConvocations(studentId),
      this.getSanctions(studentId),
    ]);
    const events: DisciplineEvent[] = [
      ...convocations.map((c) => ({
        id: c.id,
        kind: "CONVOCATION" as const,
        date: c.date,
        heure: heureIso(c.date),
        titre: c.object,
        ref: c.reference,
        lieu: c.location,
        statut: c.status,
        origine: c.origin,
        autoFromAbsences: c.autoFromAbsences,
        convenedBy: c.convenedBy,
        notifiedAt: c.notifiedAt,
        deadline: c.deadline,
      })),
      ...sanctions.map((s) => ({
        id: s.id,
        kind: "SANCTION" as const,
        date: s.date,
        titre: s.motif,
        ref: s.reference,
        decision: s.decision,
        statut: s.status,
        detailedMotif: s.detailedMotif,
        startDate: s.startDate,
        endDate: s.endDate,
        appealDelay: s.appealDelay,
      })),
    ];
    const upcoming = events
      .filter((e) => e.kind === "CONVOCATION" && e.statut === "Programmée")
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const rest = events
      .filter((e) => !(e.kind === "CONVOCATION" && e.statut === "Programmée"))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return [...upcoming, ...rest];
  },
  async getCourses(studentId, year) {
    const rows = await appelCentral<CourseView[]>("GET", cheminEtudiant(studentId, "/cours"), {
      query: { annee: year },
    });
    return rows ?? [];
  },
  async getYears(studentId) {
    const rows = await appelCentral<string[]>("GET", cheminEtudiant(studentId, "/annees"));
    return rows ?? [];
  },
};
