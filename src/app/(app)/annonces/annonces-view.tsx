"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BoutonRetour } from "@/components/bouton-retour";
import { EnTetePilote } from "@/components/en-tete-pilote";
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
  INFORMATION: "Information",
};

const CATEGORY_COLOR: Record<AnnouncementCategory, string> = {
  URGENT: "#B91C1C",
  EXAMENS: "#92400E",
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
  markReadAction,
  markAllReadAction,
  detailBasePath = "/annonces",
  backHref,
  backParent,
}: {
  schoolName: string;
  academicYear?: string;
  initial: AnnouncementView[];
  markReadAction?: (id: string) => Promise<{ success: boolean }>;
  markAllReadAction?: () => Promise<{ success: boolean; unread?: number }>;
  detailBasePath?: string;
  backHref?: string;
  backParent?: string;
}) {
  const [items, setItems] = useState<AnnouncementView[]>(initial);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [menuOpen, setMenuOpen] = useState(false);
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

  // Filtres dynamiques : on n'affiche qu'un filtre dont la catégorie est présente.
  const filtresVisibles = useMemo(() => {
    const cats = new Set(items.map((a) => a.category));
    const hasRead = items.some((a) => a.read);
    return FILTERS.filter((f) => {
      if (f.id === "ALL" || f.id === "UNREAD") return true;
      if (f.id === "ARCHIVES") return hasRead;
      return cats.has(f.id as AnnouncementCategory);
    });
  }, [items]);

  useEffect(() => {
    if (!filtresVisibles.some((f) => f.id === filter)) setFilter("ALL");
  }, [filtresVisibles, filter]);

  const markAll = async () => {
    const res = markAllReadAction ? await markAllReadAction() : await markAllAnnouncementsReadAction();
    if (res.success) {
      setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    } else {
      setToast("Les annonces n'ont pas pu être marquées comme lues.");
    }
  };

  // Marque une annonce lue et signale un éventuel échec au lieu de l'ignorer.
  const marquerLue = (id: string) => {
    const promesse = markReadAction ? markReadAction(id) : markAnnouncementReadAction(id);
    void promesse
      .then((r) => {
        if (!r.success) setToast("L'annonce n'a pas pu être marquée comme lue.");
      })
      .catch(() => setToast("L'annonce n'a pas pu être marquée comme lue."));
  };

  const focusUrgent = () => {
    if (!firstUrgent) return;
    setFilter("URGENT");
    if (!firstUrgent.read) {
      setItems((prev) => prev.map((x) => (x.id === firstUrgent.id ? { ...x, read: true } : x)));
      marquerLue(firstUrgent.id);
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
      {/* En-tête fixe unifié */}
      <EnTetePilote
        title="Annonces & avis"
        subtitle={
          (/^espace\b/i.test(schoolName)
            ? `Actualités de l’${schoolName.charAt(0).toLowerCase()}${schoolName.slice(1)}`
            : `Actualités de l’${schoolName}`) + (academicYear ? ` • ${academicYear}` : "")
        }
        backHref={backHref}
        backParent={backParent}
        right={
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Filtrer les annonces"
              className="filtre-pilote flex h-8 items-center justify-center"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-[0.75rem] font-semibold text-[#26313d]">
                {filtresVisibles.find((f) => f.id === filter)?.label ?? "Toutes"}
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
                    {filtresVisibles.map((f) => {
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
        }
      />

      {/* Liste native : seule zone défilante, aucun cadre */}
      <div ref={listRef} className="page-scroll border-y border-[var(--border)]">
        {visible.length === 0 ? (
          <p className="px-3 py-10 text-center text-[14px] text-[#4B5563]">
            Aucune annonce pour le moment.
          </p>
        ) : (
          <ul className="ann-list">
            {visible.map((a, idx) => {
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
                  <Link
                    href={`${detailBasePath}/${a.id}`}
                    onClick={() => {
                      if (!a.read) {
                        setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, read: true } : x)));
                        marquerLue(a.id);
                      }
                    }}
                    className="ann-row-btn grid w-full grid-cols-[9px_1fr_auto] items-start gap-x-[8px] pl-2 pr-4 py-3 text-left"
                  >
                    <span className="mt-[7px] flex justify-center">
                      {!a.read ? (
                        <span className="block h-[9px] w-[9px] rounded-full bg-[#1B4F8F]" aria-hidden="true" />
                      ) : (
                        <span className="block h-[9px] w-[9px]" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="cat-line block text-[12px] leading-[16px]">
                        <span className="font-bold" style={{ color: CATEGORY_COLOR[a.category] }}>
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
                    </span>
                    <span className="mt-1 shrink-0 text-[18px] leading-none text-[#8d9aa8]" aria-hidden="true">
                      ›
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bas de page fixe : barre de résumé */}
      <div
        className="page-foot mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6"
        style={{ marginTop: "auto" }}
      >
        <p className="text-[11px] text-[#26313d]">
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
