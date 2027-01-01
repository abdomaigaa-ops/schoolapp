import { getBrand } from "@/lib/brand";
import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant, getMoi } from "@/features/doctorant/server/moi";
import { peut } from "@/features/doctorant/domain/capacites";
import { getDoctorantSupportCourseView } from "@/features/support-cours/server/support-service";
import { TeacherCourseView } from "@/features/support-cours/components/course-view";
import { DoctorantAppShell } from "../../doctorant-shell";

export const metadata = { title: "Espace doctorant · Support de cours" };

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
  const moi = await getMoi(student);
  if (!peut(moi.capacites, "seances.voir")) redirect("/doctorant");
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
