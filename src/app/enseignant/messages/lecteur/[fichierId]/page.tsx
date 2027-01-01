import { forbidden, notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { ErreurApi } from "@/features/encadrement/server/http";
import { lecteurPiecesJointesMessage, type LectureDocuments } from "@/features/lecteur/server/lecteur-service";
import { DocumentReader } from "@/features/lecteur/components/document-reader";
import { EspacePied } from "@/components/espace-pied";
import { TeacherAppShell } from "../../../teacher-app-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lecteur de document" };

export default async function TeacherReaderPage({
  params,
}: {
  params: Promise<{ fichierId: string }>;
}) {
  const teacher = await requireTeacher();
  const { fichierId } = await params;

  let lecture: LectureDocuments;
  try {
    lecture = await lecteurPiecesJointesMessage({ role: "enseignant", id: teacher.id }, fichierId);
  } catch (e) {
    if (e instanceof ErreurApi) {
      if (e.status === 404) notFound();
      if (e.status === 403) forbidden();
    }
    throw e;
  }

  const retourHref = lecture.conversationId
    ? `/enseignant/messages/fil/${lecture.conversationId}`
    : "/enseignant/messages";

  return (
    <TeacherAppShell teacher={teacher} shellClassName="lecteur-shell">
      <div className="page">
        <DocumentReader
          documents={lecture.documents}
          actifId={lecture.actifId}
          lienBase="/enseignant/messages/lecteur"
          retourHref={retourHref}
          retourParent="Messagerie"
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
