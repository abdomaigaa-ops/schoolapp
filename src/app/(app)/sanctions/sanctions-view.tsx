"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { DisciplineEvent } from "@/lib/adapter";
import { StudentFooter } from "@/components/student-footer";
import { EnTetePilote } from "@/components/en-tete-pilote";

type Filter = "ALL" | "CONVOCATIONS" | "SANCTIONS";

const FILTER_LABELS: Record<Filter, string> = {
  ALL: "Toutes",
  CONVOCATIONS: "Convocations",
  SANCTIONS: "Sanctions",
};

// Badges de statut : couleurs de la maquette, neutres pour les autres statuts.
function badgeStyle(statut: DisciplineEvent["statut"]): { color: string; backgroundColor: string } {
  if (statut === "Programmée") return { color: "#8a3c0c", backgroundColor: "#fdeee0" };
  if (statut === "Active") return { color: "#b01c1c", backgroundColor: "#fce8e8" };
  return { color: "#566579", backgroundColor: "#eef2f7" };
}

function dayAndMonth(iso: string): { day: string; month: string } {
  const d = new Date(iso);
  return {
    day: String(d.getUTCDate()),
    month: d.toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" }),
  };
}

export function SanctionsView({
  studentId,
  program,
  yearLine,
  year,
  semester,
  footerText,
  events: initialEvents,
}: {
  studentId: string;
  program: string;
  yearLine: string;
  year: string;
  semester: string;
  footerText: string;
  events: DisciplineEvent[];
}) {
  void studentId;
  void year;
  void semester;
  const [events] = useState<DisciplineEvent[]>(initialEvents);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const filterOptions: Filter[] = ["ALL", "CONVOCATIONS", "SANCTIONS"];

  useEffect(() => {
    if (!menuOpen) return;
    const list = listRef.current;
    if (!list) return;
    const idx = filterOptions.indexOf(filter);
    const option = list.children[idx] as HTMLElement | undefined;
    if (option) {
      const top = option.offsetTop - (list.clientHeight - option.clientHeight) / 2;
      list.scrollTop = Math.max(0, top);
    }
    setFocusedIndex(idx >= 0 ? idx : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen, filter]);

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
      setFocusedIndex((i) => Math.min(filterOptions.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      setFilter(filterOptions[focusedIndex]);
      setMenuOpen(false);
    } else if (e.key === "Escape") {
      setMenuOpen(false);
    }
  };

  const upcomingCount = events.filter(
    (e) => e.kind === "CONVOCATION" && e.statut === "Programmée",
  ).length;
  const convocationCount = events.filter((e) => e.kind === "CONVOCATION").length;
  const sanctionCount = events.filter((e) => e.kind === "SANCTION").length;

  // Filtre puis tri unique : programmées proches→lointaines, reste récent→ancien.
  const filtered = useMemo(() => {
    let list = events;
    if (filter === "CONVOCATIONS") list = list.filter((e) => e.kind === "CONVOCATION");
    else if (filter === "SANCTIONS") list = list.filter((e) => e.kind === "SANCTION");
    const upcoming = list
      .filter((e) => e.kind === "CONVOCATION" && e.statut === "Programmée")
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const rest = list
      .filter((e) => !(e.kind === "CONVOCATION" && e.statut === "Programmée"))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return [...upcoming, ...rest];
  }, [events, filter]);

  const emptyMessage =
    filter === "CONVOCATIONS"
      ? "Aucune convocation pour ce filtre."
      : filter === "SANCTIONS"
      ? "Aucune sanction pour ce filtre."
      : "Aucune sanction ni convocation.";

  return (
    <div className="page bg-white">
      <EnTetePilote
        title="Sanctions & Convocations"
        subtitle={`${program} · ${yearLine}`}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
        right={
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Filtrer"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#c5d0de] bg-white px-4 text-[13px] font-semibold text-[#26313d]"
            >
              {FILTER_LABELS[filter]}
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
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0"
                  style={{ zIndex: "var(--z-popover-backdrop)" }}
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
                    aria-label="Filtrer"
                    tabIndex={0}
                    onKeyDown={onMenuKeyDown}
                    className="edt-week-menu-list w-full overflow-y-auto"
                    style={{
                      maxHeight: "min(288px, 50svh)",
                      scrollbarWidth: "none",
                    }}
                  >
                    {filterOptions.map((opt, idx) => {
                      const selected = opt === filter;
                      const focused = idx === focusedIndex;
                      return (
                        <li
                          key={opt}
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setFilter(opt);
                            setMenuOpen(false);
                          }}
                          onMouseEnter={() => setFocusedIndex(idx)}
                          className="edt-week-option grid cursor-pointer grid-cols-[20px_1fr] items-center border-b border-[#EDF1F6] last:border-b-0"
                          style={{
                            height: "44px",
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
                          <span
                            style={{
                              fontSize: "14px",
                              fontWeight: selected ? 700 : 400,
                              color: "#26313d",
                            }}
                          >
                            {FILTER_LABELS[opt]}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {showTopFade && (
                    <div className="edt-menu-fade edt-menu-fade-top" aria-hidden="true" />
                  )}
                  {showBottomFade && (
                    <div className="edt-menu-fade edt-menu-fade-bottom" aria-hidden="true" />
                  )}
                </div>
              </>
            )}
          </div>
        }
      />

      {/* Liste des éléments : lignes cliquables, couleurs alternées comme les annonces */}
      <div className="page-scroll flex-1">
        {filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-[14px] text-[#566579]">{emptyMessage}</p>
        ) : (
          <ul>
            {filtered.map((e, idx) => {
              const isConvocation = e.kind === "CONVOCATION";
              const badge = badgeStyle(e.statut);
              const { day, month } = dayAndMonth(e.date);
              // Sanction : le motif est « objet — matière » ; on sépare les deux.
              const parts = isConvocation ? null : e.titre.split(/\s+—\s+/);
              const objet = parts ? parts[0] : e.titre;
              const matiere = parts && parts.length > 1 ? parts.slice(1).join(" — ") : null;
              const bg = idx % 2 === 1 ? "#FAF8F3" : "#FFFFFF";
              return (
                <li
                  key={`${e.kind.toLowerCase()}:${e.id}`}
                  style={{ backgroundColor: bg }}
                  className="border-b border-[#E5EAF1] last:border-b-0"
                >
                  <Link
                    href={`/sanctions/${e.id}`}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left"
                  >
                    <span className="w-10 shrink-0 text-center">
                      <span className="block text-[18px] font-bold leading-tight text-[#16202b] tabular-nums">
                        {day}
                      </span>
                      <span className="block text-[12px] leading-tight text-[#566579]">{month}</span>
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className="text-[12px] font-semibold"
                          style={{ color: isConvocation ? "#566579" : "#b01c1c" }}
                        >
                          {isConvocation ? "Convocation" : "Sanction"}
                        </span>
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            color: badge.color,
                            backgroundColor: badge.backgroundColor,
                            textDecoration: e.statut === "Annulée" ? "line-through" : "none",
                          }}
                        >
                          {e.statut}
                        </span>
                      </span>

                      <span className="mt-1 block break-words text-[15px] font-bold leading-snug text-[#16202b]">
                        {objet}
                      </span>

                      {isConvocation ? (
                        <span className="mt-0.5 block break-words text-[13px] leading-snug text-[#566579]">
                          {e.heure} · {e.lieu}
                        </span>
                      ) : (
                        <>
                          {matiere && (
                            <span className="mt-0.5 block break-words text-[13px] leading-snug text-[#566579]">
                              {matiere}
                            </span>
                          )}
                          <span
                            className="mt-0.5 block truncate text-[13px] font-medium leading-snug text-[#b01c1c]"
                            title={e.decision}
                          >
                            {e.decision}
                          </span>
                        </>
                      )}
                    </span>

                    <span
                      className="mt-1 shrink-0 text-[18px] leading-none text-[#8d9aa8]"
                      aria-hidden="true"
                    >
                      ›
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pieds de page conventionnels, sur toute la largeur */}
      <div
        className="page-foot border-t border-[#EBD9A8] px-4 py-1.5 text-center sm:px-6"
        style={{ backgroundColor: "#FEF6DC" }}
      >
        <p className="text-[11px] text-[#7A4A00]">
          {convocationCount} convocation{convocationCount > 1 ? "s" : ""} · <strong className="text-[12px] text-[#7A4A00]">{sanctionCount} sanction{sanctionCount > 1 ? "s" : ""}</strong>
          {upcomingCount > 0 ? ` · ${upcomingCount} à venir` : ""}
        </p>
      </div>
      <StudentFooter text={footerText} />
    </div>
  );
}
