import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { lecteurDocumentsOfficielsEtudiant } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { EspacePied } from "@/components/espace-pied";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

export default async function StudentReaderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const student = await requireStudent();
  const { id } = await params;

  const lecture = await lecteurDocumentsOfficielsEtudiant(student.id, id);
  if (!lecture) notFound();

  return (
    <div className="page">
      <DocumentReader
        documents={lecture.documents}
        actifId={lecture.actifId}
        lienBase="/documents/lecteur"
        retourHref="/documents"
        retourParent="Documents"
        listeTitre="Documents"
      />
      <footer className="page-foot border-t border-[var(--sep)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          <EspacePied espace="etudiant" />
        </p>
      </footer>
    </div>
  );
}
