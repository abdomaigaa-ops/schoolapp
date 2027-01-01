import { notFound, redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getDossiers, listCorrespondants, listMessagesCorrespondant } from "@/features/encadrement/server/mail-service";
import { normaliserDossier, normaliserLibelle, normaliserFiltre } from "@/features/encadrement/domain/mail";
import { MailThreadsScreen } from "@/features/encadrement/components/mail-threads-screen";
import { TeacherAppShell } from "../../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Conversation" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherMailCorrespondantPage({
  params,
  searchParams,
}: {
  params: Promise<{ dossier: string; correspondantId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const { dossier: dossierParam, correspondantId: correspondantBrut } = await params;
  let correspondantId = correspondantBrut;
  try {
    correspondantId = decodeURIComponent(correspondantBrut);
  } catch {
    correspondantId = correspondantBrut;
  }
  const dossier = normaliserDossier(dossierParam);
  if (!dossier || dossier === "brouillons") notFound();

  const sp = await searchParams;
  const libelle = normaliserLibelle(premier(sp.libelle));
  const filtre = normaliserFiltre(premier(sp.filtre));
  const q = premier(sp.q).trim().slice(0, 80);

  const acteur = { role: "enseignant" as const, id: teacher.id };
  const [list, counters, correspondants] = await Promise.all([
    listMessagesCorrespondant(acteur, { dossier, libelle: libelle ?? undefined, correspondant: correspondantId }),
    getDossiers(acteur),
    listCorrespondants(acteur, { dossier, libelle: libelle ?? undefined }),
  ]);

  const corr = correspondants.donnees.find((c) => c.id === correspondantId);
  const first = list.donnees[0];
  if (!corr && !first) redirect(`/enseignant/messages/${dossier}`);

  const correspondant = corr
    ? {
        id: corr.id,
        nom: corr.nom,
        initiales: corr.initiales,
        type: corr.type,
        niveau_label: corr.niveau_label,
      }
    : {
        id: first.correspondant_id,
        nom: first.correspondant_nom,
        initiales: first.correspondant_initiales,
        type: first.correspondant_type,
        niveau_label: first.niveau_label,
      };

  return (
    <TeacherAppShell teacher={teacher} shellClassName="mail-shell">
      <MailThreadsScreen
        dossier={dossier}
        libelle={libelle}
        correspondant={correspondant}
        initialList={list}
        counters={counters}
        userId={teacher.id}
        initialSearch={q}
      />
    </TeacherAppShell>
  );
}
