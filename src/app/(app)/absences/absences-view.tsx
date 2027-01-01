"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { justifyAbsenceAction } from "@/app/actions";
import type { AbsenceView, ConvocationView } from "@/lib/adapter";
import { ABSENCES_RULES, absenceLevel } from "@/lib/absences-rules";
import { TableScroller } from "@/components/table-scroller";
import { UiSelect } from "@/components/ui-select";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { JustificatifsField, type Justificatif } from "./justificatifs";

type Filter = "ALL" | "NON_JUSTIFIEE" | "EN_ATTENTE" | "JUSTIFIEE";

const FILTER_LABELS: Record<Filter, string> = {
  ALL: "Toutes",
  NON_JUSTIFIEE: "Non justifiées",
  EN_ATTENTE: "En attente",
  JUSTIFIEE: "Justifiées",
};

const STATUS_LABEL: Record<AbsenceView["status"], string> = {
  NON_JUSTIFIEE: "Non justifiée",
  EN_ATTENTE: "En attente",
  JUSTIFIEE: "Justifiée",
};

const STATUS_COLOR: Record<AbsenceView["status"], string> = {
  NON_JUSTIFIEE: "#B91C1C",
  EN_ATTENTE: "#92400E",
  JUSTIFIEE: "#166534",
};

/** Réglage par motif : la pièce justificative est-elle obligatoire ? */
const MOTIFS: { label: string; pieceRequise: boolean }[] = [
  { label: "Maladie", pieceRequise: true },
  { label: "Rendez-vous médical", pieceRequise: true },
  { label: "Raisons familiales", pieceRequise: true },
  { label: "Convocation administrative", pieceRequise: true },
  { label: "Autre", pieceRequise: false },
];

// Mobile : Date + Matière dans une seule colonne (abs-colmat à 0 px).
// Tablette et ordinateur : Date et Matière séparées (largeurs dans globals.css).
const COLS = ["34%", "0px", "11%", "20%", "10%", "25%"];

function shortDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}`;
}

function formatHours(mins: number): string {
  if (mins % 60 === 0) return `${mins / 60}h`;
  return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, "0")}`;
}

