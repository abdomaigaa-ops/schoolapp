import { getBrand } from "@/lib/brand";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAssignments } from "@/lib/teacher-assignments";
import { getSemainesAffichees, SEMESTRE_COURANT } from "@/lib/semaines";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { TeacherAppShell } from "../teacher-app-shell";

export const dynamic = "force-dynamic";
export default async function TeacherSchedulePage() {
  const teacher = await requireTeacher();
  const assignments = await getTeacherAssignments(teacher.id);
  // Pas d'affectation active : pas d'emploi du temps.
  if (assignments.length === 0) redirect("/enseignant");

  const brand = await getBrand();
  const semaines = await getSemainesAffichees(SEMESTRE_COURANT);

  return (
    <TeacherAppShell teacher={teacher}>
      <EmploiDuTempsView
        semaines={semaines}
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
