import { getBrand } from "@/lib/brand";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAssignments } from "@/lib/teacher-assignments";
import { getSemainesAffichees } from "@/lib/semaines";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { getFuseauActif } from "@/lib/fuseau";
import { dateHeureDansFuseau } from "@/lib/calendrier";
import { TeacherAppShell } from "../teacher-app-shell";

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

  return (
    <TeacherAppShell teacher={teacher}>
      <EmploiDuTempsView
        semaines={semaines}
        aujourdhui={aujourdhui}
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
