import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherAnnouncements } from "@/lib/announcements";
import { TeacherAppShell } from "../teacher-app-shell";
import { AnnoncesView } from "@/app/(app)/annonces/annonces-view";
import { markTeacherAnnouncementReadAction } from "@/app/actions";

export const metadata = { title: "Espace enseignant · Annonces" };

export const dynamic = "force-dynamic";

export default async function TeacherAnnoncesPage() {
  const teacher = await requireTeacher();
  const initial = await getTeacherAnnouncements(teacher);
  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <AnnoncesView
        schoolName="Espace enseignant"
        academicYear=""
        initial={initial}
        markReadAction={markTeacherAnnouncementReadAction}
        detailBasePath="/enseignant/annonces"
        backHref="/enseignant"
        backParent="Tableau de bord"
      />
    </TeacherAppShell>
  );
}
