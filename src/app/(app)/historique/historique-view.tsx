"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { TableScroller } from "@/components/table-scroller";
import { formatNombre } from "@/lib/format";

type SemRow = {
  /** « S2 » */
  semester: string;
  /** « 2025/2026 » */
  year: string;
  average: number | null;
  status: "Validé" | "Non validé" | null;
  hasNotes: boolean;
  creditsEarned: number;
  creditsTotal: number;
};

export function HistoriqueView({
  pastYears,
  initialYear,
  program,
  semesters,
  formationLabel,
  formationValeur,
  separateurDecimal = ".",
}: {
  pastYears: string[];
  initialYear: string | null;
  program: string;
  formationLabel?: string;
  formationValeur?: string;
  semesters: SemRow[];
  /** « , » en LMD, « . » à l'école. */
  separateurDecimal?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [filter, setFilter] = useState<string>(initialYear ?? "ALL");
  const [toast, setToast] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const choices = useMemo(
    () => [{ id: "ALL", label: "Toutes" }, ...pastYears.map((y) => ({ id: y, label: y }))],
    [pastYears],
  );
  const activeLabel = choices.find((c) => c.id === filter)?.label ?? "Toutes";
  const rows = filter === "ALL" ? semesters : semesters.filter((s) => s.year === filter);
  const validatedCount = semesters.filter((s) => s.status === "Validé").length;

  return (
    <div className="page bg-white">
      {/* En-tête : titre + pastille de filtre à droite */}
      <div className="page-head px-4 pb-2 pt-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="page-title">Historique</h1>
          </div>
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Filtrer par année"
              className="hist-filter-btn inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-[0.75rem] font-semibold text-[#26313d]"
              style={{ minHeight: 32 }}
            >
              {activeLabel}
              <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d="M3 4.5l3 3 3-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            {menuOpen && (
              <div
                className="absolute right-0 mt-1 w-[180px] overflow-hidden rounded-lg border border-[var(--border)] bg-white shadow-lg"
                style={{ zIndex: "var(--z-popover)" }}
                role="listbox"
                aria-label="Filtrer par année"
              >
                <div className="max-h-[60vh] overflow-y-auto py-1">
                  {choices.map((c) => {
                    const active = c.id === filter;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setFilter(c.id);
                          setMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[0.8125rem] ${
                          active ? "bg-[#EEF3FA] font-bold text-[var(--brand)]" : "text-[#26313d]"
                        }`}
                      >
                        <span className="flex flex-col">
                          <span className="text-[0.875rem]">{c.label}</span>
                          {c.id !== "ALL" ? (
                            <span className="text-[0.75rem] text-[#5F7083]">{formationValeur ?? program}</span>
                          ) : null}
                        </span>
                        {active && (
                          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="M3 8.5l3.5 3.5L13 5"
                              fill="none"
                              stroke="#1B4F8F"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
        <p className="muted mt-0.5 whitespace-nowrap text-[0.8125rem]">
          {program}
        </p>
      </div>

      {/* Un seul tableau des semestres antérieurs : l'intérieur seul défile. */}
      <section className="hist-sec bleed mt-1 flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <TableScroller
          cols={["36%", "0px", "20%", "0px", "20%", "24%"]}
          tableClassName="notes-table"
          ariaLabel="Semestres antérieurs"
          className="border-y border-[var(--border)] hist-cols"
          style={{ flex: "1 1 auto" }}
          minHeight={112}
          head={
            <tr>
              <th scope="col" className="text-left">
                Semestre
              </th>
              <th scope="col" className="hist-colfil">
                <span className="hist-colfil-txt">{formationLabel ?? "Filière"}</span>
              </th>
              <th scope="col">Moyenne</th>
              <th scope="col" className="hist-colcred">
                <span className="hist-colcred-txt">Crédits</span>
              </th>
              <th scope="col">Statut</th>
              <th scope="col">Action</th>
            </tr>
          }
        >
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="py-4 text-center text-[#5f7083]">
                Aucun semestre.
              </td>
            </tr>
          )}
          {rows.map((s) => {
            const key = `${s.year}-${s.semester}`;
            const href = `/notes?y=${encodeURIComponent(s.year)}&s=${encodeURIComponent(s.semester)}`;
            return (
              <tr key={key}>
                <td
                  className="col-module text-left font-semibold text-[#16202b]"
                  style={{ whiteSpace: "nowrap", fontSize: "clamp(11px, 3.2vw, 12.5px)" }}
                >
                  {s.semester}&nbsp;•&nbsp;{s.year}
                </td>
                <td
                  className="hist-colfil"
                  style={{ textAlign: "left", verticalAlign: "middle" }}
                >
                  <span className="block">{formationValeur ?? program}</span>
                </td>
                <td className="num">{s.average === null ? "—" : formatNombre(s.average, 2, separateurDecimal)}</td>
                <td className="hist-colcred" style={{ verticalAlign: "middle" }}>
                  <span className="block tabular-nums">
                    {s.creditsTotal > 0 ? `${s.creditsEarned} / ${s.creditsTotal}` : "—"}
                  </span>
                </td>
                <td>
                  {s.status ? (
                    <span
                      style={{
                        color: s.status === "Validé" ? "#166534" : "#B91C1C",
                        fontWeight: 700,
                        fontSize: 12,
                        lineHeight: 1.15,
                        whiteSpace: "normal",
                        display: "inline-block",
                      }}
                    >
                      {s.status}
                    </span>
                  ) : (
                    <span className="text-[#5f7083]">—</span>
                  )}
                </td>
                <td>
                  {s.hasNotes ? (
                    <Link
                      href={href}
                      aria-label={`Notes du semestre ${s.semester}, ${s.year}`}
                      className="inline-flex items-center justify-center rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-white px-2 py-1 text-[0.78125rem] font-semibold text-[#1B4F8F]"
                      style={{ minHeight: 32, minWidth: 44 }}
                    >
                      Notes
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setToast("Aucune note disponible pour ce semestre.")}
                      className="inline-flex items-center justify-center rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-white px-2 py-1 text-[0.78125rem] font-semibold text-[#1B4F8F]"
                      style={{ minHeight: 32, minWidth: 44 }}
                    >
                      Notes
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </TableScroller>
      </section>

      {/* Bas de page : accès aux documents */}
      <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-3 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="text-[0.75rem] text-[#26313d]">
          Total : <strong className="text-[0.8125rem] text-[#16202b]">{semesters.length} semestres</strong> • {validatedCount} validés
        </p>
        <Link
          href="/documents"
          className="mt-1 inline-flex items-center text-[0.8125rem] font-semibold text-[#1B4F8F]"
          style={{ minHeight: 32 }}
        >
          Documents ›
        </Link>
      </footer>

      {toast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 rounded-lg bg-[#16202b] px-4 py-2 text-[0.8125rem] text-white shadow-lg"
          style={{ zIndex: "var(--z-toast)", bottom: "calc(var(--bottom-clear) + 56px)" }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
