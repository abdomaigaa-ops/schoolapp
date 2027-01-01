import { getBrand } from "@/lib/brand";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAssignments } from "@/lib/teacher-assignments";
import { getSemainesAffichees } from "@/lib/semaines";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { getFuseauActif } from "@/lib/fuseau";
import { dateDepuisIso, dateHeureDansFuseau, getCalendrierActif } from "@/lib/calendrier";
import { lundiDeSemaine, semaineParDefaut } from "@/lib/teacher-schedule";
import { isoWeekKey } from "@/lib/horaires-grid";
import type { GrilleResponse, SeanceResponse } from "@/lib/horaires-grid";
import { chargerSemaineEnseignant } from "@/lib/emploi-du-temps-semaine-server";
import { TeacherAppShell } from "../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Emploi du temps" };

export const dynamic = "force-dynamic";
export default async function TeacherSchedulePage() {
  const teacher = await requireTeacher();
  const assignments = await getTeacherAssignments(teacher.id);
  // Pas d'affectation active : pas d'emploi du temps.
  if (assignments.length === 0) redirect("/enseignant");

  const brand = await getBrand();
  // Semestres des affectations centrales (relation), sinon texte hérité.
  const semestres = [
    ...new Set(
      assignments
        .map((a) => a.semestreRef?.code ?? a.semester)
        .filter((s): s is string => Boolean(s && s.trim())),
    ),
  ];
  const semaines = await getSemainesAffichees(semestres);
  const fuseau = getFuseauActif();
  const aujourdhui = fuseau ? dateHeureDansFuseau(new Date(), fuseau)?.date : undefined;

  // Préchargement de la semaine ouverte : affichage immédiat au clic.
  let initialWeek: number | undefined;
  let initialGrille: GrilleResponse | null = null;
  let initialSeances: SeanceResponse[] | null = null;
  if (aujourdhui) {
    const today = dateDepuisIso(aujourdhui);
    const week = semaineParDefaut(semaines, today, getCalendrierActif());
    const monday = lundiDeSemaine(week, semaines, getCalendrierActif());
    if (monday) {
      const data = await chargerSemaineEnseignant(teacher, isoWeekKey(monday));
      if (data?.grille) {
        initialWeek = week;
        initialGrille = data.grille;
        initialSeances = data.semaine.seances;
      }
    }
  }

  return (
    <TeacherAppShell teacher={teacher}>
      <EmploiDuTempsView
        semaines={semaines}
        aujourdhui={aujourdhui}
        initialWeek={initialWeek}
        initialGrille={initialGrille}
        initialSeances={initialSeances}
        variant="enseignant"
        apiBase="/api/v1/enseignant/emploi-du-temps"
        baseHref="/enseignant/emploi-du-temps"
        loginHref="/enseignant/connexion"
        footerText={brand.espaces.enseignant}
        backHref="/enseignant"
        backParent="Tableau de bord"
      />
    </TeacherAppShell>
  );
}
