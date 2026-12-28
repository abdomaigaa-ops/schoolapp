import Link from "next/link";
import { BoutonRetour } from "@/components/bouton-retour";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant } from "@/features/doctorant/server/moi";
import { getDoctorantAnnouncements, markDoctorantAnnouncementRead } from "@/lib/announcements";
import { AnnonceDetailCard } from "@/app/(app)/annonces/annonce-detail-card";
import { ANNONCE_CATEGORY_LABEL } from "@/app/(app)/annonces/annonce-style";
import { DoctorantAppShell } from "../../doctorant-shell";

export const dynamic = "force-dynamic";

export default async function DoctorantAnnonceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const student = await requireStudent();
  if (!estDoctorant(student)) {
    // fallback
  }
  const { id } = await params;
  const items = await getDoctorantAnnouncements(student);
  const a = items.find((x) => x.id === id);
  if (!a) notFound();
  await markDoctorantAnnouncementRead(student.id, a.id);

  function shortDateTime(iso: string): string {
    const d = new Date(iso);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  }

  return (
    <DoctorantAppShell student={student}>
      <div className="page bg-white">
        <header className="page-head pl-3 pr-4 pb-2 pt-3 md:px-8">
          <BoutonRetour href="/doctorant/annonces" />
          <h1 className="page-title mt-2 text-[1.375rem] font-bold leading-tight text-[#16202b] md:text-[1.5rem]">{a.title}</h1>
          <p className="muted mt-0.5 text-[13px] text-[#5f7083]">{ANNONCE_CATEGORY_LABEL[a.category]} · {shortDateTime(a.publishedAt)}</p>
        </header>
        <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-8">
          <AnnonceDetailCard a={a} downloadHref={a.attachment ? `/api/annonces/${a.id}/pdf` : ""} />
        </div>
      </div>
    </DoctorantAppShell>
  );
}