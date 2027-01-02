import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant, getMoi } from "@/features/doctorant/server/moi";
import { peut } from "@/features/doctorant/domain/capacites";
import { lecteurFichiersSupportDoctorant } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { DoctorantFooter } from "../../../../ui";
import { DoctorantAppShell } from "../../../../doctorant-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

function dossierParam(v: string | string[] | undefined): string | null {
  const brut = Array.isArray(v) ? v[0] : v;
  return brut && brut.trim() ? brut.trim() : null;
}

export default async function DoctorantSupportFileReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; fileId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  if (!estDoctorant(student)) notFound();
  const moi = await getMoi(student);
  if (!peut(moi.capacites, "seances.voir")) redirect("/doctorant");
  const { courseId, fileId } = await params;
  const sp = await searchParams;

  const lecture = await lecteurFichiersSupportDoctorant(student.id, courseId, fileId);
  if (!lecture) notFound();

  const dossier = dossierParam(sp.dossier);
  const baseMatiere = `/doctorant/support-de-cours/${encodeURIComponent(courseId)}`;
  const retourHref = dossier ? `${baseMatiere}?dossier=${encodeURIComponent(dossier)}` : baseMatiere;

  return (
    <DoctorantAppShell student={student} shellClassName="lecteur-shell">
      <div className="page">
        <DocumentReader
          documents={lecture.documents}
          actifId={lecture.actifId}
          lienBase={`/doctorant/support-de-cours/${encodeURIComponent(courseId)}/lecteur`}
          retourHref={retourHref}
          retourParent="Support de cours"
          listeTitre="Fichiers"
        />
        <DoctorantFooter />
      </div>
    </DoctorantAppShell>
  );
}
