import { requireStudent } from "@/lib/session";
import { estDoctorant } from "@/features/doctorant/server/moi";
import { getDoctorantAnnouncements } from "@/lib/announcements";
import { DoctorantAppShell } from "../doctorant-shell";
import { AnnoncesView } from "@/app/(app)/annonces/annonces-view";
import { markDoctorantAnnouncementReadAction } from "@/app/actions";

export const metadata = { title: "Espace doctorant · Annonces" };

export const dynamic = "force-dynamic";

export default async function DoctorantAnnoncesPage() {
  const student = await requireStudent();
  if (!estDoctorant(student)) {
    // fallback
  }
  const initial = await getDoctorantAnnouncements(student);
  return (
    <DoctorantAppShell student={student}>
      <AnnoncesView
        schoolName="Espace doctorant"
        initial={initial}
        markReadAction={markDoctorantAnnouncementReadAction}
        detailBasePath="/doctorant/annonces"
        backHref="/doctorant"
        backParent="Tableau de bord"
      />
    </DoctorantAppShell>
  );
}
