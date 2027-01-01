import { EspacePied } from "@/components/espace-pied";
import { EnTetePilote } from "@/components/en-tete-pilote";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";
import { MESSAGE_CALENDRIER_NON_CONFIGURE } from "@/lib/calendrier";
import { getTeacherSlotDetail } from "@/lib/teacher-schedule-server";
import {
  audienceLabel,
  changeOriginLabel,
  dateOfSlot,
  isSlotFuture,
  isSlotToday,
  longDayDateCapitalized,
  roleLabel,
  sessionStatus,
  shortDayName,
  slotChange,
  slotDetailContext,
  timeRange,
} from "@/lib/teacher-schedule";
import { TeacherAppShell } from "../../teacher-app-shell";
import { validerCoursAction } from "../actions";
import styles from "../teacher-edt.module.css";

export const metadata = { title: "Espace enseignant · Séance" };

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slotId: string }>;
  searchParams: Promise<{ demande?: string | string[] }>;
};

export default async function TeacherSessionDetailPage({ params, searchParams }: PageProps) {
  const teacher = await requireTeacher();
  const { slotId } = await params;
  const query = await searchParams;
  const demandeParam = Array.isArray(query.demande) ? query.demande[0] : query.demande;

  const detail = await getTeacherSlotDetail(teacher.id, slotId);
  if (!detail) notFound();
  const { slot } = detail;

  const date = dateOfSlot(slot.week, slot.day);
  const dateLabel = date ? longDayDateCapitalized(date) : MESSAGE_CALENDRIER_NON_CONFIGURE;
  const today = date ? isSlotToday(slot.week, slot.day) : false;
  const future = date ? isSlotFuture(slot.week, slot.day) : false;
  const status = date ? sessionStatus(slot) : MESSAGE_CALENDRIER_NON_CONFIGURE;
  const canReport = future && !slot.cancelled;
  const change = slotChange(slot);
  const originLabel = changeOriginLabel(slot.changeOrigin);
  const oldSlotDate = slot.oldDay !== null ? dateOfSlot(slot.week, slot.oldDay) : null;
  const oldDate = oldSlotDate ? longDayDateCapitalized(oldSlotDate) : null;

  const infoText = today
    ? "Le jour même, le signalement d'un changement ou d'une absence n'est plus possible (délai de 24 h)."
    : future
      ? "L'appel et la validation du cours seront disponibles le jour de la séance."
      : slot.conducted
        ? "Le cours a été validé comme effectué."
        : "La séance est passée.";

  return (
    <TeacherAppShell teacher={teacher}>
      <section className={`page ${styles.pageWrap}`}>
        <EnTetePilote
          title={slot.course.title}
          subtitle={`${slot.course.code.replace(/-/g, "")} · ${roleLabel(slot.kind)} · ${slotDetailContext(slot)}`}
          backHref="/enseignant/emploi-du-temps"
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
              <span className={styles.kvLabel}>Public</span>
              <span className={styles.kvValue}>{audienceLabel(slot)}</span>
            </li>
            <li className={styles.kvRow}>
              <span className={styles.kvLabel}>Statut</span>
              <span className={styles.kvValue}>
                {change === "cancelled" ? "Annulée" : change === "rescheduled" ? "Reportée" : status}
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

          {demandeParam ? (
            <p className={styles.noticeOk} role="status">
              Demande de changement envoyée à l&apos;administration (réf.&nbsp;{demandeParam}). Elle valide la demande et
              informe les étudiants.
            </p>
          ) : null}
        </div>

        <div className={styles.actionBar}>
          {slot.cancelled ? (
            <Link
              href={`/enseignant/support-de-cours/${slot.courseId}`}
              className={`${styles.btn} ${styles.btnOutline}`}
            >
              Ajouter un support de cours
            </Link>
          ) : (
            <>
              {today && !slot.conducted ? (
                <>
                  <Link href={`/enseignant/emploi-du-temps/${slot.id}/appel`} className={`${styles.btn} ${styles.btnPrimary}`}>
                    Faire l&apos;appel
                  </Link>
                  <form action={validerCoursAction}>
                    <input type="hidden" name="slotId" value={slot.id} />
                    <button type="submit" className={`${styles.btn} ${styles.btnOutline}`}>
                      Valider que le cours a été effectué
                    </button>
                  </form>
                  <Link
                    href={`/enseignant/support-de-cours/${slot.courseId}`}
                    className={`${styles.btn} ${styles.btnOutline}`}
                  >
                    Ajouter un support de cours
                  </Link>
                </>
              ) : null}

              {today && slot.conducted ? (
                <>
                  <Link href={`/enseignant/emploi-du-temps/${slot.id}/appel`} className={`${styles.btn} ${styles.btnPrimary}`}>
                    Faire l&apos;appel
                  </Link>
                  <button type="button" disabled className={`${styles.btn} ${styles.btnOutline}`}>
                    Cours validé
                  </button>
                  <Link
                    href={`/enseignant/support-de-cours/${slot.courseId}`}
                    className={`${styles.btn} ${styles.btnOutline}`}
                  >
                    Ajouter un support de cours
                  </Link>
                </>
              ) : null}

              {canReport ? (
                <>
                  <Link
                    href={`/enseignant/emploi-du-temps/${slot.id}/signalement`}
                    className={`${styles.btn} ${styles.btnPrimary}`}
                  >
                    Signaler un changement ou une absence
                  </Link>
                  <Link
                    href={`/enseignant/support-de-cours/${slot.courseId}`}
                    className={`${styles.btn} ${styles.btnOutline}`}
                  >
                    Ajouter un support de cours
                  </Link>
                </>
              ) : null}

              {!today && !canReport ? (
                <Link
                  href={`/enseignant/support-de-cours/${slot.courseId}`}
                  className={`${styles.btn} ${styles.btnOutline}`}
                >
                  Ajouter un support de cours
                </Link>
              ) : null}
            </>
          )}
        </div>

        <footer className={styles.footer}>
          <p><EspacePied espace="enseignant" /></p>
        </footer>
      </section>
    </TeacherAppShell>
  );
}
