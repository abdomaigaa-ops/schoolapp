"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { DisciplineEvent } from "@/lib/adapter";
import { TableScroller } from "@/components/table-scroller";

type Filter = "ALL" | "CONVOCATIONS" | "SANCTIONS" | "A_VENIR";

const FILTER_LABELS: Record<Filter, string> = {
  ALL: "Toutes",
  CONVOCATIONS: "Convocations",
  SANCTIONS: "Sanctions",
  A_VENIR: "À venir",
};

// Statuts en lettres colorées, sans fond.
const STATUS_COLOR: Record<DisciplineEvent["statut"], string> = {
  Programmée: "#92400E",
  Effectuée: "#166534",
  Reportée: "#6B7280",
  Annulée: "#6B7280",
  Active: "#B91C1C",
  Levée: "#6B7280",
  Expirée: "#6B7280",
};

function shortDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}`;
}

function timeStr(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function dateStr(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

type Toast = { message: string; id: number };

/** Libellé court de la colonne Objet : 38 caractères au plus, jamais coupé. */
function libelleCourt(objet: string): string {
  const t = objet.trim().replace(/\s+/g, " ");
  if (/justification/i.test(t)) return "Justification d'absence";
  const abs = /^absences?\s+non\s+justifi[ée]e?s?\b/i.exec(t);
  if (abs) {
    const mod = /[—–-]\s*(TP|TD|CC|CM|Examen)\b/i.exec(t);
    return mod ? `Absence non justifiée en ${mod[1].toUpperCase()}` : "Absence non justifiée";
  }
  if (t.length <= 38) return t;
  const seg = t.split(/\s+[—–-]\s+/)[0].trim();
  if (seg.length <= 38) return seg;
  const coupe = seg.slice(0, 37);
  const i = coupe.lastIndexOf(" ");
  return `${i > 12 ? coupe.slice(0, i) : coupe}…`;
}

/** Détail de l'objet (matière, code, séance, motif) montré dans le panneau déplié. */
function detailObjet(e: DisciplineEvent): {
  matiere?: string;
  code?: string;
  seance?: string;
  motif?: string;
} {
  const t = e.titre.trim().replace(/\s+/g, " ");
  const codeM = /\(\s*([A-Z][A-Z0-9]{1,})\s*\)/.exec(t);
  const seanceM = /[—–-]\s*(TP|TD|CC|CM|Examen)\b/i.exec(t);
  const seance = seanceM ? seanceM[1].toUpperCase() : undefined;
  let matiere: string | undefined;
  if (seanceM) {
    matiere = t
      .slice(seanceM.index + seanceM[0].length)
      .replace(/\(\s*[A-Z][A-Z0-9]*\s*\)/, "")
      .trim();
    if (!matiere) matiere = undefined;
  }
  const motif =
    e.kind === "SANCTION" ? t.split(/\s+[—–-]\s+/)[0].trim() : undefined;
  return { matiere, code: codeM ? codeM[1] : undefined, seance, motif };
}

export function SanctionsView({
  studentId,
  program,
  year,
  semester,
  events: initialEvents,
}: {
  studentId: string;
  program: string;
  year: string;
  semester: string;
  events: DisciplineEvent[];
}) {
  const [events] = useState<DisciplineEvent[]>(initialEvents);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const [openKeys, setOpenKeys] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!toast) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 6000);
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [toast]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const filterOptions: Filter[] = ["ALL", "CONVOCATIONS", "SANCTIONS", "A_VENIR"];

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

  const upcomingEvents = events.filter(
    (e) => e.kind === "CONVOCATION" && e.statut === "Programmée",
  );
  const upcomingCount = upcomingEvents.length;
  const councilUpcoming = upcomingEvents.find(
    (e) =>
      e.kind === "CONVOCATION" &&
      (e.titre.toLowerCase().includes("conseil de discipline") || e.autoFromAbsences),
  );
  const activeSanction = events.find(
    (e) => e.kind === "SANCTION" && e.statut === "Active",
  );
  const otherUpcoming = upcomingEvents.find((e) => e.id !== councilUpcoming?.id);
  const hasAutoConvocation = events.some(
    (e) => e.kind === "CONVOCATION" && e.autoFromAbsences,
  );
  const convocationCount = events.filter((e) => e.kind === "CONVOCATION").length;
  const sanctionCount = events.filter((e) => e.kind === "SANCTION").length;

  // Filtre puis tri unique : programmées proches→lointaines, reste récent→ancien.
  const filtered = useMemo(() => {
    let list = events;
    if (filter === "CONVOCATIONS") list = list.filter((e) => e.kind === "CONVOCATION");
    else if (filter === "SANCTIONS") list = list.filter((e) => e.kind === "SANCTION");
    else if (filter === "A_VENIR")
      list = list.filter((e) => e.kind === "CONVOCATION" && e.statut === "Programmée");
    const upcoming = list
      .filter((e) => e.kind === "CONVOCATION" && e.statut === "Programmée")
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const rest = list
      .filter((e) => !(e.kind === "CONVOCATION" && e.statut === "Programmée"))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return [...upcoming, ...rest];
  }, [events, filter]);

  const alert = useMemo(() => {
    if (councilUpcoming && councilUpcoming.kind === "CONVOCATION") {
      return {
        level: "red" as const,
        bg: "#FDE8E8",
        text: "#991B1B",
        message: `Convocation au conseil de discipline : ${dateStr(councilUpcoming.date)} à ${timeStr(councilUpcoming.date)} — ${councilUpcoming.lieu}. Votre présence est obligatoire.`,
      };
    }
    if (activeSanction && activeSanction.kind === "SANCTION") {
      const since = activeSanction.startDate ?? activeSanction.date;
      return {
        level: "orange" as const,
        bg: "#FDEBDD",
        text: "#9A3412",
        message: `Sanction active : ${activeSanction.decision} depuis le ${dateStr(since)}.`,
      };
    }
    if (otherUpcoming && otherUpcoming.kind === "CONVOCATION") {
      return {
        level: "yellow" as const,
        bg: "#FEF6DC",
        text: "#7A4A00",
        message: `Convocation à venir : ${otherUpcoming.titre}, ${dateStr(otherUpcoming.date)} à ${timeStr(otherUpcoming.date)} — ${otherUpcoming.lieu}.`,
      };
    }
    return {
      level: "green" as const,
      bg: "#E8F5EC",
      text: "#14532D",
      message: "Aucune sanction ni convocation en cours.",
    };
  }, [councilUpcoming, activeSanction, otherUpcoming]);

  const toggle = (key: string) => {
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
        setTimeout(() => {
          const el = document.querySelector(`[data-panel="${key}"]`) as HTMLElement | null;
          if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }, 0);
      }
      return next;
    });
  };

  const handleKey = (e: React.KeyboardEvent, key: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(key);
    }
  };

  const isOpen = (key: string) => openKeys.has(key);

  const filterButton = (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={menuOpen}
        aria-label="Filtrer"
        className="flex min-h-[44px] items-center justify-center"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-[0.75rem] font-semibold text-[#26313d]">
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
  );

  return (
    <div className="page bg-white">
      {/* En-tête */}
      <div className="page-head notes-toolbar px-4 pb-1 pt-3">
        <h1
          className="san-title whitespace-nowrap font-bold text-[#16202b]"
          style={{ fontSize: "clamp(1.25rem, 5.8vw, 1.5rem)" }}
        >
          Sanctions &amp; Convocations
        </h1>
        <p className="muted mt-1 whitespace-nowrap text-[0.8125rem]">
          {program}
        </p>
      </div>

      {/* Tableau unique */}
      <section className="san-sec bleed mt-2 flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <div className="san-headbar flex shrink-0 items-center justify-between gap-1 flex-wrap" style={{ marginBottom: 4 }}>
          <h2 className="mb-0 text-[1rem] font-semibold text-[#16202b]">
            Convocations &amp; sanctions
          </h2>
          {filterButton}
        </div>
        <TableScroller
          cols={["16%", "0px", "0px", "32%", "24%", "21%", "7%"]}
          tableClassName="notes-table abs-sched sanctions-table"
          tableStyle={{ fontSize: "clamp(0.6875rem, 3vw, 0.8125rem)" }}
          ariaLabel="Convocations et sanctions"
          className="border-y border-[var(--border)] san-cols"
          minHeight={112}
          style={{ flex: "1 1 auto", minHeight: 112 }}
          head={
            <tr>
              <th scope="col">Date</th>
              <th scope="col" className="san-colref">
                <span className="san-colref-txt">Référence</span>
              </th>
              <th scope="col" className="san-colnat">
                <span className="san-colnat-txt">Nature</span>
              </th>
              <th scope="col" className="text-left">Objet</th>
              <th scope="col">Lieu / Décision</th>
              <th scope="col">Statut</th>
              <th scope="col" aria-hidden="true" />
            </tr>
          }
        >
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-4 text-center text-[#5f7083]">
                  Aucun élément.
                </td>
              </tr>
            )}
            {filtered.map((e) => {
              const key = `${e.kind.toLowerCase()}:${e.id}`;
              const open = isOpen(key);
              const color = STATUS_COLOR[e.statut];
              const isConvocation = e.kind === "CONVOCATION";
              const court = libelleCourt(e.titre);
              const extrait = detailObjet(e);
              return (
                <Fragment key={key}>
                  <tr
                    className="cursor-pointer"
                    onClick={() => toggle(key)}
                    onKeyDown={(ev) => handleKey(ev, key)}
                    role="button"
                    aria-expanded={open}
                    tabIndex={0}
                  >
                    <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                      <span className="block whitespace-nowrap font-bold text-[#16202b] tabular-nums">
                        {shortDate(e.date)}
                      </span>
                      {isConvocation && e.heure && (
                        <span className="block text-[12px] text-[#6B7280] tabular-nums">
                          {e.heure}
                        </span>
                      )}
                    </td>
                    <td className="san-colref" style={{ textAlign: "center", verticalAlign: "middle" }}>
                      <span className="block tabular-nums">{e.ref ?? "—"}</span>
                    </td>
                    <td className="san-colnat" style={{ textAlign: "center", verticalAlign: "middle" }}>
                      <span
                        className="block leading-snug"
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: isConvocation ? "#4B5563" : "#B91C1C",
                        }}
                      >
                        {isConvocation ? "Convocation" : "Sanction"}
                      </span>
                    </td>
                    <td className="col-module col-objet" style={{ textAlign: "left", verticalAlign: "middle" }}>
                      <span
                        className="block leading-snug"
                        style={{ fontWeight: 500, fontSize: 13, color: "#26313d" }}
                      >
                        {court}
                      </span>
                      <span
                        className="san-type-m block leading-snug"
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: isConvocation ? "#4B5563" : "#B91C1C",
                        }}
                      >
                        {isConvocation ? "Convocation" : "Sanction"}
                      </span>
                    </td>
                    <td className="san-lieu" style={{ textAlign: "center", verticalAlign: "middle" }}>
                      <span className="text-[#26313d] leading-snug">
                        {isConvocation ? e.lieu : e.decision}
                      </span>
                    </td>
                    <td className="san-statut" style={{ textAlign: "center", verticalAlign: "middle" }}>
                      <span
                        className="font-bold"
                        style={{
                          fontSize: 11,
                        whiteSpace: "nowrap",
                          color,
                          textDecoration: e.statut === "Annulée" ? "line-through" : "none",
                        }}
                      >
                        {e.statut}
                      </span>
                    </td>
                    <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                      <span
                        className="inline-block text-[#8d9aa8]"
                        style={{
                          transition: "transform 150ms ease",
                          transform: open ? "rotate(90deg)" : "rotate(0deg)",
                        }}
                        aria-hidden="true"
                      >
                        ›
                      </span>
                    </td>
                  </tr>
                  {open && (
                    <tr key={`${key}-panel`}>
                      <td colSpan={7} style={{ padding: 0, border: "none" }}>
                        <div
                          data-panel={key}
                          className="san-panel border-t border-[#D6DDE6] px-4 py-3 text-[0.8125rem] leading-relaxed text-[#26313d]"
                          style={{ backgroundColor: "#F1F6FB", scrollMarginTop: "calc(var(--topbar-h) + 30px)" }}
                        >
                          {e.ref && (
                            <p className="mb-1">
                              <span className="font-semibold">Référence : </span>
                              {e.ref}
                            </p>
                          )}
                          {court !== e.titre && (
                            <p className="mb-1">
                              <span className="font-semibold">Objet : </span>
                              {e.titre}
                            </p>
                          )}
                          {extrait.motif && (
                            <p className="mb-1">
                              <span className="font-semibold">Motif : </span>
                              {extrait.motif}
                            </p>
                          )}
                          {extrait.matiere && (
                            <p className="mb-1">
                              <span className="font-semibold">Matière : </span>
                              {extrait.matiere}
                            </p>
                          )}
                          {extrait.code && (
                            <p className="mb-1">
                              <span className="font-semibold">Code : </span>
                              {extrait.code}
                            </p>
                          )}
                          {extrait.seance && (
                            <p className="mb-1">
                              <span className="font-semibold">Séance : </span>
                              {extrait.seance}
                            </p>
                          )}
                          {isConvocation ? (
                            <>
                              {e.origine && (
                                <p className="mb-1">
                                  <span className="font-semibold">Origine : </span>
                                  {e.origine}
                                  {e.autoFromAbsences && (
                                    <>
                                      {" "}
                                      <Link
                                        href="/absences"
                                        className="font-semibold text-[#1B4F8F]"
                                      >
                                        Voir mes absences ›
                                      </Link>
                                    </>
                                  )}
                                </p>
                              )}
                              {e.convenedBy && (
                                <p className="mb-1">
                                  <span className="font-semibold">Convoqué(e) par : </span>
                                  {e.convenedBy}
                                </p>
                              )}
                              {e.notifiedAt && (
                                <p className="mb-1">
                                  <span className="font-semibold">Notifiée le : </span>
                                  {dateStr(e.notifiedAt)}
                                </p>
                              )}
                              {(e.statut === "Programmée" || e.statut === "Reportée") && (
                                <p className="mb-2 font-semibold" style={{ color: "#991B1B" }}>
                                  Votre présence est obligatoire. En cas d&apos;empêchement, contactez la
                                  scolarité avant le {e.deadline ? dateStr(e.deadline) : "la date indiquée"}.
                                </p>
                              )}
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">Convocation officielle :</span>
                                <a
                                  href={`/api/convocations/${e.id}/pdf`}
                                  className="inline-flex items-center justify-center gap-1 rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-white px-2 py-1 text-[0.78125rem] font-semibold text-[#1B4F8F]"
                                  style={{ minHeight: 32, minWidth: 44 }}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="7 10 12 15 17 10" />
                                    <line x1="12" y1="15" x2="12" y2="3" />
                                  </svg>
                                  PDF
                                </a>
                              </div>
                            </>
                          ) : (
                            <>
                              {e.detailedMotif && (
                                <p className="mb-1">
                                  <span className="font-semibold">Motif détaillé : </span>
                                  {e.detailedMotif}
                                </p>
                              )}
                              <p className="mb-1">
                                <span className="font-semibold">Décision : </span>
                                {e.decision}
                              </p>
                              {(e.startDate || e.endDate) && (
                                <p className="mb-1">
                                  <span className="font-semibold">Période : </span>
                                  {e.startDate ? dateStr(e.startDate) : "—"}
                                  {e.endDate ? ` au ${dateStr(e.endDate)}` : ""}
                                </p>
                              )}
                              {e.appealDelay && (
                                <p className="mb-2">
                                  <span className="font-semibold">Délai de recours : </span>
                                  {e.appealDelay}
                                </p>
                              )}
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">Décision officielle :</span>
                                <a
                                  href={`/api/sanctions/${e.id}/pdf`}
                                  className="inline-flex items-center justify-center gap-1 rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-white px-2 py-1 text-[0.78125rem] font-semibold text-[#1B4F8F]"
                                  style={{ minHeight: 32, minWidth: 44 }}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="7 10 12 15 17 10" />
                                    <line x1="12" y1="15" x2="12" y2="3" />
                                  </svg>
                                  PDF
                                </a>
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
        </TableScroller>
      </section>

      {/* Barre de résumé */}
      <div className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-3 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="text-[0.75rem] text-[#26313d]">
          Total :{" "}
          <strong className="text-[0.8125rem] text-[#16202b]">
            {convocationCount} convocation{convocationCount > 1 ? "s" : ""}
          </strong>{" "}
          • {sanctionCount} sanction{sanctionCount > 1 ? "s" : ""}
          {upcomingCount > 0 && (
            <span className="font-semibold" style={{ color: "#92400E" }}>
              {" "}• {upcomingCount} à venir
            </span>
          )}
        </p>
      </div>

      {/* Bande d'alerte */}
      <div
        role="status"
        aria-live="polite"
        className="page-foot alertd flex flex-col items-center justify-center gap-1 px-4 py-2.5 text-center"
        style={{
          backgroundColor: alert.bg,
          color: alert.text,
          minHeight: "48px",
        }}
      >
        <span className="flex items-start justify-center gap-2">
        <span className="shrink-0 mt-0.5">
          {alert.level === "green" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 13l4 4L19 7" stroke={alert.text} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : alert.level === "red" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke={alert.text} strokeWidth="1.7" />
              <path d="M12 8v5M12 16h.01" stroke={alert.text} strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 9v4M12 17h.01" stroke={alert.text} strokeWidth="2.5" strokeLinecap="round" />
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" stroke={alert.text} strokeWidth="1.7" />
            </svg>
          )}
        </span>
        <span className="min-w-0">
          <span className="block text-[0.8125rem] font-semibold leading-snug">{alert.message}</span>
          {upcomingCount > 1 && (
            <span className="mt-0.5 block text-[0.75rem] leading-snug">
              + {upcomingCount - 1} autre convocation{upcomingCount - 1 > 1 ? "s" : ""} à venir
            </span>
          )}
        </span>
        </span>
        {hasAutoConvocation && (
          <Link
            href="/absences"
            className="shrink-0 text-[0.75rem] font-bold"
            style={{ color: alert.text }}
          >
            Absences ›
          </Link>
        )}
      </div>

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
            onClick={() => setToast(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
