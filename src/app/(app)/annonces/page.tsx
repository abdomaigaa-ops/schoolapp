import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { adapter } from "@/lib/adapter";
import { getStudentAnnouncements } from "@/lib/announcements";
import { formatYearLabel } from "@/lib/format";
import { vocabulaire } from "@/lib/vocabulaire";
import { AnnoncesView } from "./annonces-view";

export const dynamic = "force-dynamic";

export default async function AnnoncesPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const years = await adapter.getYears(student.id);
  const academicYear = formatYearLabel(years[0] ?? "2026/2027");
  const initial = await getStudentAnnouncements(student);

  const voc = vocabulaire(brand.profilEtablissement);
  return (
    <AnnoncesView
      ecoleDe={voc.schoolNameDe(brand.schoolName)}
      academicYear={academicYear}
      initial={initial}
    />
  );
}
