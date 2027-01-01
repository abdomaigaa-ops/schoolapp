import { forbidden, notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi, getSurveillancesMoi } from "@/features/doctorant/server/moi";
import { SurveillanceConsignesView } from "@/features/surveillances/components/surveillances-ui";
import { DoctorantAppShell } from "../../doctorant-shell";
import { DoctorantFooter } from "../../ui";

export const metadata = { title: "Espace doctorant · Surveillance" };

export const dynamic = "force-dynamic";

export default async function DoctorantSurveillanceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const student = await requireStudent();
  const { id } = await params;
  const moi = await getMoi(student);
  if (!peut(moi.capacites, "examens.surveiller", {}, { portee: "surveillance" })) forbidden();
  const surv = (await getSurveillancesMoi(student)).find((s) => s.id === id) ?? null;
  if (!surv) notFound();
  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <SurveillanceConsignesView basePath="/doctorant/surveillances" surv={surv} />
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
