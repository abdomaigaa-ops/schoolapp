import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAdapter } from "@/lib/teacher-adapter";
import { TeacherAppShell } from "../teacher-app-shell";
import { TeacherAssignmentsTable } from "./teacher-tables";

export const metadata = { title: "Espace enseignant · Enseignements" };

export const dynamic = "force-dynamic";

export default async function TeacherAssignmentsPage() {
  const teacher = await requireTeacher();
  const adapter = getTeacherAdapter();
  const assignments = await adapter.getMyAssignments(teacher.id);

  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <TeacherAssignmentsTable assignments={assignments} />
      </section>
    </TeacherAppShell>
  );
}
