import { EspacePied } from "@/components/espace-pied";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getSurveillancesEnseignant } from "@/features/surveillances/server/surveillances";
import { SurveillanceConsignesView } from "@/features/surveillances/components/surveillances-ui";
import { TeacherAppShell } from "../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Surveillance" };

export const dynamic = "force-dynamic";

export default async function TeacherSurveillanceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const surv = (await getSurveillancesEnseignant(teacher.id)).find((s) => s.id === id) ?? null;
  if (!surv) notFound();
  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page">
        <SurveillanceConsignesView basePath="/enseignant/surveillances" surv={surv} />
        <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
          <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
            <EspacePied espace="enseignant" />
          </p>
        </footer>
      </section>
    </TeacherAppShell>
  );
}
