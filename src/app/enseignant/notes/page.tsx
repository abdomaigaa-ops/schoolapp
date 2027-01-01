import { requireTeacher } from "@/lib/teacher-session";
import { TeacherAppShell } from "../teacher-app-shell";
import { TeacherNotesTable } from "./teacher-notes";
import { getFeuillesEnseignant } from "./notes-persistance";

export const metadata = { title: "Espace enseignant · Notes" };

export const dynamic = "force-dynamic";

export default async function TeacherNotesPage() {
  const teacher = await requireTeacher();
  const evaluations = await getFeuillesEnseignant(teacher.id);

  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <TeacherNotesTable evaluations={evaluations} />
      </section>
    </TeacherAppShell>
  );
}