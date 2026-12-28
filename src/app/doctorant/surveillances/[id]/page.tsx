import { forbidden, notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi, getSurveillancesMoi } from "@/features/doctorant/server/moi";
import { SurveillanceConsignesView } from "@/features/surveillances/components/surveillances-ui";
import { DoctorantAppShell } from "../../doctorant-shell";
import { BoutonRetour } from "@/components/bouton-retour";
import { DoctorantFooter } from "../../ui";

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
        <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant/surveillances" /></div>
        <SurveillanceConsignesView basePath="/doctorant/surveillances" surv={surv} />
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
