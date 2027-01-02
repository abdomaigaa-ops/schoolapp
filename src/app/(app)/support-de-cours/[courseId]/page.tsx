import { getBrand } from "@/lib/brand";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getStudentSupportCourseView } from "@/features/support-cours/server/support-service";
import { StudentCourseView } from "@/features/support-cours/components/course-view";

export const dynamic = "force-dynamic";

export default async function StudentSupportCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ dossier?: string | string[] }>;
}) {
  const student = await requireStudent();
  const { courseId } = await params;
  const query = await searchParams;
  const dossierParam = Array.isArray(query.dossier) ? query.dossier[0] : query.dossier;
  const folderId = dossierParam && dossierParam.trim() ? dossierParam.trim() : null;

  const view = await getStudentSupportCourseView(student.id, courseId, folderId);
  if (!view) notFound();

  const brand = await getBrand();

  return (
    <StudentCourseView
      view={view}
      readOnly
      basePath="/support-de-cours"
      rootBackHref="/tableau-de-bord"
      rootBackParent="Tableau de bord"
      downloadBase="/api/etudiant/support-de-cours"
      footerText={brand.espaces.etudiant}
      helpText="Touchez un dossier pour l'ouvrir, un fichier pour le lire."
    />
  );
}
