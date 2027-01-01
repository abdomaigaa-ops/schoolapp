import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAdapter } from "@/lib/teacher-adapter";
import { TeacherAppShell } from "../../teacher-app-shell";
import { TeacherGroupStudentsTable } from "../teacher-tables";

export const metadata = { title: "Espace enseignant · Enseignement" };

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ assignmentId: string }> };

export default async function TeacherAssignmentGroupPage({ params }: PageProps) {
  const teacher = await requireTeacher();
  const { assignmentId } = await params;
  const adapter = getTeacherAdapter();
  const result = await adapter.getStudentsForAssignment(teacher.id, assignmentId);
  if (!result) notFound();
  const { assignment, students } = result;

  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <TeacherGroupStudentsTable assignment={assignment} students={students} />
      </section>
    </TeacherAppShell>
  );
}
