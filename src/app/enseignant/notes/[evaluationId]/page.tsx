import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { TeacherAppShell } from "../../teacher-app-shell";
import { TeacherNoteSheet } from "../teacher-note-sheet";
import { getEtatFeuilleEnseignant, getFeuilleEnseignant } from "../notes-persistance";

export const metadata = { title: "Espace enseignant · Feuille d'évaluation" };

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ evaluationId: string }> };

export default async function TeacherNoteSheetPage({ params }: PageProps) {
  const teacher = await requireTeacher();
  const { evaluationId } = await params;
  const evaluation = await getFeuilleEnseignant(teacher.id, evaluationId);
  if (!evaluation) notFound();
  const etat = await getEtatFeuilleEnseignant(evaluation.id);

  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <TeacherNoteSheet
          evaluation={evaluation}
          students={etat.students}
          initialNotes={etat.notes}
          initialStatut={etat.statut}
          initialVerrouillee={etat.verrouillee}
        />
      </section>
    </TeacherAppShell>
  );
}
