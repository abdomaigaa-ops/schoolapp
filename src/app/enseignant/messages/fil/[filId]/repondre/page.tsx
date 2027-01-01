import { notFound, redirect } from "next/navigation";
import { ErreurApi } from "@/features/encadrement/server/http";
import { requireTeacher } from "@/lib/teacher-session";
import { chargerBrouillon, annuaireMail, getThread, prefillComposition } from "@/features/encadrement/server/mail-service";
import { normaliserMode, normaliserDossier, normaliserLibelle, normaliserFiltre, construireQsMail } from "@/features/encadrement/domain/mail";
import { MailComposer } from "@/features/encadrement/components/mail-composer";
import { TeacherAppShell } from "../../../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Répondre" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherReplyPage({
  params,
  searchParams,
}: {
  params: Promise<{ filId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const { filId } = await params;
  const sp = await searchParams;
  const mode = normaliserMode(premier(sp.mode));
  const dossier = normaliserDossier(premier(sp.dossier));
  const libelle = normaliserLibelle(premier(sp.libelle));
  const filtre = normaliserFiltre(premier(sp.filtre));
  const q = premier(sp.q).trim().slice(0, 80);
  const encadrement = premier(sp.encadrement).trim() || null;
  const brouillonId = premier(sp.brouillon).trim() || null;

  const acteurComplet = (await (await import("@/features/encadrement/server/actor")).getActeur())!;
  const opts = {
    dossier: dossier ?? undefined,
    libelle: libelle ?? undefined,
    filtre: filtre ?? undefined,
    q: q || undefined,
    encadrement: encadrement ?? undefined,
  };

  let initial;
  let resolvedBrouillonId = brouillonId;
  if (brouillonId) {
    const b = await chargerBrouillon(teacher.id, brouillonId);
    if (b) initial = b;
    else {
      resolvedBrouillonId = null;
      initial = await prefillComposition(acteurComplet, filId, mode);
    }
  } else {
    initial = await prefillComposition(acteurComplet, filId, mode);
  }

  let thread;
  try {
    thread = await getThread({ role: "enseignant", id: teacher.id }, filId, opts);
  } catch (e) {
    if (e instanceof ErreurApi && e.status === 404) {
      redirect("/enseignant/messages");
    }
    notFound();
  }

  const directory = await annuaireMail(teacher.id);
  const selection = { dossier: dossier ?? thread.dossier, libelle, filtre, q, encadrement };
  const retour = `/enseignant/messages/fil/${encodeURIComponent(filId)}${construireQsMail(selection, { dossier: true })}`;
  const retourLabel =
    mode === "transferer"
      ? "Message"
      : thread.correspondant_nom || "Message";

  return (
    <TeacherAppShell teacher={teacher} shellClassName="conversation-shell mail-shell">
      <MailComposer
        initial={initial}
        directory={directory}
        brouillonId={resolvedBrouillonId}
        retour={retour}
        retourLabel={retourLabel}
      />
    </TeacherAppShell>
  );
}
