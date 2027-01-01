import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getDossiers, listCorrespondants, listerBrouillons, scopeBrouillon } from "@/features/encadrement/server/mail-service";
import { normaliserDossier, normaliserLibelle, normaliserFiltre, MAIL_BASE_DOCTORANT } from "@/features/encadrement/domain/mail";
import type { MailBrouillonsResponse, MailCorrespondantView } from "@/features/encadrement/domain/mail";
import { MailCorrespondentsScreen } from "@/features/encadrement/components/mail-correspondents-screen";
import { MailDraftsScreen } from "@/features/encadrement/components/mail-drafts-screen";
import { DoctorantAppShell } from "../../doctorant-shell";

export const metadata = { title: "Espace doctorant · Dossier de messages" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantMailDossierPage({
  params,
  searchParams,
}: {
  params: Promise<{ dossier: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const { dossier: dossierParam } = await params;
  const dossier = normaliserDossier(dossierParam);
  if (!dossier) notFound();
  const sp = await searchParams;
  const libelle = normaliserLibelle(premier(sp.libelle));
  const filtre = normaliserFiltre(premier(sp.filtre));
  const q = premier(sp.q).trim().slice(0, 80);
  const acteur = { role: "etudiant" as const, id: student.id };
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
    <DoctorantAppShell student={student} shellClassName="mail-shell">
      {brouillons ? (
        <MailDraftsScreen
          brouillons={brouillons}
          counters={counters}
          userId={student.id}
          initialSearch={q}
          basePath={MAIL_BASE_DOCTORANT}
        />
      ) : (
        <MailCorrespondentsScreen
          dossier={dossier}
          libelle={libelle}
          correspondants={(correspondants?.donnees ?? []) as MailCorrespondantView[]}
          brouillons={null}
          counters={counters}
          userId={student.id}
          initialSearch={q}
          basePath={MAIL_BASE_DOCTORANT}
        />
      )}
    </DoctorantAppShell>
  );
}
