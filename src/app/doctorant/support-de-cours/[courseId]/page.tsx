import { getBrand } from "@/lib/brand";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant } from "@/features/doctorant/server/moi";
import { getDoctorantSupportCourseView } from "@/features/support-cours/server/support-service";
import { TeacherCourseView } from "@/features/support-cours/components/course-view";
import { DoctorantAppShell } from "../../doctorant-shell";
import { BoutonRetour } from "@/components/bouton-retour";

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
      <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant/support-de-cours" /></div>
      <TeacherCourseView
        view={view}
        basePath="/doctorant/support-de-cours"
        downloadBase="/api/doctorant/support-de-cours"
        apiBase="/api/doctorant/support-de-cours"
        footerText={brand.espaces.doctorant}
      />
    </DoctorantAppShell>
  );
}
