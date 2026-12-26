"use client";

import { EspacePied } from "@/components/espace-pied";

import Link from "next/link";
import { useActionState, useMemo, useRef, useState } from "react";
import { TableScroller } from "@/components/table-scroller";
import { UiSelect } from "@/components/ui-select";
import { enregistrerAppelDoctorantAction, type AppelActionState } from "../../actions";
import styles from "../../../../enseignant/emploi-du-temps/teacher-edt.module.css";

type Presence = "PRESENT" | "ABSENT";
type Seance = { ue: string; ueTitre: string; jour: string; debut: string; fin: string; groupe: string | null };
type Student = { id: string; studentNumber: string; lastName: string; firstName: string };

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
}

export function AppelView({
  seanceId,
  seance,
  students,
  savedAttendance,
}: {
  seanceId: string;
  seance: Seance;
  students: Student[];
  savedAttendance: Record<string, Presence>;
}) {
  const [statuses, setStatuses] = useState<Record<string, Presence>>(() => {
    const initial: Record<string, Presence> = {};
    for (const s of students) initial[s.id] = savedAttendance[s.id] ?? "PRESENT";
    return initial;
  });
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [state, formAction, pending] = useActionState<AppelActionState, FormData>(enregistrerAppelDoctorantAction, {});

  const presentCount = students.filter((s) => (statuses[s.id] ?? "PRESENT") === "PRESENT").length;
  const absentCount = students.length - presentCount;
  const saved = state.ok || Object.keys(savedAttendance).length > 0;

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return students;
    return students.filter((s) =>
      [s.studentNumber, s.lastName, s.firstName].some((v) => normalize(v).includes(q)),
    );
  }, [students, query]);

  const toggleSearch = () => {
    if (searchOpen) { setSearchOpen(false); setQuery(""); return; }
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 30);
  };
  const closeSearch = () => { setSearchOpen(false); setQuery(""); };
  const markAllPresent = () => {
    const next: Record<string, Presence> = {};
    for (const s of students) next[s.id] = "PRESENT";
    setStatuses(next);
  };

  const subtitle = `${seance.ueTitre} · ${seance.jour} · ${seance.debut} – ${seance.fin}`;

  return (
    <section className={`page ${styles.pageWrap}`}>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <input type="hidden" name="slotId" value={seanceId} />
        <input type="hidden" name="presences" value={JSON.stringify(statuses)} />

        <header className={styles.appelHead}>
          <div className={styles.appelHeadRow}>
            <div className={styles.appelHeadText}>
              <Link href={`/doctorant/emploi-du-temps/${seanceId}`} className={styles.backLink}>
                ← Détail de la séance
              </Link>
              <h1 className={styles.detailTitle}>Faire l&apos;appel</h1>
              <p className={styles.detailSub}>{subtitle}</p>
            </div>
            <button type="button" onClick={toggleSearch} aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un étudiant"} aria-expanded={searchOpen} className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleActive : ""}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
            <div className={styles.searchDesktop}>
              <div className={styles.searchWrap}>
                <svg className={styles.searchIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                <input ref={undefined} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom ou matricule" aria-label="Rechercher un étudiant" autoComplete="off" className={styles.searchInput} />
              </div>
            </div>
          </div>
          {searchOpen ? (
            <div className={styles.searchMobile}>
              <div className={styles.searchWrap}>
                <input ref={searchInputRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom ou matricule" aria-label="Rechercher un étudiant" autoComplete="off" className={styles.searchInput} />
              </div>
              <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={styles.searchClose}>×</button>
            </div>
          ) : null}
        </header>

        <div className={styles.appelStats} aria-live="polite">
          <span className={styles.statPresent}>{presentCount} présents</span>
          <span className={styles.statAbsent}>{absentCount} absents</span>
        </div>

        <div className={`${styles.appelTableWrap} ${styles.appelTable}`}>
          <TableScroller cols={["22%", "29%", "25%", "24%"]} className="flex-1 min-h-0 border-y" ariaLabel="Liste des étudiants pour l'appel" tableClassName="notes-table" head={
            <tr>
              <th scope="col">Matricule</th>
              <th scope="col">Nom</th>
              <th scope="col">Prénom</th>
              <th scope="col">Présence</th>
            </tr>
          }>
            {filtered.length === 0 ? (
              <tr><td colSpan={4} className={styles.emptyRow}>Aucun étudiant ne correspond à cette recherche.</td></tr>
            ) : filtered.map((s) => {
              const value = statuses[s.id] ?? "PRESENT";
              const absent = value === "ABSENT";
              return (
                <tr key={s.id}>
                  <td className={styles.cellMatricule}>{s.studentNumber}</td>
                  <td className={styles.cellNom}>{s.lastName}</td>
                  <td className={styles.cellPrenom}>{s.firstName}</td>
                  <td className={styles.cellPresence}>
                    <span className={styles.presenceWrap}>
                      <UiSelect value={value} onChange={(next) => setStatuses((p) => ({ ...p, [s.id]: next === "ABSENT" ? "ABSENT" : "PRESENT" }))} ariaLabel={`Présence de ${s.firstName} ${s.lastName}`} className={absent ? styles.presenceSelectAbsent : ""} options={[{ value: "PRESENT", label: "Présent" }, { value: "ABSENT", label: "Absent" }]} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </TableScroller>
        </div>

        {state.error ? <div className={`${styles.appelResult} ${styles.appelResultError}`} role="alert"><span>{state.error}</span></div> : null}
        {state.ok && state.message ? <div className={styles.appelResult} role="status"><span>{state.message}</span></div> : null}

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
        <p><EspacePied espace="doctorant" /></p>
      </footer>
    </section>
  );
}