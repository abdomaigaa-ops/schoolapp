import { EspacePied } from "@/components/espace-pied";
import { notFound, redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { getTeacherSlotDetail } from "@/lib/teacher-schedule-server";
import { dateOfSlot, isSlotFuture, shortDayDate } from "@/lib/teacher-schedule";
import { TeacherAppShell } from "../../../teacher-app-shell";
import { SignalementForm } from "./signalement-form";
import styles from "../../teacher-edt.module.css";

export const metadata = { title: "Espace enseignant · Signalement" };

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slotId: string }> };

export default async function TeacherChangeRequestPage({ params }: PageProps) {
  const teacher = await requireTeacher();
  const { slotId } = await params;
  const detail = await getTeacherSlotDetail(teacher.id, slotId);
  if (!detail) notFound();
  const date = dateOfSlot(detail.slot.week, detail.slot.day);
  if (detail.slot.cancelled || !date || !isSlotFuture(detail.slot.week, detail.slot.day)) {
    redirect(`/enseignant/emploi-du-temps/${slotId}`);
  }

  const { slot } = detail;
  const seanceLabel = `${slot.course.title} · ${shortDayDate(date)} · ${slot.start}–${slot.end}`;

  return (
    <TeacherAppShell teacher={teacher}>
      <section className={`page ${styles.pageWrap}`}>
        <SignalementForm
          slotId={slot.id}
          seanceLabel={seanceLabel}
          defaultDay={slot.day}
          defaultStart={slot.start}
          defaultEnd={slot.end}
        />
        <footer className={styles.footer}>
          <p><EspacePied espace="enseignant" /></p>
        </footer>
      </section>
    </TeacherAppShell>
  );
}
