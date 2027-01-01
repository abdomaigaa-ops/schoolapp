"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { type GradeView, type CourseStats, type StatsMetric } from "@/lib/adapter";
import { courseStatsAction } from "@/app/actions";
import { TableScroller } from "@/components/table-scroller";

const METRIC_LABEL: Record<StatsMetric, string> = {
  final: "Note finale",
  cc: "Contrôle continu",
  tp: "TP",
  value: "Ordinaire",
  retake: "Rattrapage",
};

// Mobile : Code + Matière dans une seule colonne (col-matiere masquée).
// Tablette et ordinateur : colonnes séparées (largeurs dans globals.css).
const COLS = ["27%", "0px", "9.5%", "9.5%", "9.5%", "9.5%", "9.5%", "11%", "14.5%"];

// Deux décimales sans arrondi à une décimale : 18,75 reste 18,75.
function note(value: number | null): string {
  if (value === null) return "—";
  const s = value.toFixed(2);
  const intPart = s.split(".")[0];
  if (intPart.length === 1) return "\u2007" + s;
  return s;
}

function fmt(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

type Anchor = { code: string; metric: StatsMetric };

export function NotesView({
  grades,
  year,
  semester,
  juryActif,
}: {
  grades: GradeView[];
  year: string;
  semester: string;
  /** Le jury a activé les décisions (validé / non validé) pour ce semestre. */
  juryActif: boolean;
}) {
  const [open, setOpen] = useState<Anchor | null>(null);
  const [statsByCourse, setStatsByCourse] = useState<Record<string, CourseStats>>({});
  const [loading, setLoading] = useState(false);
  const [statsErreur, setStatsErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Statistiques chargées seulement au tap, puis mises en cache.
  useEffect(() => {
    if (!open) return;
    const code = open.code;
    if (statsByCourse[code]) return;
    let cancelled = false;
    setLoading(true);
    setStatsErreur(null);
    void courseStatsAction(year, semester, code)
      .then((res) => {
        if (cancelled) return;
        if (!res.success || !res.stats) {
          setStatsErreur("Impossible de charger les statistiques. Réessayez.");
          return;
        }
        setStatsByCourse((prev) => ({ ...prev, [code]: res.stats as CourseStats }));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, year, semester, statsByCourse]);

  const openCourse = open ? statsByCourse[open.code] ?? null : null;
  const openMetric = open ? open.metric : null;
  const openStats = openCourse && openMetric ? openCourse.metrics[openMetric] : null;

  const cellClass = "cursor-pointer hover:bg-[#eef2f7]";

  const openPopover = (code: string, metric: StatsMetric) => {
    setOpen({ code, metric });
  };

  // Pop-up fixe : centré horizontalement, remonté depuis le bas.
  let popoverStyle: CSSProperties = {};
  if (open && typeof window !== "undefined") {
    const width = 260;
    const left = Math.max(8, (window.innerWidth - width) / 2);
    const top = Math.max(8, Math.min(window.innerHeight * 0.35, window.innerHeight - 360));
    popoverStyle = { position: "fixed", top, left, width };
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TableScroller
        cols={COLS}
        tableClassName="notes-table"
        ariaLabel="Notes par matière"
        className="border-y border-[var(--border)] notes-cols"
        head={
          <tr>
            <th className="col-module col-code" scope="col">
              <span className="block">Code</span>
              <span className="block col-code-mat">Matière</span>
            </th>
            <th className="col-module col-matiere" scope="col">
              <span className="col-matiere-txt">Matière</span>
            </th>
            <th className="num col-cc" scope="col">
              <span className="lbl-s">CC</span>
              <span className="lbl-l">Contrôle continu</span>
            </th>
            <th className="num col-tp" scope="col">
              TP
            </th>
            <th className="num col-exam" scope="col">
              <span className="lbl-s">Ord.</span>
              <span className="lbl-l">Ordinaire</span>
            </th>
            <th className="num col-retake" scope="col">
              <span className="lbl-s">Rat.</span>
              <span className="lbl-l">Rattrapage</span>
            </th>
            <th className="num col-jury" scope="col">
              Jury
            </th>
            <th className="col-final" scope="col">
              <span className="lbl-s">Finale</span>
              <span className="lbl-l">Note finale</span>
            </th>
            <th className="col-status" scope="col" aria-label="Décision" title="Décision">
              <span className="lbl-s">Déc.</span>
              <span className="lbl-l">Décision</span>
            </th>
          </tr>
        }
      >
        {grades.map((g) => {
          const published = g.published;
          const title = g.courseTitle.replace(/Thermodynamique/g, "Thermo\u00ADdynamique");
          return (
            <tr key={g.id}>
              <td className="col-module col-code">
                <span className="block text-[0.6875rem] font-bold leading-tight text-[#16202b]">
                  {g.courseCode}
                </span>
                <span className="course-title course-title-m mt-1 block leading-snug text-[#26313d]">
                  {title}
                </span>
              </td>
              <td className="col-module col-matiere">
                <span className="course-title block leading-snug text-[#26313d]">{title}</span>
              </td>
              <td
                className={`num ${!published || g.cc !== null ? cellClass : ""}`}
                onClick={() => {
                  if (!published || g.cc !== null) openPopover(g.courseCode, "cc");
                }}
              >
                {note(g.cc)}
              </td>
              <td
                className={`num ${!published || g.tp !== null ? cellClass : ""}`}
                onClick={() => {
                  if (!published || g.tp !== null) openPopover(g.courseCode, "tp");
                }}
              >
                {note(g.tp)}
              </td>
              <td
                className={`num ${!published || g.value !== null ? cellClass : ""}`}
                onClick={() => {
                  if (!published || g.value !== null) openPopover(g.courseCode, "value");
                }}
              >
                {note(g.value)}
              </td>
              <td
                className={`num ${!published || g.retake !== null ? cellClass : ""}`}
                onClick={() => {
                  if (!published || g.retake !== null) openPopover(g.courseCode, "retake");
                }}
              >
                {note(g.retake)}
              </td>
              <td className="num col-jury">{note(g.jury)}</td>
              <td
                className={`col-final font-bold text-[#16202b] ${!published || g.final !== null ? cellClass : ""}`}
                onClick={() => {
                  if (!published || g.final !== null) openPopover(g.courseCode, "final");
                }}
              >
                {note(g.final)}
              </td>
              <td className="col-status">
                {(() => {
                  let sigle = "…";
                  let color = "#5F7083";
                  let ariaLabel = "En attente";
                  const celluleVide =
                    g.cc === null &&
                    g.tp === null &&
                    g.value === null &&
                    g.retake === null &&
                    g.jury === null &&
                    g.final === null;
                  if (!juryActif) {
                    // Décision non activée par le jury : trois points, jamais de verdict.
                    sigle = "…";
                    color = "#5F7083";
                    ariaLabel = celluleVide ? "Note non saisie" : "Décision du jury en attente";
                  } else if (g.status === "ATTENTE") {
                    // Décision non prise : trois points (les cellules de notes gardent le tiret).
                    sigle = "…";
                    color = "#5F7083";
                    ariaLabel = celluleVide ? "Note non publiée" : "Décision en attente";
                  } else if (g.status === "VALIDE") {
                    if (g.validationCode === "VC") {
                      sigle = "VC";
                      color = "#166534";
                      ariaLabel = "Validé par compensation";
                    } else if (g.validationCode === "VR") {
                      sigle = "VRAT";
                      color = "#0E7490";
                      ariaLabel = "Validé en session de rattrapage";
                    } else {
                      sigle = "VO";
                      color = "#166534";
                      ariaLabel = "Validé en session ordinaire";
                    }
                  } else if (g.status === "RATTRAPAGE") {
                    sigle = "↻";
                    color = "#8a5600";
                    ariaLabel = "Rattrapage";
                  } else if (g.status === "NON_VALIDE") {
                    sigle = "NV";
                    color = "#B91C1C";
                    ariaLabel = "Non validé";
                  }
                  return (
                    <span
                      role="img"
                      aria-label={ariaLabel}
                      title={ariaLabel}
                      style={{
                        fontWeight: 700,
                        fontSize: "0.75rem",
                        letterSpacing: "0.02em",
                        color,
                      }}
                    >
                      {sigle}
                    </span>
                  );
                })()}
              </td>
            </tr>
          );
        })}
      </TableScroller>

      {open && openMetric ? (
        <>
          <div
            className="fixed inset-0 bg-black/10" style={{ zIndex: "var(--z-popover-backdrop)" }}
            onClick={() => setOpen(null)}
            aria-hidden="true"
          />
          <div
            className="rounded-xl border border-[#D6DDE6] bg-white p-3 shadow-lg"
            style={{ ...popoverStyle, position: "fixed", zIndex: "var(--z-popover)" }}
            role="dialog"
            aria-label="Statistiques de la promotion"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-semibold uppercase text-[#6b7b8c]">
                  {open.code}
                </p>
                <h2 className="text-[0.875rem] font-bold text-[#16202b]">
                  {grades.find((g) => g.courseCode === open.code)?.courseTitle ?? ""}
                </h2>
                <p className="mt-0.5 text-[0.6875rem] text-[#5f7083]">
                  Statistiques — {METRIC_LABEL[openMetric]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Fermer"
                className="shrink-0 text-[1.125rem] leading-none text-[#5f7083]"
              >
                ×
              </button>
            </div>

            {loading && !openStats ? (
              <p className="py-4 text-center text-[0.75rem] text-[#5f7083]">Chargement…</p>
            ) : openStats ? (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[0.75rem]">
                <dt className="text-[#5f7083]">Moyenne de la promotion</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.average)}
                </dd>
                <dt className="text-[#5f7083]">Plus forte note</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.max)}
                </dd>
                <dt className="text-[#5f7083]">Plus faible note</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.min)}
                </dd>
                <dt className="text-[#5f7083]">Médiane</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.median)}
                </dd>
                <dt className="text-[#5f7083]">1er quartile (Q1)</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.q1)}
                </dd>
                <dt className="text-[#5f7083]">3e quartile (Q3)</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.q3)}
                </dd>
                <dt className="text-[#5f7083]">Votre note</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.studentValue)}
                </dd>
                <dt className="text-[#5f7083]">Classement</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0
                    ? "… / …"
                    : openStats.rank !== null
                    ? `${openStats.rank} / ${openStats.count}`
                    : "…"}
                </dd>
                <dt className="text-[#5f7083]">Étudiants notés</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : openStats.count}
                </dd>
              </dl>
            ) : statsErreur ? (
              <p role="alert" className="py-4 text-center text-[0.75rem] text-[#92400E]">
                {statsErreur}
              </p>
            ) : (
              <p className="py-4 text-center text-[0.75rem] text-[#5f7083]">
                Statistiques indisponibles.
              </p>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
