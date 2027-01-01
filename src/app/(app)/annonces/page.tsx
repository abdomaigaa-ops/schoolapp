import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { adapter } from "@/lib/adapter";
import { getStudentAnnouncements } from "@/lib/announcements";
import { formatYearLabel } from "@/lib/format";
import { AnnoncesView } from "./annonces-view";

export const metadata = { title: "Espace étudiant · Annonces" };

export const dynamic = "force-dynamic";

export default async function AnnoncesPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const years = await adapter.getYears(student.id);
  const academicYear = formatYearLabel(years[0] ?? "");
  const initial = await getStudentAnnouncements(student);

  return (
    <AnnoncesView
      schoolName={brand.schoolName}
      academicYear={academicYear}
      initial={initial}
      backHref="/tableau-de-bord"
      backParent="Tableau de bord"
    />
  );
}
