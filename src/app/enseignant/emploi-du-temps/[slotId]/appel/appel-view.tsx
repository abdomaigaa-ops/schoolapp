"use client";

import { EspacePied } from "@/components/espace-pied";
import { EnTetePilote } from "@/components/en-tete-pilote";

import Link from "next/link";
import { useActionState, useMemo, useRef, useState } from "react";
import { TableScroller } from "@/components/table-scroller";
import { UiSelect } from "@/components/ui-select";
import { dateOfSlot, modaliteCourte, shortDayDate, timeRange } from "@/lib/teacher-schedule";
import { MESSAGE_CALENDRIER_NON_CONFIGURE } from "@/lib/calendrier";
import type { EdtSlotView } from "@/lib/teacher-schedule";
import type { EdtStudentRow } from "@/lib/teacher-schedule-server";
import { enregistrerAppelAction, type AppelActionState } from "../../actions";
import styles from "../../teacher-edt.module.css";

type Presence = "PRESENT" | "ABSENT";

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const normText = normalize(text);
  const normQuery = normalize(q);
  const index = normText.indexOf(normQuery);
  if (index < 0 || normText.length !== text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className={styles.highlight}>{text.slice(index, index + q.length)}</mark>
      {text.slice(index + q.length)}
    </>
  );
}

export function AppelView({
  slot,
  students,
  savedAttendance,
}: {
  slot: EdtSlotView;
  students: EdtStudentRow[];
  savedAttendance: Record<string, Presence>;
}) {
  const [statuses, setStatuses] = useState<Record<string, Presence>>(() => {
    const initial: Record<string, Presence> = {};
    for (const student of students) initial[student.id] = savedAttendance[student.id] ?? "PRESENT";
    return initial;
  });
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [state, formAction, pending] = useActionState<AppelActionState, FormData>(enregistrerAppelAction, {});

  const presentCount = students.filter((student) => (statuses[student.id] ?? "PRESENT") === "PRESENT").length;
  const absentCount = students.length - presentCount;
  const saved = state.ok || Object.keys(savedAttendance).length > 0;

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return students;
    return students.filter((student) =>
      [student.studentNumber, student.lastName, student.firstName].some((value) => normalize(value).includes(q)),
    );
  }, [students, query]);

  const date = dateOfSlot(slot.week, slot.day);
  const dateLabel = date ? shortDayDate(date) : MESSAGE_CALENDRIER_NON_CONFIGURE;
  const subtitle = `${slot.course.title} · ${modaliteCourte(slot.kind)} · ${dateLabel} · ${timeRange(slot.start, slot.end)}`;

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery("");
      return;
    }
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 30);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  const markAllPresent = () => {
    const next: Record<string, Presence> = {};
    for (const student of students) next[student.id] = "PRESENT";
    setStatuses(next);
  };

  const searchField = (inline: boolean) => (
    <div className={styles.searchWrap}>
      <svg
        className={styles.searchIcon}
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        ref={inline ? undefined : searchInputRef}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Nom ou matricule"
        aria-label="Rechercher un étudiant par matricule, nom ou prénom"
        autoComplete="off"
        className={styles.searchInput}
      />
      {inline && query ? (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            searchInputRef.current?.focus();
          }}
          aria-label="Effacer la recherche"
          className={styles.searchClear}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ) : null}
    </div>
  );

  return (
    <section className={`page ${styles.pageWrap}`}>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <input type="hidden" name="slotId" value={slot.id} />
        <input type="hidden" name="presences" value={JSON.stringify(statuses)} />

        <EnTetePilote
          title="Faire l'appel"
          subtitle={subtitle}
          backHref={`/enseignant/emploi-du-temps/${slot.id}`}
          backParent="Détail de la séance"
          right={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSearch}
                aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un étudiant"}
                aria-expanded={searchOpen}
                className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleActive : ""}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
              <div className={styles.searchDesktop}>{searchField(true)}</div>
            </div>
          }
        />
        {searchOpen ? (
          <div className={`${styles.searchMobile} px-4`}>
            {searchField(false)}
            <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={styles.searchClose}>
              ×
            </button>
          </div>
        ) : null}

        <div className={styles.appelStats} aria-live="polite">
          <span className={styles.statPresent}>{presentCount} présents</span>
          <span className={styles.statAbsent}>{absentCount} absents</span>
        </div>

        <div className={`${styles.appelTableWrap} ${styles.appelTable}`}>
          <TableScroller
            cols={["22%", "29%", "25%", "24%"]}
            className="flex-1 min-h-0 border-y"
            ariaLabel="Liste des étudiants pour l'appel"
            tableClassName="notes-table"
            head={
              <tr>
                <th scope="col">Matricule</th>
                <th scope="col">Nom</th>
                <th scope="col">Prénom</th>
                <th scope="col">Présence</th>
              </tr>
            }
          >
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className={styles.emptyRow}>
                  Aucun étudiant ne correspond à cette recherche.
                </td>
              </tr>
            ) : filtered.map((student) => {
              const value = statuses[student.id] ?? "PRESENT";
              const absent = value === "ABSENT";
              return (
                <tr key={student.id}>
                  <td className={styles.cellMatricule}>
                    <Highlight text={student.studentNumber} query={query} />
                  </td>
                  <td className={styles.cellNom}>
                    <Highlight text={student.lastName} query={query} />
                  </td>
                  <td className={styles.cellPrenom}>
                    <Highlight text={student.firstName} query={query} />
                  </td>
                  <td className={styles.cellPresence}>
                    <span className={styles.presenceWrap}>
                      <UiSelect
                        value={value}
                        onChange={(next) =>
                          setStatuses((previous) => ({
                            ...previous,
                            [student.id]: next === "ABSENT" ? "ABSENT" : "PRESENT",
                          }))
                        }
                        ariaLabel={`Présence de ${student.firstName} ${student.lastName}`}
                        className={absent ? styles.presenceSelectAbsent : ""}
                        options={[
                          { value: "PRESENT", label: "Présent" },
                          { value: "ABSENT", label: "Absent" },
                        ]}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
          </TableScroller>
        </div>

        {state.error ? (
          <div className={`${styles.appelResult} ${styles.appelResultError}`} role="alert">
            <span>{state.error}</span>
          </div>
        ) : state.ok && state.message ? (
          <div className={styles.appelResult} role="status">
            <span>{state.message}</span>
          </div>
        ) : null}

        <div className={styles.appelActions}>
          <button type="submit" disabled={saved || pending} className={`${styles.btn} ${styles.btnPrimary}`}>
            {pending ? "Enregistrement…" : "Enregistrer l'appel"}
          </button>
          <button type="button" onClick={markAllPresent} disabled={saved || pending} className={`${styles.btn} ${styles.btnOutline}`}>
            Tout marquer présent
          </button>
        </div>
      </form>

      <footer className={styles.footer}>
        <p><EspacePied espace="enseignant" /></p>
      </footer>
    </section>
  );
}
