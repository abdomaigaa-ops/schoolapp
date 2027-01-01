import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getDossiers, listCorrespondants } from "@/features/encadrement/server/mail-service";
import { normaliserDossier, normaliserLibelle, MAIL_BASE_DOCTORANT } from "@/features/encadrement/domain/mail";
import { MailFoldersScreen } from "@/features/encadrement/components/mail-folders-screen";
import { MailCorrespondentsScreen } from "@/features/encadrement/components/mail-correspondents-screen";
import { DoctorantAppShell } from "../doctorant-shell";

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const sp = await searchParams;
  const libelle = normaliserLibelle(premier(sp.libelle));
  const dossier = normaliserDossier(premier(sp.dossier));
  if (libelle) redirect(`${MAIL_BASE_DOCTORANT}/reception?libelle=${libelle}`);
  if (dossier) redirect(`${MAIL_BASE_DOCTORANT}/${dossier}`);
  const q = premier(sp.q).trim().slice(0, 80);
  const acteur = { role: "etudiant" as const, id: student.id };
  const [correspondants, counters] = await Promise.all([
    listCorrespondants(acteur, { dossier: "reception", q: q || undefined }),
    getDossiers(acteur),
  ]);
  return (
    <DoctorantAppShell student={student} shellClassName="mail-shell">
      <div className="mailHome">
        <MailFoldersScreen counters={counters} basePath={MAIL_BASE_DOCTORANT} />
        <div className="mailHomeDesktopOnly">
          <MailCorrespondentsScreen
            dossier="reception"
            libelle={null}
            correspondants={correspondants.donnees}
            pagination={correspondants.pagination}
            brouillons={null}
            counters={counters}
            userId={student.id}
            initialSearch={q}
            basePath={MAIL_BASE_DOCTORANT}
          />
        </div>
      </div>
    </DoctorantAppShell>
  );
}
