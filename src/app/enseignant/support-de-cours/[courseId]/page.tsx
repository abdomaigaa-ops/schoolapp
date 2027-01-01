import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherSupportCourseView } from "@/features/support-cours/server/support-service";
import { TeacherCourseView } from "@/features/support-cours/components/course-view";
import { TeacherAppShell } from "../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Support de cours" };

export const dynamic = "force-dynamic";

export default async function TeacherSupportCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ dossier?: string | string[] }>;
}) {
  const teacher = await requireTeacher();
  const { courseId } = await params;
  const query = await searchParams;
  const dossierParam = Array.isArray(query.dossier) ? query.dossier[0] : query.dossier;
  const folderId = dossierParam && dossierParam.trim() ? dossierParam.trim() : null;

  const view = await getTeacherSupportCourseView(teacher.id, courseId, folderId);
  if (!view) notFound();

  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <TeacherCourseView view={view} rootBackHref="/enseignant/support-de-cours" rootBackParent="Supports de cours" />
    </TeacherAppShell>
  );
}
