import { requireTeacher } from "@/lib/teacher-session";
import { chargerBrouillon, annuaireMail } from "@/features/encadrement/server/mail-service";
import { pieceJointeDocument } from "@/features/encadrement/server/documents-service";
import { titreEnseignant } from "@/lib/teacher-title";
import { normaliserDossier, normaliserLibelle, normaliserFiltre, construireQsMail } from "@/features/encadrement/domain/mail";
import type { MailComposeView, MailParticipant } from "@/features/encadrement/domain/mail";
import { MailComposer } from "@/features/encadrement/components/mail-composer";
import { TeacherAppShell } from "../../teacher-app-shell";

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherNewMessagePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  const dossier = normaliserDossier(premier(sp.dossier));
  const libelle = normaliserLibelle(premier(sp.libelle));
  const filtre = normaliserFiltre(premier(sp.filtre));
  const q = premier(sp.q).trim().slice(0, 80);
  const encadrement = premier(sp.encadrement).trim() || null;
  const brouillonId = premier(sp.brouillon).trim() || null;
  const correspondant = premier(sp.correspondant).trim() || null;
  const objet = premier(sp.objet).trim().slice(0, 200);
  const documentId = premier(sp.document).trim() || null;

  const de = {
    nom: `${titreEnseignant(teacher.gradeCode)} ${teacher.firstName} ${teacher.lastName}`.trim(),
    sous_titre: (teacher.departement || teacher.faculte || teacher.etablissement || "Espace enseignant").trim(),
  };

  const directory = await annuaireMail(teacher.id);

  let initial: MailComposeView = {
    id: null as string | null,
    fil_id: null as string | null,
    mode: "nouveau" as const,
    de,
    a: [],
    cc: [],
    cci: [],
    objet: "",
    corps_html: "",
    pieces_jointes: [],
    enregistre_le: null as string | null,
  };
  let resolvedBrouillonId = brouillonId;
  if (brouillonId) {
    const b = await chargerBrouillon(teacher.id, brouillonId);
    if (b) initial = b;
    else resolvedBrouillonId = null;
  } else if (correspondant) {
    const item = directory.interlocuteurs.find((p) => p.id === correspondant);
    if (item) {
      const participant: MailParticipant = {
        id: item.id,
        nom: item.nom,
        initiales: item.initiales,
        role: item.type === "administration" ? "administration" : "encadre",
      };
      initial = { ...initial, a: [participant] };
    }
  }

  // Réponse à un document d'encadrement : objet prérempli et version courante jointe.
  if (!brouillonId) {
    if (objet) initial = { ...initial, objet };
    if (documentId) {
      try {
        const piece = await pieceJointeDocument(teacher.id, documentId);
        if (piece) initial = { ...initial, pieces_jointes: [...initial.pieces_jointes, piece] };
      } catch {
        // Document inaccessible ou supprimé : le message s'ouvre sans pièce jointe.
      }
    }
  }
  const selection = { dossier: dossier ?? (libelle ? null : "reception"), libelle, filtre, q, encadrement };
  const retour = `/enseignant/messages/reception${construireQsMail(selection)}`;

  return (
    <TeacherAppShell teacher={teacher} shellClassName="conversation-shell mail-shell">
      <MailComposer
        initial={initial}
        directory={directory}
        brouillonId={resolvedBrouillonId}
        retour={retour}
        retourLabel="Messagerie"
      />
    </TeacherAppShell>
  );
}
