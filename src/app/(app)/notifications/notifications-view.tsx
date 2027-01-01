"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useRouter } from "next/navigation";
import {
  loadNotificationsPageAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  undoMarkAllReadAction,
} from "@/app/actions";
import type { NotificationType, NotificationView } from "@/lib/notifications";
import { announceUnread } from "@/components/notification-badge";
import {
  IconeAbsences,
  IconeAnnonces,
  IconeChoixFiliere,
  IconeDocuments,
  IconeEmploiDuTemps,
  IconeNotes,
  IconeSanctions,
} from "@/features/tiroir/icones";

/**
 * Écran « Notifications » (étape 4) : en-tête fixe, liste native pleine
 * largeur (seule zone défilante, aucun cadre), bas de page fixe.
 * Patron des écrans Annonces & Sanctions : filtre pastille, toast 6 s.
 */

type Filter =
  | "ALL"
  | "UNREAD"
  | "NOTE"
  | "DOCUMENT"
  | "ABSENCE"
  | "CONVOCATION"
  | "ANNONCE"
  | "EMPLOI_DU_TEMPS";

const FILTERS: { id: Filter; label: string; types: NotificationType[] | null }[] = [
  { id: "ALL", label: "Toutes", types: null },
  { id: "UNREAD", label: "Non lues", types: null },
  { id: "NOTE", label: "Notes", types: ["NOTE"] },
  { id: "DOCUMENT", label: "Documents", types: ["DOCUMENT"] },
  { id: "ABSENCE", label: "Absences", types: ["ABSENCE"] },
  { id: "CONVOCATION", label: "Convocations", types: ["CONVOCATION", "SANCTION"] },
  { id: "ANNONCE", label: "Annonces", types: ["ANNONCE", "ANNONCE_URGENTE"] },
  { id: "EMPLOI_DU_TEMPS", label: "Emploi du temps", types: ["EMPLOI_DU_TEMPS"] },
];

const BLUE = "#1B4F8F";
const AMBER = "#92400E";
const RED = "#B91C1C";

type IconStyle = { color: string; Icon: (p: { size?: number }) => React.ReactNode };

function iconFor(n: NotificationView): IconStyle {
  switch (n.type) {
    case "NOTE":
      return { color: BLUE, Icon: IconeNotes };
    case "DOCUMENT":
      return { color: BLUE, Icon: IconeDocuments };
    case "ABSENCE":
      // Horloge + triangle (icône Absences du tiroir), ambre, rouge si importante.
      return { color: n.important ? RED : AMBER, Icon: IconeAbsences };
    case "CONVOCATION":
    case "SANCTION":
      return { color: RED, Icon: IconeSanctions };
    case "ANNONCE":
      return { color: BLUE, Icon: IconeAnnonces };
    case "ANNONCE_URGENTE":
      return { color: RED, Icon: IconeAnnonces };
    case "EMPLOI_DU_TEMPS":
      return { color: AMBER, Icon: IconeEmploiDuTemps };
    case "CHOIX_FILIERE":
      return { color: BLUE, Icon: IconeChoixFiliere };
    default:
      return { color: BLUE, Icon: IconeAnnonces };
  }
}

/** Calendrier barré de la maquette (séance annulée), trait 1,8, 22 px. */
function IconeSeanceAnnulee() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <rect x="3" y="5" width="18" height="15" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M10 13.5l4 4M14 13.5l-4 4" />
    </svg>
  );
}

function pad2(v: number): string {
  return String(v).padStart(2, "0");
}

/** « Aujourd'hui · 14:32 », « Hier · 18:20 », sinon « 05/12/2026 · 09:12 ».
 *  Avant le montage (rendu serveur + hydratation), `now` vaut null : on affiche
 *  la date absolue en UTC pour un texte identique serveur/client (pas d'écart
 *  d'hydratation dû au fuseau horaire). */
