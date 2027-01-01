import { EspacePied } from "@/components/espace-pied";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import {
  getPresencesEnseignant,
  getSurveillancesEnseignant,
} from "@/features/surveillances/server/surveillances";
import { SurveillancePresenceView } from "@/features/surveillances/components/surveillances-ui";
import { TeacherAppShell } from "../../../teacher-app-shell";
import { enregistrerPresenceEnseignantAction } from "../../actions";

export const metadata = { title: "Espace enseignant · Appel de surveillance" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherSurveillanceAppelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const sp = await searchParams;
  const surv = (await getSurveillancesEnseignant(teacher.id)).find((s) => s.id === id) ?? null;
  if (!surv) notFound();
  const { enregistre, etudiants } = await getPresencesEnseignant(teacher.id, surv.id);
  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <SurveillancePresenceView
          basePath="/enseignant/surveillances"
          surv={surv}
          enregistre={enregistre}
          etudiants={etudiants}
          ok={premier(sp.ok) === "1"}
          erreur={premier(sp.erreur)}
          presenceAction={enregistrerPresenceEnseignantAction.bind(null, surv.id)}
        />
        <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
          <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
            <EspacePied espace="enseignant" />
          </p>
        </footer>
      </section>
    </TeacherAppShell>
  );
}
