import Link from "next/link";
import { BoutonRetour } from "@/components/bouton-retour";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { adapter } from "@/lib/adapter";
import { formatYearLabel } from "@/lib/format";
import { getStudentAnnouncements, markAnnouncementRead } from "@/lib/announcements";
import { AnnonceDetailCard } from "../annonce-detail-card";
import { ANNONCE_CATEGORY_LABEL } from "../annonce-style";
import { StudentFooter } from "@/components/student-footer";

export const dynamic = "force-dynamic";

export default async function AnnonceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const student = await requireStudent();
  const brand = await getBrand();
  const years = await adapter.getYears(student.id);
  const academicYear = formatYearLabel(years[0] ?? "2026/2027");
  const { id } = await params;

  const items = await getStudentAnnouncements(student);
  const a = items.find((x) => x.id === id);
  if (!a) notFound();

  await markAnnouncementRead(student, a.id);

  function shortDateTime(iso: string): string {
    const d = new Date(iso);
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${d.getUTCFullYear()}`;
  }

  return (
    <div className="page bg-white">
      <header className="page-head pl-3 pr-4 pb-2 pt-3 md:px-8">
        <BoutonRetour href="/annonces" />
        <h1 className="page-title mt-2 text-[1.375rem] font-bold leading-tight text-[#16202b] md:text-[1.5rem]">
          {a.title}
        </h1>
        <p className="muted mt-0.5 text-[13px] text-[#5f7083]">
          {ANNONCE_CATEGORY_LABEL[a.category]} · {shortDateTime(a.publishedAt)} · {brand.schoolName} • {academicYear}
        </p>
      </header>

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-8">
        <AnnonceDetailCard a={a} downloadHref={a.attachment ? `/api/annonces/${a.id}/pdf` : ""} />
      </div>

      <StudentFooter text={`${brand.appName} · Espace étudiant`} />
    </div>
  );
}