function relativeLabel(iso: string, now: Date | null): string {
  const d = new Date(iso);
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (!now) {
    return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} · ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  }
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const day = startOf(d);
  const today = startOf(now);
  if (day === today) return `Aujourd'hui · ${time}`;
  if (day === today - 86_400_000) return `Hier · ${time}`;
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} · ${time}`;
}

type ToastState = { ids: string[] } | null;

const ROUTES_DOCTORANT: Record<string, string> = {
  "/tableau-de-bord": "/doctorant",
  "/profil": "/doctorant/profil",
  "/emploi-du-temps": "/doctorant/emploi-du-temps",
  "/notes": "/doctorant/notes",
  "/support-de-cours": "/doctorant/support-de-cours",
  "/documents": "/doctorant/ma-these/documents",
  "/choix-filiere": "/doctorant",
};

/** Un lien de notification est ramené dans l'espace qui affiche l'écran. */
function hrefPourEspace(href: string | null, space: "etudiant" | "doctorant"): string | null {
  if (!href) return null;
  const [path, ...reste] = href.split("?");
  const query = reste.length ? `?${reste.join("?")}` : "";
  let cible: string;
  if (space === "doctorant") {
    if (path === "/messages" || path.startsWith("/messages/")) {
      cible = path.replace(/^\/messages/, "/doctorant/messages");
    } else if (path === "/ma-these" || path.startsWith("/ma-these/")) {
      cible = path.replace(/^\/ma-these/, "/doctorant/ma-these");
    } else {
      cible = ROUTES_DOCTORANT[path] ?? "/doctorant";
    }
  } else if (
    path === "/messages" ||
    path.startsWith("/messages/") ||
    path === "/ma-these" ||
    path.startsWith("/ma-these/")
  ) {
    // L'étudiant simple n'a ni messagerie ni page de thèse.
    cible = "/tableau-de-bord";
  } else {
    cible = path;
  }
  return `${cible}${query}`;
}

export function NotificationsView({
  initial,
  initialNextCursor,
  initialTotal,
  initialUnreadTotal,
  space = "etudiant",
  typesDisponibles,
  backHref,
  backParent,
}: {
  initial: NotificationView[];
  initialNextCursor: string | null;
  /** Totaux réels en base : corrects même avant le chargement des pages suivantes. */
  initialTotal: number;
  initialUnreadTotal: number;
  /** Espace qui affiche l'écran : les liens restent dans le même espace. */
  space?: "etudiant" | "doctorant";
  /** Types de notifications réellement disponibles pour l'espace utilisateur. */
  typesDisponibles?: string[];
  backHref?: string;
  backParent?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationView[]>(initial);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [filter, setFilter] = useState<Filter>("ALL");
  // Totaux réels (toute la liste, pas seulement les pages chargées).
  // `total` ne compte que ce qu'on ajoute ; `unreadTotal` repart du total
  // serveur et suit les lectures optimistes, comme la pastille de la cloche.
  const [totalExtra, setTotalExtra] = useState(0);
  const [unreadTotal, setUnreadTotal] = useState(initialUnreadTotal);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [erreurLecture, setErreurLecture] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  // Toast 6 s : passé ce délai, l'annulation n'est plus proposée.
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

  const total = initialTotal + totalExtra;

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter);
    if (!f || f.id === "ALL") return items;
    if (f.id === "UNREAD") return items.filter((n) => !n.read);
    return items.filter((n) => f.types?.includes(n.type));
  }, [items, filter]);

  const filtresVisibles = useMemo(() => {
    if (!typesDisponibles) return FILTERS;
    return FILTERS.filter(
      (f) =>
        f.id === "ALL" ||
        f.id === "UNREAD" ||
        !f.types ||
        f.types.some((t) => typesDisponibles.includes(t)),
    );
  }, [typesDisponibles]);

  const firstImportantUnread = items.find((n) => n.important && !n.read) ?? null;

  /** Pagination curseur : charge la suite quand le bas de liste entre à l'écran. */
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = listRef.current;
    if (!sentinel || !root || !nextCursor) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || loadingMore) return;
        void (async () => {
          setLoadingMore(true);
          const page = await loadNotificationsPageAction(nextCursor);
          setLoadingMore(false);
          if (!page.success) return;
          setItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const fresh = page.items.filter((x) => !seen.has(x.id));
            setTotalExtra((t) => t + fresh.length);
            setUnreadTotal((u) => u + fresh.filter((x) => !x.read).length);
            return [...prev, ...fresh];
          });
          setNextCursor(page.nextCursor);
        })();
      },
      { root, rootMargin: "240px" },
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [nextCursor, loadingMore]);

  /** Tap : marquée lue (optimiste, puis serveur) ET écran concerné ouvert. */
  const openItem = (n: NotificationView) => {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadTotal((u) => Math.max(0, u - 1));
      announceUnread(Math.max(0, unreadTotal - 1));
      const echouer = () => {
        setErreurLecture("La notification n'a pas pu être marquée comme lue.");
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: false } : x)));
        setUnreadTotal((u) => u + 1);
      };
      void markNotificationReadAction(n.id)
        .then((res) => {
          if (res.success) {
            setErreurLecture(null);
            announceUnread(res.unread);
            setUnreadTotal(res.unread);
          } else {
            echouer();
          }
        })
        .catch(echouer);
    }
    const cible = hrefPourEspace(n.href, space);
    if (cible) router.push(cible);
  };

  /** « Lire › » de la bande rouge : filtre sur le type, déplie vers la ligne. */
  const focusImportant = () => {
    if (!firstImportantUnread) return;
    const target = FILTERS.find((f) => f.types?.includes(firstImportantUnread.type));
    setFilter(target ? target.id : "ALL");
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(firstImportantUnread.id);
      const scroller = listRef.current;
      if (el && scroller) {
        scroller.scrollTo({ top: el.offsetTop - 8, behavior: "smooth" });
      }
    });
  };

  /** Tout marquer comme lue : optimiste, toast annulable 6 s. */
  const markAll = async () => {
    const previousUnread = unreadTotal;
    const previousUnreadIds = new Set(items.filter((n) => !n.read).map((n) => n.id));
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnreadTotal(0);
    announceUnread(0);
    const res = await markAllNotificationsReadAction();
    if (res.success) {
      announceUnread(res.unread);
      setUnreadTotal(res.unread);
      setToast({ ids: res.ids });
    } else {
      // Repli : remet non lues les lignes chargées qui l'étaient avant.
      setItems((prev) =>
        prev.map((x) => (previousUnreadIds.has(x.id) ? { ...x, read: false } : x)),
      );
      setUnreadTotal(previousUnread);
      announceUnread(previousUnread);
    }
  };

  /** Annuler (dans les 6 s) : les notifications reviennent non lues. */
  const undo = async () => {
    const current = toast;
    setToast(null);
    if (!current) return;
    const idSet = new Set(current.ids);
    setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, read: false } : x)));
    setUnreadTotal((u) => u + current.ids.length);
    const res = await undoMarkAllReadAction(current.ids);
    if (res.success) {
      announceUnread(res.unread);
      setUnreadTotal(res.unread);
    }
  };

  const subtitle =
    unreadTotal === 0
      ? "Tout est lu"
      : `${unreadTotal} non lue${unreadTotal > 1 ? "s" : ""} sur ${total}`;

  return (
    <div className="page bg-white">
      <EnTetePilote
        title="Notifications"
        subtitle={subtitle}
        backHref={backHref}
        backParent={backParent}
        right={
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Filtrer les notifications"
              className="flex min-h-[44px] items-center justify-center"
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
                  <ul role="listbox" aria-label="Filtrer les notifications" className="w-full">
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
        {total === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#8d9aa8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.5 5.2 1.5 5.2H5s1.5-1.2 1.5-5.2Z" />
              <path d="M10 18.2a2.2 2.2 0 0 0 4 0" />
            </svg>
            <p className="text-[14px] text-[#4B5563]">Aucune notification.</p>
          </div>
        ) : visible.length === 0 ? (
          <p className="px-3 py-10 text-center text-[14px] text-[#4B5563]">
            Aucune notification pour ce filtre.
          </p>
        ) : (
          <ul className="notif-list">
            {visible.map((n, idx) => {
              const style = iconFor(n);
              const isCancelledSession = n.type === "EMPLOI_DU_TEMPS";
              const bg = idx % 2 === 1 ? "#FAF8F3" : "#FFFFFF";
              return (
                <li
                  key={n.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(n.id, el);
                    else rowRefs.current.delete(n.id);
                  }}
                  style={{ backgroundColor: bg }}
                  className="border-b border-[#E5EAF1] last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    aria-label={n.read ? undefined : `${n.title}, non lue`}
                    className="notif-row-btn grid w-full grid-cols-[18px_28px_1fr_22px] items-start pl-2 pr-4 py-3 text-left"
                  >
                    <span className="mt-[7px] flex justify-center">
                      {!n.read ? (
                        <span
                          className="block h-[9px] w-[9px] rounded-full"
                          style={{ backgroundColor: BLUE }}
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="block h-[9px] w-[9px]" aria-hidden="true" />
                      )}
                    </span>
                    <span className="mt-px flex justify-center" style={{ color: style.color }}>
                      {isCancelledSession ? <IconeSeanceAnnulee /> : <style.Icon size={22} />}
                    </span>
                    <span className="min-w-0 pr-1">
                      <span
                        className="notif-title block text-[15px] leading-[20px] text-[#16202b]"
                        style={{ fontWeight: n.read ? 500 : 700 }}
                      >
                        {n.title}
                      </span>
                      <span className="notif-snippet mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-[#4B5563]">
                        {n.body}
                      </span>
                      <span className="mt-1 block text-[12px] leading-[16px] text-[#6B7280] tabular-nums">
                        {relativeLabel(n.createdAt, now)}
                      </span>
                    </span>
                    <span className="mt-1 shrink-0 text-right text-[18px] leading-none text-[#8d9aa8]" aria-hidden="true">
                      ›
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {nextCursor && (
          <div ref={sentinelRef} aria-hidden="true" className="h-px" />
        )}
        {loadingMore && (
          <p className="px-4 py-3 text-center text-[12px] text-[#6B7280]">Chargement…</p>
        )}
      </div>

      {/* Bas de page fixe : barre de résumé */}
      <div
        className="page-foot mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6"
        style={{ marginTop: "auto" }}
      >
        <p className="text-[11px] text-[#26313d]">
          Total : {total} notification{total > 1 ? "s" : ""} • {unreadTotal} non lue
          {unreadTotal === 1 ? "" : "s"}
        </p>
        {unreadTotal > 0 && (
          <button
            type="button"
            onClick={() => void markAll()}
            className="text-[12px] font-bold"
            style={{ color: BLUE }}
          >
            Tout marquer comme lu
          </button>
        )}
      </div>

      {/* Bande rouge : une notification importante non lue (une seule icône) */}
      {firstImportantUnread && (
        <div
          role="status"
          className="page-foot notif-alert grid px-4 py-3"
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
            1 notification importante non lue : {firstImportantUnread.title.toLowerCase()}.
          </p>
          <button
            type="button"
            onClick={focusImportant}
            className="whitespace-nowrap text-[13px] font-bold"
          >
            Lire <span aria-hidden="true">›</span>
          </button>
        </div>
      )}

      {erreurLecture && (
        <p role="alert" className="px-4 py-2 text-center text-[13px] text-[#B42318]">
          {erreurLecture}
        </p>
      )}

      {/* Toast annulable 6 s */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="app-toast fixed left-1/2 flex w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 items-center justify-between gap-2 rounded-[12px] border border-[#D6DDE6] bg-white px-3 py-2 shadow-md"
          style={{ zIndex: "var(--z-toast)", bottom: "calc(var(--bottom-clear) + 56px)" }}
        >
          <span className="text-[13px] text-[#111827]">Notifications marquées comme lues.</span>
          <span className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => void undo()}
              className="text-[13px] font-bold"
              style={{ color: BLUE }}
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fermer"
              className="text-[16px] text-[#4B5563]"
            >
              ×
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
