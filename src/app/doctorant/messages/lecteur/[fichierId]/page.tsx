import { forbidden, notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { ErreurApi } from "@/features/encadrement/server/http";
import { lecteurPiecesJointesMessage, type LectureDocuments } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { DoctorantFooter } from "../../../ui";
import { DoctorantAppShell } from "../../../doctorant-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

export default async function DoctorantReaderPage({
  params,
}: {
  params: Promise<{ fichierId: string }>;
}) {
  const student = await requireStudent();
  const { fichierId } = await params;

  let lecture: LectureDocuments;
  try {
    lecture = await lecteurPiecesJointesMessage({ role: "etudiant", id: student.id }, fichierId);
  } catch (e) {
    if (e instanceof ErreurApi) {
      if (e.status === 404) notFound();
      if (e.status === 403) forbidden();
    }
    throw e;
  }

  const retourHref = lecture.conversationId
    ? `/doctorant/messages/fil/${lecture.conversationId}`
    : "/doctorant/messages";

  return (
    <DoctorantAppShell student={student} shellClassName="lecteur-shell">
      <div className="page">
        <DocumentReader
          documents={lecture.documents}
          actifId={lecture.actifId}
          lienBase="/doctorant/messages/lecteur"
          retourHref={retourHref}
          retourParent="Messagerie"
        />
        <DoctorantFooter />
      </div>
    </DoctorantAppShell>
  );
}