function durationMinutes(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

type Toast = { message: string; id: number };

export function AbsencesView({
  studentId,
  program,
  year,
  semester,
  absences: initialAbsences,
  convocation,
  typesSeance,
}: {
  studentId: string;
  program: string;
  typesSeance?: Record<string, string>;
  year: string;
  semester: string;
  absences: AbsenceView[];
  convocation: ConvocationView | null;
}) {
  const [absences, setAbsences] = useState<AbsenceView[]>(initialAbsences);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  // Justification (pop-up)
  const [justifyTarget, setJustifyTarget] = useState<AbsenceView | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [motifIndex, setMotifIndex] = useState(0);
  const [comment, setComment] = useState("");
  const [justifFiles, setJustifFiles] = useState<Justificatif[]>([]);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Toast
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
    if (!justifyTarget) return;
    const t = setTimeout(() => setModalVisible(true), 10);
    return () => clearTimeout(t);
  }, [justifyTarget]);

  // Fermer le menu de filtre avec Échap.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Centrer l'option active quand le menu s'ouvre.
  useEffect(() => {
    if (!menuOpen) return;
    const list = listRef.current;
    if (!list) return;
    const idx = (["ALL", "NON_JUSTIFIEE", "EN_ATTENTE", "JUSTIFIEE"] as Filter[]).indexOf(filter);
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

  const filterOptions: Filter[] = ["ALL", "NON_JUSTIFIEE", "EN_ATTENTE", "JUSTIFIEE"];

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

  const filtered = useMemo(() => {
    if (filter === "ALL") return absences;
    return absences.filter((a) => a.status === filter);
  }, [absences, filter]);

  const nonJustifiedCount = absences.filter((a) => a.status === "NON_JUSTIFIEE").length;
  const pendingCount = absences.filter((a) => a.status === "EN_ATTENTE").length;
  const totalSessions = absences.length;
  const totalMinutes = absences.reduce((acc, a) => acc + durationMinutes(a.start, a.end), 0);

  const level = absenceLevel(nonJustifiedCount);
  const { red } = ABSENCES_RULES.levels;
  const moduleThreshold = ABSENCES_RULES.moduleThreshold;

  const levelStyle: Record<typeof level, { bg: string; text: string }> = {
    green: { bg: "#E8F5EC", text: "#14532D" },
    yellow: { bg: "#FEF6DC", text: "#7A4A00" },
    orange: { bg: "#FDEBDD", text: "#9A3412" },
    red: { bg: "#FDE8E8", text: "#991B1B" },
  };

  // Une seule icône porte l'état : aucun émoji dans les textes.
  const alerte = (() => {
    const n = nonJustifiedCount;
    if (level === "green") {
      return {
        titre: "Assiduité correcte",
        detail:
          n === 0
            ? "Aucune absence non justifiée."
            : `${n} absence${n > 1 ? "s" : ""} non justifiée${n > 1 ? "s" : ""}.`,
      };
    }
    if (level === "yellow") {
      return {
        titre: "Attention",
        detail: `${n} absences non justifiées sur ${red}. Au-delà, vous serez convoqué(e) au conseil de discipline.`,
      };
    }
    if (level === "orange") {
      return {
        titre: "Alerte",
        detail: `${n} absences non justifiées. Plus que ${red - n} avant la convocation au conseil de discipline.`,
      };
    }
    return {
      titre: "Seuil atteint",
      detail: `${n} absences non justifiées. Vous êtes convoqué(e) au conseil de discipline.`,
    };
  })();

  const pendingMention =
    pendingCount > 0 && !ABSENCES_RULES.pendingCounts
      ? ` (+${pendingCount} en attente de validation)`
      : "";

  const convocationLine = convocation
    ? `Convocation : ${new Date(convocation.date).toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      })} à ${new Date(convocation.date).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
      })} — ${convocation.location}`
    : "La date vous sera communiquée par la scolarité.";

  const clearFiles = () => {
    setJustifFiles((prev) => {
      for (const f of prev) if (f.preview) URL.revokeObjectURL(f.preview);
      return [];
    });
  };

  const openJustify = (a: AbsenceView) => {
    clearFiles();
    setMotifIndex(0);
    setComment("");
    setFilesError(null);
    setModalError(null);
    setIdempotencyKey(`${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    setJustifyTarget(a);
  };

  const closeJustify = () => {
    setModalVisible(false);
    setTimeout(() => {
      setJustifyTarget(null);
      setModalError(null);
      setFilesError(null);
      clearFiles();
    }, 280);
  };

  const motifCourant = MOTIFS[motifIndex];

  const onSubmitJustify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justifyTarget) return;
    if (motifCourant.pieceRequise && justifFiles.length === 0) {
      setModalError("Ajoutez au moins une pièce justificative pour ce motif.");
      return;
    }
    setSubmitting(true);
    setModalError(null);
    const fd = new FormData();
    fd.set("studentId", studentId);
    fd.set("absenceId", justifyTarget.id);
    fd.set("motif", motifCourant.label);
    fd.set("comment", comment);
    fd.set("idempotencyKey", idempotencyKey);
    for (const f of justifFiles) fd.append("files", f.file, f.name);
    const res = await justifyAbsenceAction(fd);
    setSubmitting(false);
    if (!res.success) {
      setModalError(res.error ?? "Erreur lors de l'envoi.");
      return;
    }
    setAbsences((prev) =>
      prev.map((a) =>
        a.id === justifyTarget.id ? { ...a, status: "EN_ATTENTE" as const } : a
      )
    );
    closeJustify();
    setToast({ message: "Justificatif envoyé.", id: Date.now() });
  };

  const IconeAlerte = () => {
    const color = levelStyle[level].text;
    if (level === "green") {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 13l4 4L19 7" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    }
    if (level === "red") {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" />
          <path d="M12 7.5v5.5M12 16.2h.01" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M12 9v4M12 16.6h.01" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  };

  return (
    <div className="page bg-white">
      <EnTetePilote
        title="Absences"
        subtitle={program}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
        right={
          <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                aria-label="Filtrer les absences"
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
                      aria-label="Filtrer les absences"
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

      {/* Tableau : en-tête fixe, seules les lignes défilent */}
      {absences.length === 0 ? (
        <div className="flex-1 bg-white">
          <p className="py-10 text-center text-[14px] text-[#4B5563]">
            Aucune absence enregistrée ce semestre.
          </p>
        </div>
      ) : (
        <TableScroller
          cols={COLS}
          tableClassName="notes-table abs-sched"
          tableStyle={{ fontSize: "clamp(0.6875rem, 3vw, 0.8125rem)" }}
          ariaLabel="Absences"
          className="border-y border-[var(--border)] abs-cols"
          head={
            <tr>
              <th className="col-module col-date" scope="col" style={{ textAlign: "left" }}>
                <span className="lbl-s">Date &amp; Matière</span>
                <span className="lbl-l">Date</span>
              </th>
              <th className="col-module abs-colmat" scope="col">
                <span className="abs-colmat-txt">Matière</span>
              </th>
              <th scope="col">Type</th>
              <th scope="col">Statut</th>
              <th scope="col" aria-label="Nombre d'absences cumulées dans la matière">
                Cumul
              </th>
              <th scope="col">Action</th>
            </tr>
          }
        >
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-10 text-center text-[14px] text-[#4B5563]">
                Aucune absence pour ce filtre.
              </td>
            </tr>
          ) : (
            filtered.map((a) => {
              const statusColor = STATUS_COLOR[a.status];
              const cumulRed = a.cumul >= moduleThreshold;
              return (
                <tr key={a.id}>
                  <td className="col-module col-date" style={{ textAlign: "left", verticalAlign: "middle" }}>
                    <span className="block font-bold text-[#16202b] tabular-nums">
                      {shortDate(a.date)}
                    </span>
                    <span className="course-title abs-title-m mt-1 block leading-snug text-[#26313d]">
                      {a.courseTitle}
                    </span>
                  </td>
                  <td className="col-module abs-colmat" style={{ textAlign: "left", verticalAlign: "middle" }}>
                    <span className="course-title block leading-snug text-[#26313d]">
                      {a.courseTitle}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>{typesSeance?.[a.kind] ?? a.kind}</td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "0.75rem",
                        color: statusColor,
                        whiteSpace: "normal",
                        display: "inline-block",
                        lineHeight: 1.2,
                      }}
                    >
                      {STATUS_LABEL[a.status]}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: "0.8125rem",
                        fontWeight: cumulRed ? 700 : 400,
                        color: cumulRed ? "#B91C1C" : "#26313d",
                      }}
                    >
                      {a.cumul}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                    {a.status === "NON_JUSTIFIEE" ? (
                      <button
                        type="button"
                        onClick={() => openJustify(a)}
                        className="inline-flex items-center justify-center rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-white px-2 text-[0.78125rem] font-semibold text-[#1B4F8F]"
                        style={{ height: "28px", margin: "2px 0", lineHeight: 1 }}
                        aria-label={`Justifier l'absence du ${shortDate(a.date)}`}
                      >
                        Justifier
                      </button>
                    ) : (
                      <span className="text-[#8d9aa8]">—</span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </TableScroller>
      )}

      {/* Barre de résumé */}
      <div className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="text-[11px] text-[#26313d]">
          Total :{" "}
          <strong className="text-[12px] text-[#16202b]">
            {totalSessions} séance{totalSessions > 1 ? "s" : ""}
          </strong>{" "}
          • {formatHours(totalMinutes)} d&apos;absence
          {nonJustifiedCount > 0 && (
            <span className="font-semibold text-[#B91C1C]">
              {" "}• {nonJustifiedCount} non justifiée{nonJustifiedCount > 1 ? "s" : ""}
            </span>
          )}
        </p>
      </div>

      {/* Bande d'alerte : une seule icône, colonnes alignées, aucun émoji */}
      <div
        role="status"
        aria-live="polite"
        className="page-foot alertd flex items-center justify-center gap-2.5 px-3 py-1"
        style={{
          backgroundColor: levelStyle[level].bg,
          color: levelStyle[level].text,
        }}
      >
        <span className="flex min-w-0 items-start gap-2 text-left">
          <span className="mt-[1px] shrink-0 translate-x-[1px]">
            <IconeAlerte />
          </span>
          <span className="min-w-0 text-[11px] leading-[15px]">
            <span className="font-bold">{alerte.titre}</span>{" "}
            <span>
              {alerte.detail}
              {pendingMention}
            </span>
            {level === "red" && (
              <span className="mt-0.5 block text-[10px] leading-[14px]">{convocationLine}</span>
            )}
          </span>
        </span>
        <span className="shrink-0 whitespace-nowrap text-[10px] font-bold tabular-nums">
          {nonJustifiedCount} / {red}
        </span>
      </div>

      {/* Toast : au-dessus de la marge basse commune */}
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
            className="shrink-0 text-[16px] text-[#4B5563]"
          >
            ×
          </button>
        </div>
      )}

      {/* Pop-up de justification : glisse du haut, formulaire défilable, bouton fixe */}
      {justifyTarget && (
        <>
          <div
            className={`app-popup-backdrop fixed transition-opacity duration-300 ${modalVisible ? "opacity-100" : "opacity-0"}`}
            style={{
              zIndex: "var(--z-popup-backdrop)",
              top: "calc(56px + env(safe-area-inset-top, 0px))",
              bottom: 0,
              left: "50%",
              transform: "translateX(-50%)",
              width: "100%",
              maxWidth: "430px",
              backgroundColor: "rgba(243,246,250,0.72)",
            }}
            onClick={closeJustify}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-justifier"
            className="app-popup fixed left-0 right-0 mx-auto w-full max-w-[430px] transition-transform duration-[280ms] ease-out"
            data-visible={modalVisible ? "true" : "false"}
            style={{
              zIndex: "var(--z-popup)",
              top: "calc(56px + env(safe-area-inset-top, 0px))",
              transform: modalVisible ? "translateY(0)" : "translateY(-100%)",
            }}
          >
            <div
              className="app-popup-card flex flex-col rounded-b-[20px] bg-white shadow-[0_14px_30px_rgba(27,79,143,0.28)]"
              style={{ maxHeight: "calc(100dvh - 56px - env(safe-area-inset-top, 0px) - 24px)" }}
            >
              <div className="flex shrink-0 items-center justify-between px-[16px] pt-[8px]">
                <h2 id="titre-justifier" className="text-[20px] font-bold text-[#111827]">
                  Justifier l&apos;absence
                </h2>
                <button
                  type="button"
                  onClick={closeJustify}
                  aria-label="Fermer"
                  className="flex h-[44px] w-[44px] items-center justify-center text-[20px] text-[#4B5563]"
                >
                  ×
                </button>
              </div>

              <p className="shrink-0 px-[16px] text-[13px] text-[#4B5563]">
                {justifyTarget.courseTitle} · {shortDate(justifyTarget.date)}
              </p>

              <form onSubmit={onSubmitJustify} className="mt-2 flex min-h-0 flex-1 flex-col">
                <div className="page-scroll space-y-3 px-[16px]">
                  <div>
                    <label
                      htmlFor="motif"
                      className="mb-1 block text-[13px] font-semibold text-[#26313d]"
                    >
                      Motif
                    </label>
                    <UiSelect
                      id="motif"
                      value={String(motifIndex)}
                      onChange={(v) => setMotifIndex(Number(v))}
                      ariaLabel="Motif de l'absence"
                      options={MOTIFS.map((m, i) => ({ value: String(i), label: m.label }))}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="commentaire"
                      className="mb-1 block text-[13px] font-semibold text-[#26313d]"
                    >
                      Commentaire (facultatif)
                    </label>
                    <textarea
                      id="commentaire"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={2}
                      className="w-full rounded-[10px] border-[1.5px] border-[#C5CFDC] bg-white px-3 py-2 text-[14px] text-[#111827]"
                    />
                  </div>

                  <JustificatifsField
                    files={justifFiles}
                    onChange={setJustifFiles}
                    onError={setFilesError}
                    disabled={submitting}
                  />

                  {motifCourant.pieceRequise && justifFiles.length === 0 && (
                    <p className="text-[12px] text-[#92400E]">
                      Une pièce justificative est obligatoire pour ce motif.
                    </p>
                  )}
                  {filesError && (
                    <p className="text-[12px] font-semibold text-[#9B221A]" role="alert">
                      {filesError}
                    </p>
                  )}
                </div>

                <div className="shrink-0 px-[16px] pb-[14px] pt-2">
                  {modalError && (
                    <p className="mb-2 rounded-lg bg-[#FCE8E6] px-3 py-2 text-[13px] text-[#9B221A]">
                      {modalError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-[48px] w-full rounded-[10px] bg-[#1B4F8F] text-[16px] font-semibold text-white disabled:opacity-65"
                  >
                    {submitting ? "Envoi…" : "Envoyer"}
                  </button>
                  <div className="app-popup-handle mt-2 flex justify-center">
                    <span className="h-[4px] w-[40px] rounded-full bg-[#C5CFDC]" />
                  </div>
                </div>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
