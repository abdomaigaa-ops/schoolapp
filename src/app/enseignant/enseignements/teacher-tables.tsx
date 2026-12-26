"use client";

import { EspacePied } from "@/components/espace-pied";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TableScroller } from "@/components/table-scroller";
import { UiSelect } from "@/components/ui-select";
import styles from "./teacher-tables.module.css";

type Assignment = {
  id: string;
  modality: "CM" | "TD" | "TP" | "TPE" | string;
  groupCode: string;
  studentCount?: number;
  responsibility?: string;
  course: { code: string; title: string; semester?: string; year?: string };
  academicYear?: string;
  semester?: string;
};

const MODALITIES = ["ALL", "CM", "TD", "TP"] as const;

export function TeacherAssignmentsTable({ assignments }: { assignments: Assignment[] }) {
  const [modality, setModality] = useState<(typeof MODALITIES)[number]>("ALL");
  const filtered = useMemo(
    () => modality === "ALL" ? assignments : assignments.filter((item) => item.modality === modality),
    [assignments, modality],
  );

  return (
    <>
      <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">Mes enseignements</h1>
            <p className="muted text-[12px] leading-snug sm:text-[13px]">Vos enseignements actifs.</p>
          </div>
          <div className="ml-auto flex items-center">
            <UiSelect
              variant="pill"
              value={modality}
              onChange={(v) => setModality(v as (typeof MODALITIES)[number])}
              ariaLabel="Filtrer par modalité"
              options={[
                { value: "ALL", label: "Toutes les modalités" },
                { value: "CM", label: "Cours magistral" },
                { value: "TD", label: "Travaux dirigés" },
                { value: "TP", label: "Travaux pratiques" },
              ]}
            />
          </div>
        </div>
      </header>
      <TableScroller
        cols={["18%", "0px", "30%", "20%", "14%", "18%"]}
        className={`flex-1 min-h-0 ${styles.assignmentTable}`}
        ariaLabel="Liste de mes enseignements"
        tableClassName="notes-table"
        tableStyle={{ width: "100%", tableLayout: "fixed" }}
        head={
          <tr>
            <th scope="col">Modalité</th>
            <th scope="col" className={`${styles.codeColumn} ${styles.mobileHidden}`}>Code</th>
            <th scope="col">Matière</th>
            <th scope="col">Groupe</th>
            <th scope="col"><span className="lbl-s">Effectif</span><span className="lbl-l">Effectif</span></th>
            <th scope="col">Action</th>
          </tr>
        }
      >
        {filtered.length === 0 ? (
          <tr>
            <td colSpan={6} className={styles.emptyCell}>
              {assignments.length === 0
                ? "Aucune affectation active n’est disponible pour votre compte dans cet environnement."
                : "Aucune affectation pour cette modalité."}
            </td>
          </tr>
        ) : filtered.map((item) => (
          <tr key={item.id}>
            <td className="font-bold">{item.modality}</td>
            <td className={`num ${styles.codeColumn} ${styles.mobileHidden}`}>{item.course.code}</td>
            <td className="col-module">
              <span className="block font-semibold">{item.course.title}</span>
            </td>
            <td>{item.groupCode.replace(/^Groupe\s+/i, "")}</td>
            <td className="num">{item.studentCount}</td>
            <td>
              <Link
                href={`/enseignant/enseignements/${item.id}`}
                className={styles.openLink}
              >
                <span className={styles.openShort}>Voir</span><span className={styles.openLong}>Voir le groupe</span>
              </Link>
            </td>
          </tr>
        ))}
      </TableScroller>
      <footer className="page-foot flex flex-wrap items-center justify-center gap-2 border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]"><EspacePied espace="enseignant" /></p>
      </footer>
    </>
  );
}

type Student = {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  program: string;
  level: string;
};

/** Formation courte affichee : « L2 MPI » pour « FAST — Licence 2 MPI ». */
function formationCourte(student: { program: string; level: string }): string {
  const program = (student.program ?? "").trim();
  const level = (student.level ?? "").trim();
  const apresTiret = /[—–]/.test(program)
    ? program.split(/[—–]/).map((x) => x.trim()).filter(Boolean).pop() ?? ""
    : program;
  const parcours = apresTiret
    .split(/\s+/)
    .filter(Boolean)
    .filter((mot) => !/^(licence|master|doctorat)$/i.test(mot) && !/^\d+$/.test(mot))
    .join(" ");
  let niveau = "";
  const chiffre = level.match(/\d+/)?.[0] ?? "";
  if (/^master/i.test(level)) niveau = `M${chiffre}`;
  else if (/^licence/i.test(level)) niveau = `L${chiffre}`;
  else if (/^[LM]\d+$/i.test(level)) niveau = level.toUpperCase();
  else niveau = level;
  const court = [niveau, parcours].filter(Boolean).join(" ").trim();
  if (court) return court;
  return apresTiret || program;
}

