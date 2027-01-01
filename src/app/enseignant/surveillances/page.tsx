import { redirect } from "next/navigation";
import { EspacePied } from "@/components/espace-pied";
import { requireTeacher } from "@/lib/teacher-session";
import { getSurveillancesEnseignant } from "@/features/surveillances/server/surveillances";
import { SurveillancesListeView } from "@/features/surveillances/components/surveillances-ui";
import { TeacherAppShell } from "../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Surveillances" };

export const dynamic = "force-dynamic";

export default async function TeacherSurveillancesPage() {
  const teacher = await requireTeacher();
  const liste = await getSurveillancesEnseignant(teacher.id);
  // Restriction côté serveur : pas de période activée ou pas de surveillance
  // dans cette période → la fonction reste masquée, même par URL directe.
  if (liste.length === 0) redirect("/enseignant");
  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <SurveillancesListeView
          basePath="/enseignant/surveillances"
          titre="Surveillances"
          sousTitre={`${liste.length} session${liste.length > 1 ? "s" : ""} affectée${liste.length > 1 ? "s" : ""}`}
          liste={liste}
          texteVide="Aucune surveillance affectée."
          backHref="/enseignant"
          backParent="Tableau de bord"
        />
        <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
          <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
            <EspacePied espace="enseignant" />
          </p>
        </footer>
      </section>
    </TeacherAppShell>
  );
}
