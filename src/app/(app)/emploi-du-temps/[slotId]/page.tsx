import { EspacePied } from "@/components/espace-pied";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { adapter } from "@/lib/adapter";
import { getStudentSlotDetail } from "@/lib/student-schedule-server";
import { MESSAGE_CALENDRIER_NON_CONFIGURE } from "@/lib/calendrier";
import {
  changeOriginLabel,
  dateOfSlot,
  isSlotFuture,
  isSlotToday,
  longDayDateCapitalized,
  shortDayName,
  slotChange,
  timeRange,
} from "@/lib/teacher-schedule";
import styles from "@/app/enseignant/emploi-du-temps/teacher-edt.module.css";

export const metadata = { title: "Espace étudiant · Séance" };

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slotId: string }> };

export default async function StudentSessionDetailPage({ params }: PageProps) {
  const student = await requireStudent();
  const { slotId } = await params;

  const years = await adapter.getYears(student.id);
  const year = years[0] ?? "";
  const slot = await getStudentSlotDetail(student, year, slotId);
  if (!slot) notFound();

  const date = dateOfSlot(slot.week, slot.day);
  const dateLabel = date ? longDayDateCapitalized(date) : MESSAGE_CALENDRIER_NON_CONFIGURE;
  const today = date ? isSlotToday(slot.week, slot.day) : false;
  const future = date ? isSlotFuture(slot.week, slot.day) : false;
  const change = slotChange(slot);
  const originLabel = changeOriginLabel(slot.changeOrigin);
  const oldSlotDate = slot.oldDay !== null ? dateOfSlot(slot.week, slot.oldDay) : null;
  const oldDate = oldSlotDate ? longDayDateCapitalized(oldSlotDate) : null;

  const infoText = today
    ? "En cas de changement de dernière minute, consultez cet emploi du temps."
    : future
      ? "Les modifications éventuelles (salle, horaire, annulation) apparaîtront ici."
      : "La séance est passée.";

  return (
    <section className={`page ${styles.pageWrap}`}>
      <EnTetePilote
        title={slot.title}
        subtitle={`${slot.code.replace(/-/g, "")} · ${slot.kind}`}
        backHref="/emploi-du-temps"
        backParent="Emploi du temps"
      />

      <div className={styles.detailScroll}>
        <ul className={styles.kvList} aria-label="Informations de la séance">
          <li className={styles.kvRow}>
            <span className={styles.kvLabel}>Date</span>
            <span className={styles.kvValue}>
              {dateLabel}
              {change === "rescheduled" && oldDate && oldDate !== dateLabel ? (
                <s className={styles.valueOld}>{oldDate}</s>
              ) : null}
            </span>
          </li>
          <li className={styles.kvRow}>
            <span className={styles.kvLabel}>Horaire</span>
            <span className={styles.kvValue}>
              {timeRange(slot.start, slot.end)}
              {change === "rescheduled" && slot.oldStart && slot.oldEnd ? (
                <s className={styles.valueOld}>{timeRange(slot.oldStart, slot.oldEnd)}</s>
              ) : null}
            </span>
          </li>
          <li className={styles.kvRow}>
            <span className={styles.kvLabel}>Salle</span>
            <span className={styles.kvValue}>
              {change === "room" && slot.oldRoom ? (
                <span className={styles.roomLine}>
                  <s className={styles.valueOld}>{slot.oldRoom}</s>
                  <span aria-hidden="true" className={styles.roomArrow}>
                    →
                  </span>
                  <span className={styles.newRoom}>{slot.room}</span>
                </span>
              ) : (
                <span className={change === "cancelled" ? styles.valueMuted : undefined}>{slot.room}</span>
              )}
            </span>
          </li>
          <li className={styles.kvRow}>
            <span className={styles.kvLabel}>Groupe</span>
            <span className={styles.kvValue}>{student.group}</span>
          </li>
          <li className={styles.kvRow}>
            <span className={styles.kvLabel}>Enseignant</span>
            <span className={styles.kvValue}>{slot.teacher}</span>
          </li>
          <li className={styles.kvRow}>
            <span className={styles.kvLabel}>Statut</span>
            <span className={styles.kvValue}>
              {change === "cancelled" ? "Annulée" : change === "rescheduled" ? "Reportée" : change === "room" ? "Salle changée" : "Programmée"}
            </span>
          </li>
        </ul>

        {change === "cancelled" ? (
          <div className={styles.noticeCancel} role="status">
            <strong>Séance annulée</strong>
            {originLabel ? ` — ${originLabel}` : ""}.
            {slot.makeupInfo ? (
              <>
                {" "}
                <span className={styles.noticeMakeup}>{slot.makeupInfo}.</span>
              </>
            ) : null}
          </div>
        ) : change === "room" && slot.oldRoom ? (
          <div className={styles.noticeChanged} role="status">
            <strong>Salle changée</strong> : <s>{slot.oldRoom}</s>
            <span aria-hidden="true"> → </span>
            <strong>{slot.room}</strong>.
            {originLabel ? ` ${originLabel}.` : ""}
          </div>
        ) : change === "rescheduled" ? (
          <div className={styles.noticeChanged} role="status">
            <strong>Séance reportée</strong> : {dateLabel} · {timeRange(slot.start, slot.end)}
            {slot.oldStart && slot.oldEnd ? (
              <>
                {" "}
                (ancien créneau : {slot.oldDay !== null ? `${shortDayName(slot.oldDay)} ` : ""}
                {timeRange(slot.oldStart, slot.oldEnd)})
              </>
            ) : null}
            .{originLabel ? ` ${originLabel}.` : ""}
            {slot.makeupInfo ? ` ${slot.makeupInfo}.` : ""}
          </div>
        ) : change === "modified" ? (
          <div className={styles.noticeChanged} role="status">
            <strong>Séance modifiée</strong>.{originLabel ? ` ${originLabel}.` : ""}
          </div>
        ) : (
          <p className={styles.infoBand}>{infoText}</p>
        )}
      </div>

      <footer className={styles.footer}>
        <p><EspacePied espace="etudiant" /></p>
      </footer>
    </section>
  );
}
