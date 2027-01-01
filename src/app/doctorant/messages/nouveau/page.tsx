import { requireStudent } from "@/lib/session";
import { annuaireInterlocuteurs, chargerBrouillon, scopeBrouillon } from "@/features/encadrement/server/mail-service";
import { MAIL_BASE_DOCTORANT, construireQsMail } from "@/features/encadrement/domain/mail";
import type { MailComposeView, MailParticipant } from "@/features/encadrement/domain/mail";
import { MailComposer } from "@/features/encadrement/components/mail-composer";
import { DoctorantAppShell } from "../../doctorant-shell";

export const metadata = { title: "Espace doctorant · Nouveau message" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantNewMessagePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const sp = await searchParams;
  const brouillonId = premier(sp.brouillon).trim() || null;
  const correspondant = premier(sp.correspondant).trim() || null;
  const acteur = { role: "etudiant" as const, id: student.id, prenom: student.firstName, nom: student.lastName };
  const directory = await annuaireInterlocuteurs(acteur);
  const de = { nom: `${student.firstName} ${student.lastName}`.trim(), sous_titre: "Espace doctorant" };
  let initial: MailComposeView = {
    id: null,
    fil_id: null,
    mode: "nouveau",
    de,
    a: [],
    cc: [],
    cci: [],
    objet: "",
    corps_html: "",
    pieces_jointes: [],
    enregistre_le: null,
  };
  let resolvedBrouillonId = brouillonId;
  if (brouillonId) {
    const b = await chargerBrouillon(scopeBrouillon(acteur), brouillonId);
    if (b) initial = b;
    else resolvedBrouillonId = null;
  } else if (correspondant) {
    const item = directory.interlocuteurs.find((p) => p.id === correspondant);
    if (item) {
      const participant: MailParticipant = {
        id: item.id,
        nom: item.nom,
        initiales: item.initiales,
        role: item.type === "administration" ? "administration" : item.type === "enseignant" ? "enseignant" : "encadre",
      };
      initial = { ...initial, a: [participant] };
    }
  }
  const selection = { dossier: "reception" as const, libelle: null, filtre: null, q: "", encadrement: null };
  const retour = `${MAIL_BASE_DOCTORANT}/reception${construireQsMail(selection)}`;
  return (
    <DoctorantAppShell student={student} shellClassName="conversation-shell mail-shell">
      <MailComposer
        initial={initial}
        directory={directory}
        brouillonId={resolvedBrouillonId}
        retour={retour}
        retourLabel="Messagerie"
      />
    </DoctorantAppShell>
  );
}
