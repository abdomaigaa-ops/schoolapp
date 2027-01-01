import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { lecteurDocumentsEncadrementEnseignant } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { EspacePied } from "@/components/espace-pied";
import { TeacherAppShell } from "../../../../../teacher-app-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

function versionParam(v: string | string[] | undefined): number | null {
  const brut = Array.isArray(v) ? v[0] : v;
  if (!brut || !/^\d+$/.test(brut)) return null;
  return Number(brut);
}

export default async function TeacherEncadreDocumentReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; docId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const { id, docId } = await params;
  const sp = await searchParams;

  const lecture = await lecteurDocumentsEncadrementEnseignant(teacher.id, id, docId, versionParam(sp.v));
  if (!lecture) notFound();

  const retourHref =
    `/enseignant/encadres/${encodeURIComponent(id)}/documents/${encodeURIComponent(docId)}`;

  return (
    <TeacherAppShell teacher={teacher} shellClassName="lecteur-shell">
      <div className="page">
        <DocumentReader
          documents={lecture.documents}
          actifId={lecture.actifId}
          lienBase={`/enseignant/encadres/${encodeURIComponent(id)}/documents/lecteur`}
          retourHref={retourHref}
          retourParent="Document"
          listeTitre="Documents"
        />
        <footer className="page-foot border-t border-[var(--sep)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
          <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
            <EspacePied espace="enseignant" />
          </p>
        </footer>
      </div>
    </TeacherAppShell>
  );
}
