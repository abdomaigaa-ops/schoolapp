import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { listCorrespondants, getDossiers } from "@/features/encadrement/server/mail-service";
import { normaliserDossier, normaliserLibelle, normaliserFiltre } from "@/features/encadrement/domain/mail";
import { MailFoldersScreen } from "@/features/encadrement/components/mail-folders-screen";
import { MailCorrespondentsScreen } from "@/features/encadrement/components/mail-correspondents-screen";
import { TeacherAppShell } from "../teacher-app-shell";

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  const libelle = normaliserLibelle(premier(sp.libelle));
  const dossier = normaliserDossier(premier(sp.dossier));
  if (libelle) redirect(`/enseignant/messages/reception?libelle=${libelle}`);
  if (dossier) redirect(`/enseignant/messages/${dossier}`);

  const q = premier(sp.q).trim().slice(0, 80);
  const acteur = { role: "enseignant" as const, id: teacher.id };
  const [correspondants, counters] = await Promise.all([
    listCorrespondants(acteur, { dossier: "reception", q: q || undefined }),
    getDossiers(acteur),
  ]);

  return (
    <TeacherAppShell teacher={teacher} shellClassName="mail-shell">
      <div className="mailHome">
        <MailFoldersScreen counters={counters} />
        <div className="mailHomeDesktopOnly">
          <MailCorrespondentsScreen
            dossier="reception"
            libelle={null}
            correspondants={correspondants.donnees}
            pagination={correspondants.pagination}
            brouillons={null}
            counters={counters}
            userId={teacher.id}
            initialSearch={q}
          />
        </div>
      </div>
    </TeacherAppShell>
  );
}
