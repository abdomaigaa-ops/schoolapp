import { forbidden, notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import {
  getIncidentStore,
  getMoi,
  getSurveillancesMoi,
} from "@/features/doctorant/server/moi";
import { SurveillanceIncidentView } from "@/features/surveillances/components/surveillances-ui";
import { DoctorantAppShell } from "../../../doctorant-shell";
import { DoctorantFooter } from "../../../ui";
import { signalerIncidentAction } from "../../../actions";

export const metadata = { title: "Espace doctorant · Incident de surveillance" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantSurveillanceIncidentPage({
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
  const incidents = (await getIncidentStore(student)).filter((i) => i.surveillanceId === surv.id);
  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <SurveillanceIncidentView
          basePath="/doctorant/surveillances"
          surv={surv}
          incidents={incidents}
          ok={premier(sp.incident) === "1"}
          erreur={premier(sp.erreur)}
          incidentAction={signalerIncidentAction.bind(null, surv.id)}
        />
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
