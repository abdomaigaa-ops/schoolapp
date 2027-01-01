"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { announceTeacherUnread } from "@/components/notification-badge";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { api } from "../api/client";
import { notificationDateLabel } from "../domain/format";
import type { TeacherNotificationType, TeacherNotificationView } from "../domain/types";
import { EmptyState } from "./ui";
import { InfoDialog } from "@/features/support-cours/components/dialogs";
import {
  IconAlert,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconFile,
  IconJalon,
  IconMessage,
  IconUsers,
} from "./icons";

/**
 * Écran « Notifications » de l'espace enseignant : même modèle et même
 * design que côté étudiant — en-tête fixe (titre + pastille de filtre),
 * liste native pleine largeur (seule zone défilante), barre de bas de page
 * fixe, bande rouge pour une notification importante non lue, toast
 * annulable 6 s, cloche synchronisée via announceTeacherUnread.
 */

type Filter = "ALL" | "UNREAD" | "MESSAGE" | "REUNION" | "DOCUMENT" | "ENCADREMENT";

const FILTERS: { id: Filter; label: string; types: TeacherNotificationType[] | null }[] = [
  { id: "ALL", label: "Toutes", types: null },
  { id: "UNREAD", label: "Non lues", types: null },
  { id: "MESSAGE", label: "Messages", types: ["MESSAGE"] },
  { id: "REUNION", label: "Réunions", types: ["REUNION"] },
  { id: "DOCUMENT", label: "Documents", types: ["DOCUMENT"] },
  { id: "ENCADREMENT", label: "Encadrement", types: ["ENCADREMENT", "JALON", "GENERAL"] },
];

type IconStyle = {
  tone: "blue" | "amber" | "red";
  Icon: (p: { size?: number }) => React.ReactNode;
};

function iconFor(n: TeacherNotificationView): IconStyle {
  switch (n.type) {
    case "MESSAGE":
      return { tone: "blue", Icon: IconMessage };
    case "REUNION":
      return { tone: "amber", Icon: IconCalendar };
    case "DOCUMENT":
      return { tone: "blue", Icon: IconFile };
    case "JALON":
      return { tone: "amber", Icon: IconJalon };
    case "ENCADREMENT":
      return { tone: "blue", Icon: IconUsers };
    default:
      return { tone: n.important ? "red" : "blue", Icon: IconAlert };
  }
}

type ToastState = { ids: string[] } | null;

