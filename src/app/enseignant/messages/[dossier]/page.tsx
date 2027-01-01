import { notFound, redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import {
  correspondantPourEncadrement,
  getDossiers,
  getThread,
  listCorrespondants,
  listerBrouillons,
  scopeBrouillon,
} from "@/features/encadrement/server/mail-service";
import { normaliserDossier, normaliserLibelle, normaliserFiltre } from "@/features/encadrement/domain/mail";
import type { MailBrouillonsResponse, MailCorrespondantView } from "@/features/encadrement/domain/mail";
import { MailCorrespondentsScreen } from "@/features/encadrement/components/mail-correspondents-screen";
import { MailDraftsScreen } from "@/features/encadrement/components/mail-drafts-screen";
import { TeacherAppShell } from "../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Dossier de messages" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherMailDossierPage({
  params,
  searchParams,
}: {
  params: Promise<{ dossier: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const { dossier: dossierParam } = await params;
  const dossier = normaliserDossier(dossierParam);
  if (!dossier) {
    // Compatibilité avec d'anciens liens de notification (/enseignant/messages/{id})
    // qui pointaient vers un fil sans le segment « fil ».
    try {
      await getThread({ role: "enseignant", id: teacher.id }, dossierParam, {});
      redirect(`/enseignant/messages/fil/${encodeURIComponent(dossierParam)}`);
    } catch {
      notFound();
    }
  }

  const sp = await searchParams;
  const libelle = normaliserLibelle(premier(sp.libelle));
  const filtre = normaliserFiltre(premier(sp.filtre));
  const q = premier(sp.q).trim().slice(0, 80);
  const encadrement = premier(sp.encadrement).trim() || null;

  if (encadrement && !libelle) {
    const correspondantId = await correspondantPourEncadrement(teacher.id, encadrement);
    if (correspondantId) {
      redirect(`/enseignant/messages/reception/${encodeURIComponent(correspondantId)}?encadrement=${encodeURIComponent(encadrement)}`);
    }
  }

  const acteur = { role: "enseignant" as const, id: teacher.id };
  const [counters, correspondants] = await Promise.all([
    getDossiers(acteur),
    dossier === "brouillons" && !libelle
      ? Promise.resolve(null)
      : listCorrespondants(acteur, { dossier, libelle: libelle ?? undefined }),
  ]);

  let brouillons: MailBrouillonsResponse | null = null;
  if (dossier === "brouillons" && !libelle) {
    brouillons = await listerBrouillons(scopeBrouillon(acteur));
  }

  return (
    <TeacherAppShell teacher={teacher} shellClassName="mail-shell">
      {brouillons ? (
        <MailDraftsScreen
          brouillons={brouillons}
          counters={counters}
          userId={teacher.id}
          initialSearch={q}
        />
      ) : (
        <MailCorrespondentsScreen
          dossier={dossier}
          libelle={libelle}
          correspondants={(correspondants?.donnees ?? []) as MailCorrespondantView[]}
          brouillons={null}
          counters={counters}
          userId={teacher.id}
          initialSearch={q}
        />
      )}
    </TeacherAppShell>
  );
}
