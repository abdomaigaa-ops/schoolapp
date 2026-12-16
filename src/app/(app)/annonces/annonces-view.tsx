"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  markAllAnnouncementsReadAction,
  markAnnouncementReadAction,
} from "@/app/actions";
import type { AnnouncementCategory, AnnouncementView } from "@/lib/announcements";

type Filter = "ALL" | "UNREAD" | "URGENT" | "EXAMENS" | "INFORMATION" | "ARCHIVES";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "ALL", label: "Toutes" },
  { id: "UNREAD", label: "Non lues" },
  { id: "URGENT", label: "Urgentes" },
  { id: "EXAMENS", label: "Examens" },
  { id: "INFORMATION", label: "Information" },
  { id: "ARCHIVES", label: "Archives" },
];

const CATEGORY_LABEL: Record<AnnouncementCategory, string> = {
  URGENT: "Urgent",
  EXAMENS: "Examens",
  INSCRIPTIONS: "Inscriptions",
  BOURSES: "Bourses",
  INFORMATION: "Information",
};

const CATEGORY_COLOR: Record<AnnouncementCategory, string> = {
  URGENT: "#B91C1C",
  EXAMENS: "#92400E",
  INSCRIPTIONS: "#1B4F8F",
  BOURSES: "#166534",
  INFORMATION: "#4B5563",
};