export function TeacherNotificationsView({
  initial,
  initialTotal,
  initialUnreadTotal,
  typesDisponibles,
}: {
  initial: TeacherNotificationView[];
  initialTotal: number;
  initialUnreadTotal: number;
  typesDisponibles?: string[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<TeacherNotificationView[]>(initial);
  const [total, setTotal] = useState(initialTotal);
  const [unreadTotal, setUnreadTotal] = useState(initialUnreadTotal);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [infoDialog, setInfoDialog] = useState<{ title: string; message: string } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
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

  /** Tap : marquée lue (optimiste, puis serveur) ET écran concerné ouvert. */
  const openItem = (n: TeacherNotificationView) => {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadTotal((u) => Math.max(0, u - 1));
      announceTeacherUnread(Math.max(0, unreadTotal - 1));
      void api.marquerNotificationLue(n.id).then((res) => {
        if (res.ok) {
          announceTeacherUnread(res.data.unread);
          setUnreadTotal(res.data.unread);
        }
      });
    }
    if (n.href) {
      if (n.type === "MESSAGE") {
        let targetHref = n.href;
        const oldMatch = targetHref.match(/^\/enseignant\/messages\/(?!fil\/)([A-Za-z0-9_-]+)$/);
        if (oldMatch) targetHref = `/enseignant/messages/fil/${oldMatch[1]}`;
        const threadId = targetHref.split("?")[0].split("/").pop() ?? "";
        if (threadId) {
          void api.fil(threadId).then((res) => {
            if (res.ok) {
              router.push(targetHref);
            } else {
              setInfoDialog({
                title: "Message introuvable",
                message: "Ce message n'existe plus ou a été supprimé.",
              });
            }
          });
          return;
        }
      }
      router.push(n.href);
    }
  };

  /** « Lire › » de la bande rouge : filtre sur le type, déplie vers la ligne. */
  const focusImportant = () => {
    if (!firstImportantUnread) return;
    const target = FILTERS.find((f) => f.types?.includes(firstImportantUnread.type));
    setFilter(target ? target.id : "ALL");
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(firstImportantUnread.id);
      const scroller = listRef.current;
      if (el && scroller) scroller.scrollTo({ top: el.offsetTop - 8, behavior: "smooth" });
    });
  };

  /** Tout marquer comme lue : optimiste, toast annulable 6 s. */
  const markAll = async () => {
    const previousUnread = unreadTotal;
    const previousUnreadIds = new Set(items.filter((n) => !n.read).map((n) => n.id));
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnreadTotal(0);
    announceTeacherUnread(0);
    const res = await api.toutMarquerLues();
    if (res.ok) {
      announceTeacherUnread(res.data.unread);
      setUnreadTotal(res.data.unread);
      setToast({ ids: res.data.ids });
    } else {
      // Repli : remet non lues les lignes chargées qui l'étaient avant.
      setItems((prev) => prev.map((x) => (previousUnreadIds.has(x.id) ? { ...x, read: false } : x)));
      setUnreadTotal(previousUnread);
      announceTeacherUnread(previousUnread);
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
    announceTeacherUnread(unreadTotal + current.ids.length);
    const res = await api.restaurerNotifications(current.ids);
    if (res.ok) {
      announceTeacherUnread(res.data.unread);
      setUnreadTotal(res.data.unread);
    }
  };

  // Repli : si la liste est vide alors que le total serveur ne l'est pas, recharge.
  useEffect(() => {
    if (items.length > 0 || total === 0) return;
    let annule = false;
    void api.notificationsTeacher().then((res) => {
      if (annule || !res.ok) return;
      setItems(res.data.donnees);
      setTotal(res.data.pagination.total);
      setUnreadTotal(res.data.pagination.non_lues);
    });
    return () => {
      annule = true;
    };
  }, [items.length, total]);

  const subtitle =
    unreadTotal === 0 ? "Tout est lu" : `${unreadTotal} non lue${unreadTotal > 1 ? "s" : ""} sur ${total}`;

  return (
    <section className={`page ${styles.root} ${styles.notifRoot}`}>
      <EnTetePilote
        title="Notifications"
        subtitle={subtitle}
        backHref="/enseignant"
        backParent="Tableau de bord"
        right={
              <div className={styles.notifFilterWrap}>
                <button
                  type="button"
                  className={styles.notifFilterBtn}
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-haspopup="listbox"
                  aria-expanded={menuOpen}
                  aria-label="Filtrer les notifications"
                >
                  {filtresVisibles.find((f) => f.id === filter)?.label ?? "Toutes"}
                  <IconChevronDown
                    size={16}
                    style={{
                      transition: "transform 120ms ease",
                      transform: menuOpen ? "rotate(180deg)" : "rotate(0deg)",
                      flexShrink: 0,
                    }}
                  />
                </button>
                {menuOpen && (
                  <>
                    <div
                      className={styles.notifFilterBackdrop}
                      onClick={() => setMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <ul role="listbox" aria-label="Filtrer les notifications" className={styles.notifFilterMenu}>
                      {filtresVisibles.map((f) => {
                        const selected = f.id === filter;
                        return (
                          <li key={f.id} role="none">
                            <button
                              type="button"
                              role="option"
                              aria-selected={selected}
                              className={`${styles.notifFilterOption} ${selected ? styles.notifFilterOptionActive : ""}`}
                              onClick={() => {
                                setFilter(f.id);
                                setMenuOpen(false);
                              }}
                            >
                              <span className={styles.notifCheck}>{selected ? <IconCheck size={16} /> : null}</span>
                              <span>{f.label}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
        }
      />
      <div ref={listRef} className={styles.notifScroll}>
        {total === 0 ? (
          <EmptyState title="Aucune notification.">
            Les nouveaux messages, réunions, documents et jalons s&apos;afficheront ici.
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className={styles.s4Empty}>Aucune notification pour ce filtre.</p>
        ) : (
          <ul className={styles.notifList}>
            {visible.map((n) => {
              const style = iconFor(n);
              return (
                <li
                  key={n.id}
                  className={styles.notifItem}
                  ref={(el) => {
                    if (el) rowRefs.current.set(n.id, el);
                    else rowRefs.current.delete(n.id);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    aria-label={n.read ? undefined : `${n.title}, non lue`}
                    className={styles.notifRow}
                  >
                    <span className={styles.notifDotWrap} aria-hidden="true">
                      <span className={`${styles.notifDot} ${n.read ? styles.notifDotOff : ""}`} />
                    </span>
                    <span
                      className={`${styles.notifIcon} ${
                        style.tone === "amber"
                          ? styles.notifIconAmber
                          : style.tone === "red"
                            ? styles.notifIconRed
                            : styles.notifIconBlue
                      }`}
                    >
                      <style.Icon size={22} />
                    </span>
                    <span className={styles.notifContent}>
                      <span
                        className={styles.notifTitle}
                        style={{ fontWeight: n.read ? 500 : 700 }}
                      >
                        {n.title}
                      </span>
                      <span className={styles.notifBody}>{n.body}</span>
                      <span className={styles.notifDate}>{notificationDateLabel(n.createdAt, now)}</span>
                    </span>
                    <span className={styles.notifChevron} aria-hidden="true">
                      ›
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={styles.notifFoot}>
        <p style={{ margin: 0 }}>
          Total : {total} notification{total > 1 ? "s" : ""} • {unreadTotal} non lue
          {unreadTotal === 1 ? "" : "s"}
        </p>
        {unreadTotal > 0 && (
          <button type="button" className={styles.notifFootBtn} onClick={() => void markAll()}>
            Tout marquer comme lu
          </button>
        )}
      </div>

      {firstImportantUnread && (
        <div role="status" className={styles.notifAlert}>
          <IconAlert size={20} />
          <p style={{ margin: 0 }}>
            1 notification importante non lue : {firstImportantUnread.title.toLowerCase()}.
          </p>
          <button type="button" className={styles.notifAlertBtn} onClick={focusImportant}>
            Lire <span aria-hidden="true">›</span>
          </button>
        </div>
      )}

      {infoDialog && (
        <InfoDialog
          title={infoDialog.title}
          message={infoDialog.message}
          onClose={() => setInfoDialog(null)}
        />
      )}

      {toast && (
        <div className={`${styles.toast} ${styles.toastNotif}`} role="status" aria-live="polite">
          <span>Notifications marquées comme lues.</span>
          <span style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <button type="button" className={styles.toastBtn} onClick={() => void undo()}>
              Annuler
            </button>
            <button
              type="button"
              className={styles.toastClose}
              onClick={() => setToast(null)}
              aria-label="Fermer"
            >
              ×
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
