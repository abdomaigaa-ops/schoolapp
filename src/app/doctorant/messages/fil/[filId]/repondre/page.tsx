import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import {
  annuaireInterlocuteurs,
  chargerBrouillon,
  getThread,
  prefillComposition,
  scopeBrouillon,
} from "@/features/encadrement/server/mail-service";
import {
  normaliserMode,
  normaliserDossier,
  normaliserLibelle,
  normaliserFiltre,
  construireQsMail,
  MAIL_BASE_DOCTORANT,
} from "@/features/encadrement/domain/mail";
import { MailComposer } from "@/features/encadrement/components/mail-composer";
import { DoctorantAppShell } from "../../../../doctorant-shell";

export const metadata = { title: "Espace doctorant · Répondre" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantReplyPage({
  params,
  searchParams,
}: {
  params: Promise<{ filId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const { filId } = await params;
  const sp = await searchParams;
  const mode = normaliserMode(premier(sp.mode));
  const dossier = normaliserDossier(premier(sp.dossier));
  const libelle = normaliserLibelle(premier(sp.libelle));
  const filtre = normaliserFiltre(premier(sp.filtre));
  const q = premier(sp.q).trim().slice(0, 80);
  const encadrement = premier(sp.encadrement).trim() || null;
  const brouillonId = premier(sp.brouillon).trim() || null;
  const acteur = { role: "etudiant" as const, id: student.id, prenom: student.firstName, nom: student.lastName };
  let initial;
  let resolvedBrouillonId = brouillonId;
  if (brouillonId) {
    const b = await chargerBrouillon(scopeBrouillon(acteur), brouillonId);
    if (b) initial = b;
    else {
      resolvedBrouillonId = null;
      initial = await prefillComposition(acteur, filId, mode);
    }
  } else {
    initial = await prefillComposition(acteur, filId, mode);
  }
  let thread;
  try {
    thread = await getThread(acteur, filId);
  } catch {
    notFound();
  }
  const directory = await annuaireInterlocuteurs(acteur);
  const selection = { dossier: dossier ?? thread.dossier, libelle, filtre, q, encadrement };
  const retour = `${MAIL_BASE_DOCTORANT}/fil/${encodeURIComponent(filId)}${construireQsMail(selection, { dossier: true })}`;
  const retourLabel = mode === "transferer" ? "Message" : thread.correspondant_nom || "Message";
  return (
    <DoctorantAppShell student={student} shellClassName="conversation-shell mail-shell">
      <MailComposer
        initial={initial}
        directory={directory}
        brouillonId={resolvedBrouillonId}
        retour={retour}
        retourLabel={retourLabel}
      />
    </DoctorantAppShell>
  );
}
