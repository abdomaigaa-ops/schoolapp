import Link from "next/link";
import { BoutonRetour } from "@/components/bouton-retour";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAnnouncements, markTeacherAnnouncementRead } from "@/lib/announcements";
import { AnnonceDetailCard } from "@/app/(app)/annonces/annonce-detail-card";
import { ANNONCE_CATEGORY_LABEL } from "@/app/(app)/annonces/annonce-style";
import { TeacherAppShell } from "../../teacher-app-shell";

export const dynamic = "force-dynamic";

export default async function TeacherAnnonceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const items = await getTeacherAnnouncements(teacher);
  const a = items.find((x) => x.id === id);
  if (!a) notFound();
  await markTeacherAnnouncementRead(teacher.id, a.id);

  function shortDateTime(iso: string): string {
    const d = new Date(iso);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  }

  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <div className="page bg-white">
        <header className="page-head pl-3 pr-4 pb-2 pt-3 md:px-8">
          <BoutonRetour href="/enseignant/annonces" />
          <h1 className="page-title mt-2 text-[1.375rem] font-bold leading-tight text-[#16202b] md:text-[1.5rem]">{a.title}</h1>
          <p className="muted mt-0.5 text-[13px] text-[#5f7083]">{ANNONCE_CATEGORY_LABEL[a.category]} · {shortDateTime(a.publishedAt)}</p>
        </header>
        <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-8">
          <AnnonceDetailCard a={a} downloadHref={a.attachment ? `/api/annonces/${a.id}/pdf` : ""} />
        </div>
      </div>
    </TeacherAppShell>
  );
}