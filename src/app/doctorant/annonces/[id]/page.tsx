import { EnTetePilote } from "@/components/en-tete-pilote";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant } from "@/features/doctorant/server/moi";
import { getDoctorantAnnouncements, markDoctorantAnnouncementRead } from "@/lib/announcements";
import { AnnonceDetailCard } from "@/app/(app)/annonces/annonce-detail-card";
import { ANNONCE_CATEGORY_LABEL } from "@/app/(app)/annonces/annonce-style";
import { DoctorantAppShell } from "../../doctorant-shell";

export const metadata = { title: "Espace doctorant · Annonce" };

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
        <EnTetePilote
          title={a.title}
          subtitle={`${ANNONCE_CATEGORY_LABEL[a.category]} · ${shortDateTime(a.publishedAt)}`}
          backHref="/doctorant/annonces"
          backParent="Annonces & avis"
        />
        <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-8">
          <AnnonceDetailCard a={a} downloadHref={a.attachment ? `/api/annonces/${a.id}/pdf` : ""} />
        </div>
      </div>
    </DoctorantAppShell>
  );
}