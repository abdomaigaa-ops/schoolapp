import { forbidden, notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import {
  getMoi,
  getPresencesSurveillance,
  getSurveillancesMoi,
} from "@/features/doctorant/server/moi";
import { SurveillancePresenceView } from "@/features/surveillances/components/surveillances-ui";
import { DoctorantAppShell } from "../../../doctorant-shell";
import { DoctorantFooter } from "../../../ui";
import { enregistrerPresenceAction } from "../../../actions";

export const metadata = { title: "Espace doctorant · Appel de surveillance" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantSurveillanceAppelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const { id } = await params;
  const sp = await searchParams;
  const moi = await getMoi(student);
  if (!peut(moi.capacites, "examens.surveiller", {}, { portee: "surveillance" })) forbidden();
  const surv = (await getSurveillancesMoi(student)).find((s) => s.id === id) ?? null;
  if (!surv) notFound();
  const { enregistre, etudiants } = await getPresencesSurveillance(student, surv.id);
  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <SurveillancePresenceView
          basePath="/doctorant/surveillances"
          surv={surv}
          enregistre={enregistre}
          etudiants={etudiants}
          ok={premier(sp.ok) === "1"}
          erreur={premier(sp.erreur)}
          presenceAction={enregistrerPresenceAction.bind(null, surv.id)}
        />
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
