import { notFound, redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherSlotDetail } from "@/lib/teacher-schedule-server";
import { isSlotToday } from "@/lib/teacher-schedule";
import { TeacherAppShell } from "../../../teacher-app-shell";
import { AppelView } from "./appel-view";

export const metadata = { title: "Espace enseignant · Appel" };

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slotId: string }> };

export default async function TeacherAttendancePage({ params }: PageProps) {
  const teacher = await requireTeacher();
  const { slotId } = await params;
  const detail = await getTeacherSlotDetail(teacher.id, slotId);
  if (!detail) notFound();
  if (!isSlotToday(detail.slot.week, detail.slot.day)) {
    redirect(`/enseignant/emploi-du-temps/${slotId}`);
  }

  return (
    <TeacherAppShell teacher={teacher}>
      <AppelView
        slot={detail.slot}
        students={detail.students}
        savedAttendance={detail.attendance}
      />
    </TeacherAppShell>
  );
}
