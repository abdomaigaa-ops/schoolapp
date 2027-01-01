import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import {
  getDocumentsView,
} from "@/features/encadrement/server/documents-service";
import { niveauAnneeCourt } from "@/features/encadrement/domain/types";
import { DocumentDetailScreen } from "@/features/encadrement/components/document-detail-screen";
import { TeacherAppShell } from "../../../../teacher-app-shell";

export const dynamic = "force-dynamic";

export const metadata = { title: "Document de l'encadré" };

export default async function TeacherEncadreDocumentPage({
  params,
}: {
  params: Promise<{ id: string; docId: string }>;
}) {
  const teacher = await requireTeacher();
  const { id, docId } = await params;
  const view = await getDocumentsView(teacher.id, id, null);
  if (!view) notFound();

  let dossier = null;
  let document = null;
  for (const d of view.dossiers) {
    const trouve = d.documents.find((doc) => doc.id === docId);
    if (trouve) {
      dossier = d;
      document = trouve;
      break;
    }
  }
  if (!dossier || !document) notFound();

  const encadre = view.encadrement.encadre;
  const niveau = niveauAnneeCourt(view.encadrement.niveau, view.encadrement.annee);
  const retourHref =
    `/enseignant/encadres/${encodeURIComponent(id)}/documents` +
    `?dossier=${encodeURIComponent(dossier.id)}`;

  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <DocumentDetailScreen
        doc={document}
        encadrementId={id}
        dossierId={dossier.id}
        nomDossier={dossier.nom}
        encadre={{
          id: encadre.id,
          nom: encadre.nom,
          prenom: encadre.prenom,
          matricule: encadre.matricule,
        }}
        niveau={niveau}
        peutValider={view.encadrement.mon_role === "directeur"}
        retourHref={retourHref}
      />
    </TeacherAppShell>
  );
}
