"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SlotView } from "@/lib/adapter";
import { TableScroller } from "@/components/table-scroller";

const DAYS_SHORT = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

function minutesOf(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function durationMinutes(start: string, end: string): number {
  return Math.max(0, minutesOf(end) - minutesOf(start));
}

function formatHours(mins: number): string {
  const h = mins / 60;
  if (Number.isInteger(h)) return `${h}h`;
  return `${h.toFixed(1)}h`;
}

// Semestre ancré pour que la semaine 12 = 14–19 déc. 2026.
const SEMESTER_START = new Date("2026-09-28T00:00:00");
const WEEKS_COUNT = 17;
const CURRENT_WEEK = 12;

function weekRange(week: number): string {
  const start = new Date(SEMESTER_START);
  start.setDate(start.getDate() + (week - 1) * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 5); // lundi -> samedi
  const monthShort = (d: Date) => d.toLocaleDateString("fr-FR", { month: "short" });
  const nbsp = "\u00A0";
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}${nbsp}–${nbsp}${end.getDate()} ${monthShort(start)}`;
  }
  return `${start.getDate()} ${monthShort(start)}${nbsp}–${nbsp}${end.getDate()} ${monthShort(end)}`;
}

const WEEKS = Array.from({ length: WEEKS_COUNT }, (_, i) => {
  const w = i + 1;
  return { value: w, label: `Semaine ${w}`, range: weekRange(w), current: w === CURRENT_WEEK };
});

type Toast = { message: string; id: number };

export function EmploiDuTempsView({
  program,
  year,
  semester,
  slots,
  typesSeance,
}: {
  program: string;
  typesSeance?: Record<string, string>;
  year: string;
  semester: string;
  slots: SlotView[];
}) {
  const [selectedWeek, setSelectedWeek] = useState<number>(CURRENT_WEEK);
  const [toast, setToast] = useState<Toast | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-fermeture du toast après 6 s.
  useEffect(() => {
    if (!toast) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 6000);
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [toast]);

  const weekSlots = useMemo(() => {
    return slots
      .filter((s) => s.week === selectedWeek)
      .slice()
      .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  }, [slots, selectedWeek]);

  const cancelledCount = weekSlots.filter((s) => s.cancelled).length;
  const modifiedCount = weekSlots.filter((s) => s.modified).length;

  // Simulation d'une alerte en direct (démo).
  useEffect(() => {
    if (cancelledCount === 0 && modifiedCount === 0) return;
    liveToastTimer.current = setTimeout(() => {
      setToast({
        message: "Mécanique des milieux continus (Lun. 08:30) a été annulée.",
        id: Date.now(),
      });
    }, 2000);
    return () => {
      if (liveToastTimer.current) clearTimeout(liveToastTimer.current);
    };
  }, [cancelledCount, modifiedCount, selectedWeek]);

  const activeSlots = weekSlots.filter((s) => !s.cancelled);
  const totalSessions = activeSlots.length;
  const totalMinutes = activeSlots.reduce(
    (acc, s) => acc + durationMinutes(s.start, s.end),
    0
  );

  const onChangeWeek = (value: number) => {
    if (liveToastTimer.current) {
      clearTimeout(liveToastTimer.current);
      liveToastTimer.current = null;
    }
    setToast(null);
    setMenuOpen(false);
    setSelectedWeek(value);
  };

  const onCloseToast = () => setToast(null);

  const hasChanges = cancelledCount + modifiedCount > 0;

  // Fermer le menu avec Échap.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Positionner la liste pour que l'option sélectionnée soit visible.
  useEffect(() => {
    if (!menuOpen) return;
    const list = listRef.current;
    if (!list) return;
    const idx = WEEKS.findIndex((w) => w.value === selectedWeek);
    const option = list.children[idx] as HTMLElement | undefined;
    if (option) {
      const top = option.offsetTop - (list.clientHeight - option.clientHeight) / 2;
      list.scrollTop = Math.max(0, top);
    }
    setFocusedIndex(idx >= 0 ? idx : 0);
  }, [menuOpen, selectedWeek]);

  // Dégradés haut/bas du menu selon le défilement.
  useEffect(() => {
    if (!menuOpen) return;
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      setShowTopFade(list.scrollTop > 2);
      setShowBottomFade(list.scrollTop + list.clientHeight < list.scrollHeight - 2);
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [menuOpen]);

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((i) => Math.min(WEEKS.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      onChangeWeek(WEEKS[focusedIndex].value);
    } else if (e.key === "Escape") {
      setMenuOpen(false);
    }
  };

  const selectedWeekObj = WEEKS.find((w) => w.value === selectedWeek);

  // Horaire d'une séance : affiché dans la cellule Jour sur mobile et dans
  // la colonne Heure à partir de 768 px (mêmes classes, même rendu).
  const renderTime = (s: SlotView) => {
    const cancelled = s.cancelled;
    const modified = s.modified;
    const oldDayLabel = s.oldDay !== null ? (DAYS_SHORT[s.oldDay - 1] ?? "") : null;
    return (
      <>
        {modified && s.oldStart && s.oldEnd && s.oldDay !== null ? (
          <>
            <span className="block font-bold text-[#92400E] tabular-nums">
              {s.start} - {s.end}
            </span>
            <span className="edt-time-old block text-[0.625rem] line-through text-[#6B7280] tabular-nums">
              {oldDayLabel} {s.oldStart} - {s.oldEnd}
            </span>
          </>
        ) : modified && s.oldStart && s.oldEnd ? (
          <>
            <span className="block font-bold text-[#92400E] tabular-nums">
              {s.start} - {s.end}
            </span>
            <span className="edt-time-old block text-[0.625rem] line-through text-[#6B7280] tabular-nums">
              {s.oldStart} - {s.oldEnd}
            </span>
          </>
        ) : (
          <span
            className={`edt-time-text block tabular-nums ${cancelled ? "line-through text-[#6B7280]" : "text-[#4B5563]"}`}
          >
            {s.start} - {s.end}
          </span>
        )}
      </>
    );
  };

  return (
    <div className="page bg-white">
      {/* En-tête */}
      <div className="page-head notes-toolbar px-4 pb-2 pt-3">
        <div className="edt-head">
          <div className="edt-head-row">
            <h1 className="page-title whitespace-nowrap">Emploi du temps</h1>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                aria-label="Choisir la semaine"
                className="flex min-h-[44px] items-center justify-center"
              >
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-[0.75rem] font-semibold text-[#26313d]">
                  Semaine {selectedWeek}
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#26313d"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{
                      transition: "transform 120ms ease",
                      transform: menuOpen ? "rotate(180deg)" : "rotate(0deg)",
                      flexShrink: 0,
                    }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </span>
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0" style={{ zIndex: "var(--z-popover-backdrop)" }}
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    className="edt-week-menu absolute overflow-hidden rounded-[12px] border border-[#D6DDE6] bg-white shadow-[0_10px_24px_rgba(27,79,143,0.18)]"
                    style={{
                      zIndex: "var(--z-popover)",
                      top: "calc(100% + 6px)",
                      right: 0,
                      minWidth: "180px",
                      maxWidth: "220px",
                      width: "max-content",
                    }}
                  >
                    <ul
                      ref={listRef}
                      role="listbox"
                      aria-label="Choisir la semaine"
                      tabIndex={0}
                      onKeyDown={onMenuKeyDown}
                      className="edt-week-menu-list w-full overflow-y-auto"
                      style={{
                        maxHeight: "min(288px, 50svh)",
                        scrollbarWidth: "none",
                      }}
                    >
                      {WEEKS.map((w, idx) => {
                        const selected = w.value === selectedWeek;
                        const focused = idx === focusedIndex;
                        return (
                          <li
                            key={w.value}
                            role="option"
                            aria-selected={selected}
                            onClick={() => onChangeWeek(w.value)}
                            onMouseEnter={() => setFocusedIndex(idx)}
                            className="edt-week-option grid cursor-pointer grid-cols-[20px_1fr] items-center border-b border-[#EDF1F6] last:border-b-0"
                            style={{
                              height: "52px",
                              padding: "0 14px",
                              backgroundColor: selected
                                ? "#EEF3FA"
                                : focused
                                ? "#F5F8FC"
                                : "#fff",
                            }}
                          >
                            <span className="flex items-center justify-center text-[#1B4F8F]">
                              {selected ? (
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M4 12.5 L9.5 18 L20 6.5" />
                                </svg>
                              ) : null}
                            </span>
                            <span className="flex flex-col gap-[2px]">
                              <span
                                style={{
                                  fontSize: "14px",
                                  fontWeight: selected ? 700 : 400,
                                  color: "#26313d",
                                }}
                              >
                                Semaine {w.value}
                              </span>
                              <span style={{ fontSize: "12px", color: "#5F7083" }}>
                                {w.range}
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    {showTopFade && (
                      <div
                        className="edt-menu-fade edt-menu-fade-top"
                        aria-hidden="true"
                      />
                    )}
                    {showBottomFade && (
                      <div
                        className="edt-menu-fade edt-menu-fade-bottom"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          <p className="muted edt-sub mt-0.5">
            {program}
          </p>
        </div>
      </div>

      {/* Tableau */}
      {selectedWeek === 17 ? (
        <div className="flex-1 bg-white">
          <p className="py-10 text-center text-[14px] text-[#4B5563]">
            Semaine de vacances — aucune séance prévue.
          </p>
        </div>
      ) : weekSlots.length === 0 ? (
        <div className="flex-1 bg-white">
          <p className="py-10 text-center text-[14px] text-[#4B5563]">
            Aucune séance cette semaine.
          </p>
        </div>
      ) : (
        <TableScroller
          cols={["29%", "0px", "38%", "13%", "20%"]}
          tableClassName="notes-table edt-sched"
          tableStyle={{ fontSize: "clamp(0.6875rem, 3vw, 0.8125rem)" }}
          ariaLabel="Séances de la semaine"
          className="border-y border-[var(--border)] edt-cols"
          head={
            <tr>
              <th className="col-module col-jour" scope="col" style={{ textAlign: "left" }}>
                <span className="lbl-s">Jour &amp; Heure</span>
                <span className="lbl-l">Jour</span>
              </th>
              <th className="col-heure" scope="col">
                Heure
              </th>
              <th className="col-matiere" scope="col" style={{ textAlign: "center" }}>
                Matière
              </th>
              <th scope="col">Type</th>
              <th scope="col">Salle</th>
            </tr>
          }
        >
              {weekSlots.map((s) => {
                const cancelled = s.cancelled;
                const modified = s.modified;
                const dayLabel = DAYS_SHORT[s.day - 1] ?? "";

                return (
                  <tr
                    key={s.id}
                    id={`slot-${s.id}`}
                    style={{
                      backgroundColor: undefined,
                      transition: "background-color 0.3s",
                    }}
                  >
                    <td
                      className="col-module col-jour"
                      style={{ textAlign: "left", verticalAlign: "middle" }}
                    >
                      <span
                        className={`block font-bold ${cancelled ? "line-through text-[#6B7280]" : modified && s.oldDay !== null && s.oldDay !== s.day ? "text-[#92400E]" : "text-[#16202b]"}`}
                      >
                        {dayLabel}
                      </span>
                      <span className="edt-time-m">{renderTime(s)}</span>
                    </td>
                    <td
                      className="col-heure"
                      style={{ textAlign: "left", verticalAlign: "middle" }}
                    >
                      {renderTime(s)}
                    </td>
                    <td
                      className="col-matiere"
                      style={{
                        textAlign: "left",
                        verticalAlign: "middle",
                        whiteSpace: "normal",
                        overflowWrap: "break-word",
                        wordBreak: "normal",
                        hyphens: "manual" as any,
                      }}
                    >
                      <span
                        className={`block font-semibold ${cancelled ? "line-through text-[#6B7280]" : "text-[#111827]"}`}
                        style={{ fontSize: "clamp(0.6875rem, 3vw, 0.8125rem)" }}
                      >
                        {s.courseTitle}
                      </span>
                      {cancelled && (
                        <span className="mt-0.5 flex items-center gap-1 text-[12px] font-bold text-[#B91C1C]">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                            <path d="M5 5l14 14M19 5L5 19" />
                          </svg>
                          Annulée
                        </span>
                      )}
                      {modified && (
                        <span className="mt-0.5 flex items-center gap-1 text-[12px] font-bold text-[#92400E]">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 12a9 9 0 1 1-2.6-6.3M21 4v5h-5" />
                          </svg>
                          Modifiée
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                      {modified && s.oldKind ? (
                        <>
                          <span className="block font-bold text-[#92400E]">{typesSeance?.[s.kind] ?? s.kind}</span>
                          <span className="block text-[0.625rem] line-through text-[#6B7280]">
                            {typesSeance?.[s.oldKind] ?? s.oldKind}
                          </span>
                        </>
                      ) : (
                        <span className={cancelled ? "text-[#6B7280]" : "text-[#26313d]"}>
                          {typesSeance?.[s.kind] ?? s.kind}
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                      {modified && s.oldRoom ? (
                        <>
                          <span className="block font-bold text-[#92400E]">{s.room}</span>
                          <span className="block text-[0.625rem] line-through text-[#6B7280]">
                            {s.oldRoom}
                          </span>
                        </>
                      ) : (
                        <span className={cancelled ? "text-[#6B7280]" : "text-[#26313d]"}>
                          {s.room}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
        </TableScroller>
      )}

      {/* Barre de résumé */}
      <div className="page-foot notes-foot edt-foot flex items-baseline justify-between gap-3 flex-wrap">
        <p className="text-[0.75rem]">
          Total :{" "}
          <strong className="text-[0.8125rem] text-[#16202b]">
            {totalSessions} séance{totalSessions > 1 ? "s" : ""}
          </strong>{" "}
          • {formatHours(totalMinutes)} cette semaine
        </p>
        {hasChanges && (
          <p className="text-[0.6875rem] text-[#5f7083]">
            {cancelledCount > 0 && (
              <>
                <span className="inline-flex items-center gap-1 font-bold text-[#B91C1C]">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 5l14 14M19 5L5 19" />
                  </svg>
                  {cancelledCount} annulée{cancelledCount > 1 ? "s" : ""}
                </span>
              </>
            )}
            {cancelledCount > 0 && modifiedCount > 0 && " · "}
            {modifiedCount > 0 && (
              <>
                <span className="inline-flex items-center gap-1 font-bold text-[#92400E]">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-2.6-6.3M21 4v5h-5" />
                  </svg>
                  {modifiedCount} modifiée{modifiedCount > 1 ? "s" : ""}
                </span>
              </>
            )}
          </p>
        )}
      </div>

      <p className="page-foot px-4 pb-2 pt-2 text-[0.625rem] leading-relaxed text-[#8d9aa8]">
        Annulée : séance annulée · Modifiée : horaire, salle ou type modifié. Les horaires officiels
        restent ceux de la scolarité.
      </p>

      {/* Alerte en direct (toast) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="app-toast fixed left-1/2 flex w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 items-center justify-between gap-2 rounded-[12px] border border-[#D6DDE6] bg-white px-3 py-2 shadow-md"
          style={{ zIndex: "var(--z-toast)", bottom: "calc(var(--bottom-clear) + 56px)" }}
        >
          <span className="text-[13px] text-[#111827]">{toast.message}</span>
          <button
            type="button"
            onClick={onCloseToast}
            aria-label="Fermer"
            className="shrink-0 text-[16px] text-[#4B5563]"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
