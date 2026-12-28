import { getBrand } from "@/lib/brand";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant } from "@/features/doctorant/server/moi";
import { getDoctorantSupportCourseView } from "@/features/support-cours/server/support-service";
import { TeacherCourseView } from "@/features/support-cours/components/course-view";
import { DoctorantAppShell } from "../../doctorant-shell";

export const dynamic = "force-dynamic";

export default async function DoctorantSupportCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ dossier?: string | string[] }>;
}) {
  const student = await requireStudent();
  if (!estDoctorant(student)) notFound();
  const { courseId } = await params;
  const query = await searchParams;
  const dossierParam = Array.isArray(query.dossier) ? query.dossier[0] : query.dossier;
  const folderId = dossierParam && dossierParam.trim() ? dossierParam.trim() : null;

  const view = await getDoctorantSupportCourseView(student.id, courseId, folderId);
  if (!view) notFound();

  const brand = await getBrand();

  return (
    <DoctorantAppShell student={student}>
      <TeacherCourseView
        view={view}
        rootBackHref="/doctorant/support-de-cours"
        rootBackParent="Supports de cours"
        basePath="/doctorant/support-de-cours"
        downloadBase="/api/doctorant/support-de-cours"
        apiBase="/api/doctorant/support-de-cours"
        footerText={brand.espaces.doctorant}
      />
    </DoctorantAppShell>
  );
}