function shortDateTime(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

function matchesFilter(a: AnnouncementView, f: Filter): boolean {
  switch (f) {
    case "ALL":
      return true;
    case "UNREAD":
      return !a.read;
    case "URGENT":
      return a.category === "URGENT";
    case "EXAMENS":
      return a.category === "EXAMENS";
    case "INFORMATION":
      return a.category === "INFORMATION";
    case "ARCHIVES":
      return a.read;
  }
}

/**
 * Écran « Annonces & avis » : en-tête fixe, liste native pleine largeur
 * (seule zone défilante), bas de page fixe. Aucune carte, aucun cadre.
 */
export function AnnoncesView({
  schoolName,
  academicYear,
  initial,
  noteCiblee,
}: {
  schoolName: string;
  noteCiblee?: string;
  academicYear: string;
  initial: AnnouncementView[];
}) {
  const [items, setItems] = useState<AnnouncementView[]>(initial);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [menuOpen, setMenuOpen] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Alerte temporaire 6 s (une nouvelle annonce urgente a créé une notification).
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

  const visible = useMemo(() => items.filter((a) => matchesFilter(a, filter)), [items, filter]);
  const unreadTotal = items.filter((a) => !a.read).length;
  const urgentUnread = items.filter((a) => !a.read && a.category === "URGENT");
  const firstUrgent = urgentUnread[0] ?? null;

  const toggle = (a: AnnouncementView) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(a.id)) next.delete(a.id);
      else next.add(a.id);
      return next;
    });
    if (!a.read) {
      setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, read: true } : x)));
      void markAnnouncementReadAction(a.id);
    }
  };

  const markAll = async () => {
    const res = await markAllAnnouncementsReadAction();
    if (res.success) {
      setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    }
  };

  const focusUrgent = () => {
    if (!firstUrgent) return;
    setFilter("URGENT");
    setOpenIds((prev) => new Set(prev).add(firstUrgent.id));
    if (!firstUrgent.read) {
      setItems((prev) => prev.map((x) => (x.id === firstUrgent.id ? { ...x, read: true } : x)));
      void markAnnouncementReadAction(firstUrgent.id);
    }
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(firstUrgent.id);
      const scroller = listRef.current;
      if (el && scroller) {
        scroller.scrollTo({ top: el.offsetTop - 8, behavior: "smooth" });
      }
    });
  };

  return (
    <div className="page bg-white">
      {/* En-tête fixe : titre + pastille de filtre à droite */}
      <div className="page-head px-4 pb-2 pt-3 ann-head">
        <div className="flex items-center justify-between gap-3">
          <h1 className="page-title whitespace-nowrap">Annonces &amp; avis</h1>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Filtrer les annonces"
              className="flex min-h-[44px] items-center justify-center"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-[0.75rem] font-semibold text-[#26313d]">
                {FILTERS.find((f) => f.id === filter)?.label}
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
                  className="fixed inset-0"
                  style={{ zIndex: "var(--z-popover-backdrop)" }}
                  onClick={() => setMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  className="absolute overflow-hidden rounded-[12px] border border-[#D6DDE6] bg-white shadow-[0_10px_24px_rgba(27,79,143,0.18)]"
                  style={{
                    zIndex: "var(--z-popover)",
                    top: "calc(100% + 6px)",
                    right: 0,
                    minWidth: "180px",
                    maxWidth: "220px",
                    width: "max-content",
                  }}
                >
                  <ul role="listbox" aria-label="Filtrer les annonces" className="w-full">
                    {FILTERS.map((f) => {
                      const selected = f.id === filter;
                      return (
                        <li
                          key={f.id}
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setFilter(f.id);
                            setMenuOpen(false);
                          }}
                          className="grid cursor-pointer grid-cols-[20px_1fr] items-center border-b border-[#EDF1F6] last:border-b-0"
                          style={{
                            height: "44px",
                            padding: "0 14px",
                            backgroundColor: selected ? "#EEF3FA" : "#fff",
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
                            {f.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
        <p className="muted mt-0.5 truncate">
          Actualités de {schoolName} • {academicYear}
        </p>
      </div>

      {/* Liste native : seule zone défilante, aucun cadre */}
      <div ref={listRef} className="page-scroll border-y border-[var(--border)]">
        {visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[14px] text-[#4B5563]">
            Aucune annonce pour le moment.
          </p>
        ) : (
          <ul className="ann-list">
            {visible.map((a, idx) => {
              const open = openIds.has(a.id);
              const bg = idx % 2 === 1 ? "#FAF8F3" : "#FFFFFF";
              return (
                <li
                  key={a.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(a.id, el);
                    else rowRefs.current.delete(a.id);
                  }}
                  style={{ backgroundColor: bg }}
                  className="border-b border-[#E5EAF1] last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => toggle(a)}
                    aria-expanded={open}
                    className="ann-row-btn grid w-full grid-cols-[9px_1fr_auto] items-start gap-x-[10px] px-4 py-3 text-left"
                  >
                    <span className="mt-[7px] flex justify-center">
                      {!a.read ? (
                        <span className="block h-[9px] w-[9px] rounded-full bg-[#1B4F8F]" aria-hidden="true" />
                      ) : (
                        <span className="block h-[9px] w-[9px]" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span
                        className="cat-line block text-[12px] leading-[16px]"
                      >
                        <span
                          className="font-bold"
                          style={{ color: CATEGORY_COLOR[a.category] }}
                        >
                          {CATEGORY_LABEL[a.category]}
                        </span>
                        <span className="text-[#8d9aa8]"> · {shortDateTime(a.publishedAt)}</span>
                      </span>
                      <span
                        className="ann-title mt-0.5 block text-[15px] leading-[20px] text-[#16202b]"
                        style={{ fontWeight: a.read ? 500 : 700 }}
                      >
                        {a.title}
                      </span>
                      {!open && (
                        <span className="ann-snippet mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-[#5f7083]">
                          {a.body}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 shrink-0 text-[18px] leading-none text-[#8d9aa8]" aria-hidden="true">
                      {open ? "⌄" : "›"}
                    </span>
                  </button>

                  {open && (
                    <div className="ann-open px-4 pb-3 pt-1" style={{ backgroundColor: "#F1F6FB" }}>
                      <p className="ann-body whitespace-pre-line text-[14px] leading-[20px] text-[#26313d]">
                        {a.body}
                      </p>
                      {a.attachment && (
                        <div className="ann-att mt-3 flex items-center gap-3 rounded-[10px] border border-[#D6DDE6] bg-white px-3 py-2">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1B4F8F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                            <path d="M6 3h8l5 5v13H6z" />
                            <path d="M14 3v5h5" />
                          </svg>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-[#16202b]">
                              {a.attachment.name}
                            </span>
                            <span className="block text-[12px] text-[#5f7083]">
                              PDF{a.attachment.sizeKb ? ` · ${a.attachment.sizeKb} Ko` : ""}
                            </span>
                          </span>
                          {a.attachment.url ? (
                            <a
                              href={a.attachment.url}
                              className="inline-flex h-[36px] shrink-0 items-center rounded-[8px] bg-[#1B4F8F] px-3 text-[13px] font-semibold text-white"
                            >
                              PDF
                            </a>
                          ) : (
                            <span className="inline-flex h-[36px] shrink-0 items-center rounded-[8px] bg-[#1B4F8F] px-3 text-[13px] font-semibold text-white">
                              PDF
                            </span>
                          )}
                        </div>
                      )}
                      {a.action && (
                        <Link
                          href={a.action.url}
                          className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-[#1B4F8F]"
                        >
                          {a.action.label} <span aria-hidden="true">›</span>
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bas de page fixe : barre de résumé */}
      <div
        className="page-foot ann-foot flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#D6DDE6] px-4 py-2.5"
        style={{ backgroundColor: "#EAF0F7" }}
      >
        <p className="text-[12px] text-[#26313d]">
          Total : {items.length} annonce{items.length > 1 ? "s" : ""} • {unreadTotal} non lue
          {unreadTotal === 1 ? "" : "s"}
        </p>
        {unreadTotal > 0 && (
          <button
            type="button"
            onClick={() => void markAll()}
            className="text-[12px] font-bold text-[#1B4F8F]"
          >
            Tout marquer comme lu
          </button>
        )}
      </div>

      {/* Bande rouge : uniquement si une annonce urgente n'est pas lue */}
      {firstUrgent && (
        <div
          role="status"
          className="page-foot ann-alert grid px-4 py-3"
          style={{
            backgroundColor: "#FDE8E8",
            color: "#991B1B",
            gridTemplateColumns: "20px 1fr auto",
            columnGap: "10px",
            alignItems: "start",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mt-px shrink-0">
            <circle cx="12" cy="12" r="9" stroke="#991B1B" strokeWidth="1.8" />
            <path d="M12 7.5v5.5M12 16.2h.01" stroke="#991B1B" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <p className="min-w-0 text-left text-[13px] leading-[18px]">
            {urgentUnread.length} annonce{urgentUnread.length > 1 ? "s" : ""} urgente
            {urgentUnread.length > 1 ? "s" : ""} non lue{urgentUnread.length > 1 ? "s" : ""} :{" "}
            {firstUrgent.title}.
          </p>
          <button
            type="button"
            onClick={focusUrgent}
            className="whitespace-nowrap text-[13px] font-bold"
          >
            Lire <span aria-hidden="true">›</span>
          </button>
        </div>
      )}

      <p className="page-foot ann-note px-4 pb-2 pt-2 text-[11px] leading-relaxed text-[#8d9aa8]">
        Les annonces officielles sont publiées par la scolarité. Elles sont ciblées selon votre{" "}
        {noteCiblee ?? "filière et votre niveau."}
      </p>

      {/* Alerte temporaire 6 s : nouvelle annonce urgente (notification cloche) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="app-toast fixed left-1/2 flex w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 items-center justify-between gap-2 rounded-[12px] border border-[#D6DDE6] bg-white px-3 py-2 shadow-md"
          style={{ zIndex: "var(--z-toast)", bottom: "calc(var(--bottom-clear) + 56px)" }}
        >
          <span className="text-[13px] text-[#111827]">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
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
