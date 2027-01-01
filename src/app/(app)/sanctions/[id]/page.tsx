import { notFound } from "next/navigation";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { adapter } from "@/lib/adapter";
import { formatYearLabel } from "@/lib/format";
import { DisciplineDetailCard } from "../discipline-detail-card";
import { StudentFooter } from "@/components/student-footer";

export const metadata = { title: "Espace étudiant · Sanction" };

export const dynamic = "force-dynamic";

export default async function DisciplineDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const student = await requireStudent();
  const brand = await getBrand();
  const years = await adapter.getYears(student.id);
  const academicYear = formatYearLabel(years[0] ?? "");
  const { id } = await params;

  const events = await adapter.getDisciplineEvents(student.id);
  const e = events.find((x) => x.id === id);
  if (!e) notFound();

  const d = new Date(e.date);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const date = `${dd}/${mm}/${d.getUTCFullYear()}`;

  const downloadHref =
    e.kind === "CONVOCATION"
      ? `/api/convocations/${e.id}/pdf`
      : `/api/sanctions/${e.id}/pdf`;

  return (
    <div className="page bg-white">
      <EnTetePilote
        title={e.titre}
        subtitle={`${e.kind === "CONVOCATION" ? "Convocation" : "Sanction"} · ${e.statut} · ${date} · ${brand.schoolName} • ${academicYear}`}
        backHref="/sanctions"
        backParent="Sanctions & Convocations"
      />

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-8">
        <DisciplineDetailCard e={e} downloadHref={downloadHref} />
      </div>

      <StudentFooter text={`${brand.appName} · Espace étudiant`} />
    </div>
  );
}
