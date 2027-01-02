import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { lecteurFichiersSupportEtudiant } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { EspacePied } from "@/components/espace-pied";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

function dossierParam(v: string | string[] | undefined): string | null {
  const brut = Array.isArray(v) ? v[0] : v;
  return brut && brut.trim() ? brut.trim() : null;
}

export default async function StudentSupportFileReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; fileId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const { courseId, fileId } = await params;
  const sp = await searchParams;

  const lecture = await lecteurFichiersSupportEtudiant(student.id, courseId, fileId);
  if (!lecture) notFound();

  const dossier = dossierParam(sp.dossier);
  const baseMatiere = `/support-de-cours/${encodeURIComponent(courseId)}`;
  const retourHref = dossier ? `${baseMatiere}?dossier=${encodeURIComponent(dossier)}` : baseMatiere;

  return (
    <div className="page">
      <DocumentReader
        documents={lecture.documents}
        actifId={lecture.actifId}
        lienBase={`/support-de-cours/${encodeURIComponent(courseId)}/lecteur`}
        retourHref={retourHref}
        retourParent="Support de cours"
        listeTitre="Fichiers"
      />
      <footer className="page-foot border-t border-[var(--sep)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          <EspacePied espace="etudiant" />
        </p>
      </footer>
    </div>
  );
}
