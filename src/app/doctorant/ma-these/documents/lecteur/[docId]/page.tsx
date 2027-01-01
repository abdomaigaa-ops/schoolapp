import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { lecteurDocumentsEncadrementEtudiant } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { DoctorantFooter } from "../../../../ui";
import { DoctorantAppShell } from "../../../../doctorant-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

export default async function DoctorantDocumentReaderPage({
  params,
}: {
  params: Promise<{ docId: string }>;
}) {
  const student = await requireStudent();
  const { docId } = await params;

  const lecture = await lecteurDocumentsEncadrementEtudiant(student.id, docId);
  if (!lecture) notFound();

  return (
    <DoctorantAppShell student={student} shellClassName="lecteur-shell">
      <div className="page">
        <DocumentReader
          documents={lecture.documents}
          actifId={lecture.actifId}
          lienBase="/doctorant/ma-these/documents/lecteur"
          retourHref="/doctorant/ma-these/documents"
          retourParent="Documents"
          listeTitre="Documents"
        />
        <DoctorantFooter />
      </div>
    </DoctorantAppShell>
  );
}
