import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getDossiers, listCorrespondants, listMessagesCorrespondant } from "@/features/encadrement/server/mail-service";
import { normaliserDossier, normaliserLibelle, normaliserFiltre, MAIL_BASE_DOCTORANT } from "@/features/encadrement/domain/mail";
import { MailThreadsScreen } from "@/features/encadrement/components/mail-threads-screen";
import { DoctorantAppShell } from "../../../doctorant-shell";

export const metadata = { title: "Espace doctorant · Conversation" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantMailCorrespondantPage({
  params,
  searchParams,
}: {
  params: Promise<{ dossier: string; correspondantId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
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
  const acteur = { role: "etudiant" as const, id: student.id };
  const [list, counters, correspondants] = await Promise.all([
    listMessagesCorrespondant(acteur, { dossier, libelle: libelle ?? undefined, correspondant: correspondantId }),
    getDossiers(acteur),
    listCorrespondants(acteur, { dossier, libelle: libelle ?? undefined }),
  ]);
  const corr = correspondants.donnees.find((c) => c.id === correspondantId);
  const first = list.donnees[0];
  if (!corr && !first) redirect(`${MAIL_BASE_DOCTORANT}/${dossier}`);
  const correspondant = corr
    ? { id: corr.id, nom: corr.nom, initiales: corr.initiales, type: corr.type, niveau_label: corr.niveau_label }
    : {
        id: first.correspondant_id,
        nom: first.correspondant_nom,
        initiales: first.correspondant_initiales,
        type: first.correspondant_type,
        niveau_label: first.niveau_label,
      };
  return (
    <DoctorantAppShell student={student} shellClassName="mail-shell">
      <MailThreadsScreen
        dossier={dossier}
        libelle={libelle}
        correspondant={correspondant}
        initialList={list}
        counters={counters}
        userId={student.id}
        initialSearch={q}
        basePath={MAIL_BASE_DOCTORANT}
      />
    </DoctorantAppShell>
  );
}