export function TeacherGroupStudentsTable({ assignment, students }: { assignment?: Assignment; students: Student[] }) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const normalizedQuery = query.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const filtered = useMemo(() => {
    if (!normalizedQuery) return students;
    return students.filter((student) => [
      student.studentNumber, student.lastName, student.firstName,
    ].some((value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").includes(normalizedQuery)));
  }, [students, normalizedQuery]);

  function toggleSearch() {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery("");
    } else {
      setSearchOpen(true);
    }
  }

  return (
    <>
      {assignment ? (
        <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <Link href="/enseignant/enseignements" className="inline-flex items-center text-[12px] font-semibold leading-tight text-[var(--brand)] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand)]">← Mes enseignements</Link>
              <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">{assignment.course.title}</h1>
              <p className="muted text-[12px] leading-snug sm:text-[13px]">{assignment.course.code} · {assignment.groupCode} · {assignment.modality} · {assignment.academicYear ?? ""} / {assignment.semester ?? assignment.course?.semester ?? ""}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center md:flex">
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Nom ou matricule"
                  aria-label="Rechercher un étudiant par matricule, nom ou prénom"
                  className="lg-input !h-9 !w-[220px] !text-[16px]"
                />
              </div>
              <button
                type="button"
                onClick={toggleSearch}
                aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un étudiant"}
                aria-expanded={searchOpen}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:hidden ${searchOpen ? "bg-[var(--brand)] text-white" : "text-[var(--brand)] hover:bg-[var(--brand)]/10"}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            </div>
          </div>
          {searchOpen && (
            <div className="mt-2 flex items-center gap-2 md:hidden">
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nom ou matricule"
                aria-label="Rechercher un étudiant par matricule, nom ou prénom"
                className="lg-input !h-9 !text-[16px]"
                autoFocus
              />
              <button
                type="button"
                onClick={() => { setSearchOpen(false); setQuery(""); }}
                aria-label="Fermer la recherche"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10"
              >
                ×
              </button>
            </div>
          )}
        </header>
      ) : (
        <div className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
          <p className="muted text-[12px]">Groupe pédagogique affecté</p>
        </div>
      )}
      <TableScroller
        cols={["21%", "27%", "27%", "25%", "0px"]}
        className={`flex-1 min-h-0 border-y border-[var(--border)] ${styles.studentTable}`}
        ariaLabel="Étudiants du groupe affecté"
        tableClassName="notes-table"
        tableStyle={{ width: "100%", tableLayout: "fixed" }}
        head={
          <tr>
            <th scope="col">Matricule</th>
            <th scope="col" className="col-module">Nom</th>
            <th scope="col" className="col-module">Prénom</th>
            <th scope="col" className="col-module">Formation</th>
            <th scope="col" className={`${styles.levelColumn} ${styles.mobileHidden}`}><span className="lbl-s">Niv.</span><span className="lbl-l">Niveau</span></th>
          </tr>
        }
      >
        {filtered.length === 0 ? null : filtered.map((student) => (
          <tr key={student.id}>
            <td className={styles.matriculeCell}>{student.studentNumber}</td>
            <td className="col-module">{student.lastName}</td>
            <td className="col-module">{student.firstName}</td>
            <td>{formationCourte(student)}</td>
            <td className={`col-module ${styles.levelColumn} ${styles.mobileHidden}`}>{student.level}</td>
          </tr>
        ))}
      </TableScroller>
      {filtered.length === 0 && (
        <div className="px-4 py-6 text-center text-sm text-[#6b7b8c] sm:px-6">
          {students.length === 0 ? "Aucun étudiant inscrit dans ce groupe." : "Aucun étudiant trouvé."}
        </div>
      )}
      <footer className="page-foot flex flex-wrap items-center justify-center gap-2 border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]"><EspacePied espace="enseignant" /></p>
      </footer>
    </>
  );
}
