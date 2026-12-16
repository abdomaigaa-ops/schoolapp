"use client";

/**
 * Écran Absences — profil UNIVERSITE_LMD (prompt 2/2, étape 2).
 *
 * Même disposition et même défilement que l'écran école
 * (`absences-view.tsx`, inchangé) : en-tête fixe avec filtre, tableau à
 * en-tête fixe, barre de résumé, bande d'alerte, note grise.
 * Changent seulement : les libellés (Type CM/TD/TP/CC/Examen,
 * « Cumul / Seuil », colonne Conséquence sur tablette/ordinateur),
 * le comptage PAR MATIÈRE (ECUE) et par modalité — jamais global —
 * et les textes imposés par le prompt. Les compteurs viennent du
 * serveur (étape 1, précalculés) ; rien n'est recalculé ici.
 * La fenêtre « Justifier » et son envoi serveur arrivent à l'étape 3 :
 * ici, le bouton ne fait que rester en place (pas de pop-up). Il est en
 * gras et bien visible quand le délai est encore ouvert ; gris et non
 * cliquable quand le délai est dépassé.
 *
 * Ligne dépliable (correction visuelle) : les longs messages sous le
 * type (« À justifier avant le… », « Délai dépassé », conséquence)
 * débordaient de la colonne Type. La flèche est en haut à droite de
 * la cellule Date & Matière (et de la cellule Matière sur tablette et
 * ordinateur, comme les deux cellules des Notes) : un clic déplie une
 * ligne de détail pleine largeur sous la ligne, un second clic la
 * replie. S'il n'y a aucun détail, pas de flèche.
 */

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { AbsenceView } from "@/lib/adapter";
import type {
  CompteurEcueModalite,
  ModaliteAbsence,
  NiveauAlerte,
  StatutAbsenceLmd,
} from "@/lib/absences-rules";
import { TableScroller } from "@/components/table-scroller";
import { JustificatifsField, type Justificatif } from "./justificatifs";
import { deposerJustificatifLmdAction } from "@/app/actions-lmd";

export type AbsenceLmdView = AbsenceView & {
  /** Code de l'ECUE (matière LMD) tel qu'enregistré sur l'absence. */
  ecueCode: string;
  /** Modalité LMD (CM/TD/TP/CC/EXAMEN) ; null si inconnue. */
  modalite: ModaliteAbsence | null;
  /** Statut LMD complet (avec REFUSEE) ; null si inconnu. */
  statutLmd: StatutAbsenceLmd | null;
  /** Échéance de justification calculée par le serveur (ISO) ou null. */
  echeanceJustif: string | null;
  /** Délai dépassé selon le serveur. */
  delaiDepasse: boolean;
  /** Délai de justification de la modalité (h), pour les textes de la fenêtre. */
  delaiH: number | null;
  /** Texte sous « Pièces justificatives » (étape 3), délai inclus. */
  textePieces: string;
  /** « Original à remettre au secrétariat sous {délai} h » si le réglage l'exige. */
  texteOriginal: string | null;
};

type Filter = "ALL" | "NON_JUSTIFIEE" | "EN_ATTENTE" | "JUSTIFIEE" | "REFUSEE";

const FILTER_LABELS: Record<Filter, string> = {
  ALL: "Toutes",
  NON_JUSTIFIEE: "Non justifiées",
  EN_ATTENTE: "En attente",
  JUSTIFIEE: "Justifiées",
  REFUSEE: "Refusées",
};

const FILTER_OPTIONS: Filter[] = ["ALL", "NON_JUSTIFIEE", "EN_ATTENTE", "JUSTIFIEE", "REFUSEE"];

/** Libellé du statut (lettres colorées). */
const STATUS_LABEL: Record<StatutAbsenceLmd, string> = {
  NON_JUSTIFIEE: "Non justifiée",
  EN_ATTENTE: "En attente",
  JUSTIFIEE: "Justifiée",
  REFUSEE: "Refusée",
};

/** Couleurs fixes (jamais venues de la configuration). */
const STATUS_COLOR: Record<StatutAbsenceLmd, string> = {
  NON_JUSTIFIEE: "#B91C1C",
  EN_ATTENTE: "#92400E",
  JUSTIFIEE: "#166534",
  REFUSEE: "#7F1D1D",
};

/** Libellés imposés des types de séance/mododalité. */
const MODALITE_LABEL: Record<ModaliteAbsence, string> = {
  CM: "CM",
  TD: "TD",
  TP: "TP",
  CC: "CC",
  EXAMEN: "Examen",
};

/** Conséquence affichée (colonne ≥ 768 px, et sous le type sur mobile). */
const CONSEQUENCE_LABEL: Record<string, string> = {
  EXCLUSION_EPREUVE: "Exclusion de l’épreuve",
  NOTE_ZERO_SEANCE: "Note 0/20 à la séance",
  ZERO_DEVOIR: "Note 0/20 au devoir",
  DEF: "DEF — Défaillant",
  AUCUNE: "Aucune",
};

/** Bande d’alerte : textes imposés par le prompt, priorité ROUGE > ORANGE > JAUNE > VERT. */
const ALERTE: Record<
  NiveauAlerte,
  { titre: string; detail: string; bg: string; text: string }
> = {
  ROUGE: {
    titre: "Seuil dépassé : conséquence appliquée",
    detail: "Une sanction est en vigueur dans une matière. Consultez le détail par ligne.",
    bg: "#FDE8E8",
    text: "#991B1B",
  },
  ORANGE: {
    titre: "Dernière absence tolérée atteinte",
    detail: "La prochaine absence non justifiée dans cette matière déclenchera la sanction.",
    bg: "#FDEBDD",
    text: "#9A3412",
  },
  JAUNE: {
    titre: "Tolérance entamée",
    detail: "Des absences non justifiées ont été comptées dans une matière.",
    bg: "#FEF6DC",
    text: "#7A4A00",
  },
  VERT: {
    titre: "Assiduité correcte",
    detail: "Aucune absence comptée au-delà des tolérances.",
    bg: "#E8F5EC",
    text: "#14532D",
  },
};

const NIVEAU_PRIORITE: Record<NiveauAlerte, number> = {
  VERT: 0,
  JAUNE: 1,
  ORANGE: 2,
  ROUGE: 3,
};

/** Motifs imposés de la fenêtre « Justifier » (étape 3). */
const MOTIFS_LMD = [
  { code: "CERTIFICAT_MEDICAL", label: "Maladie (certificat médical)" },
  { code: "ACTE_DECES_PARENT_PROCHE", label: "Décès d'un proche (acte de décès)" },
  { code: "CONVOCATION_OFFICIELLE", label: "Convocation officielle" },
  { code: "AUTRE", label: "Autre (examiné par la scolarité)" },
] as const;
// Conséquence masquée (abs-lmd-colcons à 0 px). Tablette/ordinateur ≥ 768 px :
// Date / Matière / Conséquence séparées (largeurs dans globals.css).
const COLS = ["34%", "0px", "12%", "20%", "14%", "0px", "20%"];

function shortDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}`;
}

function formatEcheance(iso: string): string {
  const d = new Date(iso);
  const jours = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const min = String(d.getUTCMinutes()).padStart(2, "0");
  return `${jours[d.getUTCDay()]} ${dd}/${mm} à ${hh} h ${min}`;
}

function statutDe(a: AbsenceLmdView): StatutAbsenceLmd {
  return a.statutLmd ?? a.status;
}

function modaliteDe(a: AbsenceLmdView, typesSeance?: Record<string, string>): string {
  if (a.modalite) return MODALITE_LABEL[a.modalite];
  return typesSeance?.[a.kind] ?? a.kind;
}

export function AbsencesLmdView({
  program,
  absences,
  compteurs,
  typesSeance,
}: {
  program: string;
  absences: AbsenceLmdView[];
  /** Compteurs précalculés côté serveur (étape 1), jamais recalculés ici. */
  compteurs: CompteurEcueModalite[];
  typesSeance?: Record<string, string>;
}) {
  const [filter, setFilter] = useState<Filter>("ALL");
  // Lien « N matières concernées » de la bande : filtre les lignes sur les
  // matières au niveau d'alerte le plus grave.
  const [filtreMatiere, setFiltreMatiere] = useState(false);
  // Lignes dépliées : clé = id de l'absence. Fermées par défaut.
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  // Fenêtre « Justifier » (étape 3) : même pattern que l'écran école.
  const [justifyFor, setJustifyFor] = useState<AbsenceLmdView | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [justMotif, setJustMotif] = useState<(typeof MOTIFS_LMD)[number]["code"]>(MOTIFS_LMD[0].code);
  const [justComment, setJustComment] = useState("");
  const [justFiles, setJustFiles] = useState<Justificatif[]>([]);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [justError, setJustError] = useState<string | null>(null);
  const [justSending, setJustSending] = useState(false);
  const justSentKey = useRef("");

  const clearJustFiles = () => {
    setJustFiles((prev) => {
      for (const f of prev) if (f.preview) URL.revokeObjectURL(f.preview);
      return [];
    });
  };

  useEffect(() => {
    if (!justifyFor) return;
    const t = setTimeout(() => setModalVisible(true), 10);
    return () => clearTimeout(t);
  }, [justifyFor]);

  const fermerFenetreJustifier = () => {
    if (justSending) return;
    setModalVisible(false);
    setTimeout(() => {
      setJustifyFor(null);
      setJustMotif(MOTIFS_LMD[0].code);
      setJustComment("");
      setFilesError(null);
      setJustError(null);
      clearJustFiles();
    }, 280);
  };

  const ouvrirJustifier = (a: AbsenceLmdView) => {
    clearJustFiles();
    justSentKey.current = `${a.id}:${Date.now()}`;
    setJustMotif(MOTIFS_LMD[0].code);
    setJustComment("");
    setFilesError(null);
    setJustError(null);
    setJustSending(false);
    setJustifyFor(a);
  };

  const envoyerJustificatif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justifyFor || justSending) return;
    if (justFiles.length === 0) {
      setJustError("Ajoutez au moins une pièce justificative.");
      return;
    }
    setJustSending(true);
    setJustError(null);
    try {
      const fd = new FormData();
      fd.set("absenceId", justifyFor.id);
      fd.set("motifCode", justMotif);
      for (const f of justFiles) fd.append("files", f.file, f.name);
      const res = await deposerJustificatifLmdAction(fd);
      if (res.success) {
        setJustSending(false);
        fermerFenetreJustifier();
      } else {
        setJustError(res.error ?? "L'envoi a échoué. Réessayez.");
        setJustSending(false);
      }
    } catch {
      setJustError("L'envoi a échoué. Réessayez.");
      setJustSending(false);
    }
  };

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
    const idx = FILTER_OPTIONS.indexOf(filter);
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
      setFocusedIndex((i) => Math.min(FILTER_OPTIONS.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      setFilter(FILTER_OPTIONS[focusedIndex]);
      setMenuOpen(false);
    } else if (e.key === "Escape") {
      setMenuOpen(false);
    }
  };

  const compteurParCle = useMemo(() => {
    const m = new Map<string, CompteurEcueModalite>();
    for (const c of compteurs) m.set(`${c.ecueCode}|${c.modalite}`, c);
    return m;
  }, [compteurs]);

  // Bande d'alerte : niveau le plus grave parmi les compteurs serveur.
  const niveauMax: NiveauAlerte = compteurs.reduce<NiveauAlerte>(
    (acc, c) => (NIVEAU_PRIORITE[c.niveau] > NIVEAU_PRIORITE[acc] ? c.niveau : acc),
    "VERT",
  );
  const alerte = ALERTE[niveauMax];

  // Matières concernées : ECUE distinctes dont un compteur est au niveau
  // d'alerte le plus grave (remplace l'ancienne jauge « 2 / 1 »).
  const matieresConcernees = useMemo(() => {
    if (niveauMax === "VERT") return [] as string[];
    const set = new Set<string>();
    for (const c of compteurs) {
      if (c.niveau === niveauMax) set.add(c.ecueCode);
    }
    return [...set];
  }, [compteurs, niveauMax]);

  const filtered = useMemo(() => {
    let liste = absences;
    if (filtreMatiere && matieresConcernees.length > 0) {
      const set = new Set(matieresConcernees);
      liste = liste.filter((a) => set.has(a.ecueCode || a.courseCode));
    }
    if (filter === "ALL") return liste;
    return liste.filter((a) => statutDe(a) === filter);
  }, [absences, filter, filtreMatiere, matieresConcernees]);

  // Cumul / Seuil : compte COURANT par matière ET modalité, dans l'ordre
  // chronologique. Seules les absences comptées (non justifiée, refusée)
  // incrémentent le compteur ; une absence en attente affiche le compte
  // courant à sa date (ex. 0 / 0). Les trois absences d'une même matière
  // affichent donc 1 / 3, 2 / 3, 3 / 3.
  const cumulParAbsence = useMemo(() => {
    const map = new Map<string, number>();
    const groupes = new Map<string, AbsenceLmdView[]>();
    for (const a of absences) {
      const cle = `${a.ecueCode || a.courseCode}|${a.modalite ?? a.kind}`;
      const arr = groupes.get(cle) ?? [];
      arr.push(a);
      groupes.set(cle, arr);
    }
    for (const arr of groupes.values()) {
      const tries = [...arr].sort(
        (x, y) =>
          new Date(x.date).getTime() - new Date(y.date).getTime() ||
          x.id.localeCompare(y.id),
      );
      let n = 0;
      for (const a of tries) {
        const st = statutDe(a);
        if (st === "NON_JUSTIFIEE" || st === "REFUSEE") n += 1;
        map.set(a.id, n);
      }
    }
    return map;
  }, [absences]);

  // Résumé : jamais de total global présenté comme un seuil.

  const IconeAlerte = () => {
    const color = alerte.text;
    if (niveauMax === "VERT") {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 13l4 4L19 7" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    }
    if (niveauMax === "ROUGE") {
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
      {/* En-tête fixe */}
      <div className="page-head notes-toolbar px-4 pb-2 pt-3">
        <div className="edt-head">
          <div className="edt-head-row">
            <h1 className="page-title whitespace-nowrap">Absences</h1>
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
                      {FILTER_OPTIONS.map((opt, idx) => {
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
          </div>
          <p className="muted edt-sub mt-0.5">
            {program}
          </p>
        </div>
      </div>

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
          ariaLabel="Absences par matière"
          className="border-y border-[var(--border)] abs-lmd-cols"
          head={
            <tr>
              <th className="col-module col-date" scope="col" style={{ textAlign: "left" }}>
                <span className="lbl-s">Date &amp; Matière</span>
                <span className="lbl-l">Date</span>
              </th>
              <th className="col-module abs-lmd-colmat" scope="col">
                <span className="abs-lmd-colmat-txt">Matière</span>
              </th>
              <th scope="col">Type</th>
              <th scope="col">Statut</th>
              <th scope="col" className="abs-lmd-cumul" aria-label="Absences comptées sur la tolérance, par matière et par modalité">
                Cumul
              </th>
              <th scope="col" className="abs-lmd-colcons">
                <span className="abs-lmd-colcons-txt">Conséquence</span>
              </th>
              <th scope="col">Action</th>
            </tr>
          }
        >
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[14px] text-[#4B5563]">
                Aucune absence pour ce filtre.
              </td>
            </tr>
          ) : (
            filtered.map((a) => {
              const st = statutDe(a);
              const codeEcue = a.ecueCode || a.courseCode;
              const cle = a.modalite ? `${codeEcue}|${a.modalite}` : null;
              const compteur = cle ? compteurParCle.get(cle) : undefined;
              const rang = cumulParAbsence.get(a.id) ?? a.cumul;
              const cumul = compteur ? `${rang} / ${compteur.tolerance ?? "—"}` : `${rang}`;
              const consequence =
                compteur?.consequence && compteur.consequence !== "AUCUNE"
                  ? CONSEQUENCE_LABEL[compteur.consequence] ?? compteur.consequence
                  : "—";
              const cheanceTexte =
                a.echeanceJustif && (st === "NON_JUSTIFIEE" || st === "EN_ATTENTE")
                  ? a.delaiDepasse
                    ? "Délai dépassé"
                    : `À justifier avant le ${formatEcheance(a.echeanceJustif)}`
                  : null;
              // Détail présent seulement s'il y a un message à déplier.
              const delaiDepasseTxt =
                st === "NON_JUSTIFIEE" && a.delaiDepasse
                  ? "Délai dépassé : contactez le secrétariat."
                  : null;
              const aUnDetail =
                !!cheanceTexte || consequence !== "—" || !!delaiDepasseTxt || st === "REFUSEE";
              const estOuvert = !!ouverts[a.id];
              const titreFleche = estOuvert ? "Masquer le détail" : "Afficher le détail";
              const chevron = aUnDetail ? (
                <button
                  type="button"
                  className="abs-lmd-chevron"
                  aria-label={titreFleche}
                  title={titreFleche}
                  aria-expanded={estOuvert}
                  onClick={() => setOuverts((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                >
                  {estOuvert ? "▾" : "›"}
                </button>
              ) : null;
              // Le justificatif est cliquable seulement si le délai est encore ouvert.
              const peutJustifier = st === "NON_JUSTIFIEE" && !a.delaiDepasse;
              return (
                <Fragment key={a.id}>
                <tr>
                  <td className="abs-lmd-cell-date" style={{ textAlign: "left" }}>
                    <span className="abs-lmd-head">
                      <span className="abs-lmd-head-txt">
                        <span className="block font-bold text-[#16202b] tabular-nums">
                          {shortDate(a.date)}
                        </span>
                        <span className="course-title abs-title-m mt-1 block leading-snug text-[#26313d]">
                          {a.courseTitle}
                        </span>
                      </span>
                      {chevron}
                    </span>
                  </td>
                  <td className="col-module abs-lmd-colmat abs-lmd-cell-mat" style={{ textAlign: "left" }}>
                    <span className="abs-lmd-head">
                      <span className="abs-lmd-head-txt">
                        <span className="course-title block leading-snug text-[#26313d]">
                          {a.courseTitle}
                        </span>
                      </span>
                      {chevron}
                    </span>
                  </td>
                  <td className="abs-lmd-col-type" style={{ textAlign: "center", verticalAlign: "middle" }}>
                    <span className="block">{modaliteDe(a, typesSeance)}</span>
                  </td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "0.75rem",
                        color: STATUS_COLOR[st],
                        whiteSpace: "normal",
                        display: "inline-block",
                        lineHeight: 1.2,
                      }}
                    >
                      {STATUS_LABEL[st]}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: "0.8125rem",
                        fontWeight: compteur?.consequence ? 700 : 400,
                        color: compteur?.consequence ? "#B91C1C" : "#26313d",
                      }}
                    >
                      {cumul}
                    </span>
                  </td>
                  <td className="abs-lmd-colcons" style={{ textAlign: "center", verticalAlign: "middle" }}>
                    <span
                      className="block text-[0.75rem] leading-snug"
                      style={{
                        color: consequence === "—" ? "#8d9aa8" : "#7F1D1D",
                        fontWeight: consequence === "—" ? 400 : 700,
                      }}
                    >
                      {consequence}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                    {st === "NON_JUSTIFIEE" ? (
                      peutJustifier ? (
                        <button
                          type="button"
                          className="abs-lmd-just-open"
                          aria-label={`Justifier l'absence du ${shortDate(a.date)}`}
                          onClick={() => ouvrirJustifier(a)}
                        >
                          Justifier
                        </button>
                      ) : (
                        <span
                          className="abs-lmd-just-closed"
                          aria-label={`Justification impossible, délai dépassé, pour l'absence du ${shortDate(a.date)}`}
                          title="Délai dépassé : justification impossible"
                        >
                          Justifier
                        </span>
                      )
                    ) : (
                      <span className="text-[#8d9aa8]">—</span>
                    )}
                  </td>
                </tr>
                {estOuvert ? (
                  <tr className="abs-lmd-detail-row">
                    <td colSpan={7} className="abs-lmd-detail-cell">
                      {cheanceTexte ? (
                        <span
                          className="block"
                          style={{ color: a.delaiDepasse ? "#B91C1C" : "#92400E", fontWeight: a.delaiDepasse ? 700 : 600 }}
                        >
                          {cheanceTexte}
                        </span>
                      ) : null}
                      {delaiDepasseTxt ? (
                        <span className="block" style={{ color: "#B91C1C", fontWeight: 700 }}>
                          {delaiDepasseTxt}
                        </span>
                      ) : null}
                      {st === "REFUSEE" ? (
                        <span className="block" style={{ color: "#7F1D1D", fontWeight: 700 }}>
                          Justificatif refusé par la scolarité. {a.reason ? a.reason : ""}
                        </span>
                      ) : null}
                      {consequence !== "—" ? (
                        <span className="block" style={{ color: "#7F1D1D", fontWeight: 700 }}>
                          {consequence}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ) : null}
                </Fragment>
              );
            })
          )}
        </TableScroller>
      )}

      {/* Bande d'alerte : priorité ROUGE > ORANGE > JAUNE > VERT */}
      <div
        role="status"
        aria-live="polite"
        className="page-foot mt-auto alertd abs-lmd-alert flex flex-col items-center justify-center gap-1 px-4 py-3 text-center"
        style={{
          marginTop: "auto",
          backgroundColor: alerte.bg,
          color: alerte.text,
        }}
      >
        <span className="flex items-start justify-center gap-2">
          <span className="mt-px shrink-0">
            <IconeAlerte />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-bold leading-[18px]">{alerte.titre}</span>
            <span className="block text-[13px] leading-[18px]">{alerte.detail}</span>
          </span>
        </span>
        {matieresConcernees.length > 0 ? (
          <button
            type="button"
            className="abs-lmd-concernees text-[0.75rem] font-bold"
            aria-pressed={filtreMatiere}
            title={
              filtreMatiere
                ? "Afficher toutes les absences"
                : "Filtrer les absences sur les matières concernées"
            }
            onClick={() => setFiltreMatiere((v) => !v)}
          >
            {matieresConcernees.length} matière{matieresConcernees.length > 1 ? "s" : ""} concernée{matieresConcernees.length > 1 ? "s" : ""}
            {filtreMatiere ? " · afficher toutes" : ""}
          </button>
        ) : null}
      </div>

            {/* Fenêtre « Justifier » (étape 3) : même patron que l'école — glisse du haut sur mobile, fenêtre centrée sur ordinateur (globals.css), formulaire défilable, bouton fixe en bas. */}
      {justifyFor ? (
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
            onClick={() => fermerFenetreJustifier()}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-justifier-lmd"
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
                <h2 id="titre-justifier-lmd" className="text-[20px] font-bold text-[#111827]">
                  Justifier l'absence
                </h2>
                <button
                  type="button"
                  onClick={fermerFenetreJustifier}
                  aria-label="Fermer"
                  disabled={justSending}
                  className="flex h-[44px] w-[44px] items-center justify-center text-[20px] text-[#4B5563] disabled:opacity-50"
                >
                  ×
                </button>
              </div>

              <p className="shrink-0 px-[16px] text-[13px] text-[#4B5563]">
                {justifyFor.courseTitle} · {modaliteDe(justifyFor, typesSeance)} ·{" "}
                {shortDate(justifyFor.date)}
              </p>
              {justifyFor.echeanceJustif ? (
                <p className="shrink-0 px-[16px] pt-1 text-[13px] font-semibold text-[#92400E]">
                  À justifier avant le {formatEcheance(justifyFor.echeanceJustif)}
                </p>
              ) : null}

              <form onSubmit={envoyerJustificatif} className="mt-2 flex min-h-0 flex-1 flex-col">
                <div className="page-scroll space-y-3 px-[16px]">
                  <div>
                    <label htmlFor="motif-lmd" className="mb-1 block text-[13px] font-semibold text-[#26313d]">
                      Motif
                    </label>
                    <select
                      id="motif-lmd"
                      value={justMotif}
                      disabled={justSending}
                      onChange={(e) => setJustMotif(e.target.value as (typeof MOTIFS_LMD)[number]["code"])}
                      className="h-[48px] w-full rounded-[10px] border-[1.5px] border-[#C5CFDC] bg-white px-3 text-[14px] text-[#111827]"
                    >
                      {MOTIFS_LMD.map((m) => (
                        <option key={m.code} value={m.code}>{m.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="commentaire-lmd" className="mb-1 block text-[13px] font-semibold text-[#26313d]">
                      Commentaire (facultatif)
                    </label>
                    <textarea
                      id="commentaire-lmd"
                      value={justComment}
                      disabled={justSending}
                      onChange={(e) => setJustComment(e.target.value)}
                      rows={2}
                      className="w-full rounded-[10px] border-[1.5px] border-[#C5CFDC] bg-white px-3 py-2 text-[14px] text-[#111827]"
                    />
                  </div>

                  <JustificatifsField
                    files={justFiles}
                    onChange={setJustFiles}
                    onError={setFilesError}
                    disabled={justSending}
                  />

                  <p className="text-[12px] leading-snug text-[#5f7083]">{justifyFor.textePieces}</p>
                  {justifyFor.texteOriginal ? (
                    <p className="text-[12px] font-semibold leading-snug text-[#92400E]">
                      {justifyFor.texteOriginal}
                    </p>
                  ) : null}

                  {justFiles.length === 0 && (
                    <p className="text-[12px] text-[#92400E]">
                      Une pièce justificative est obligatoire.
                    </p>
                  )}
                  {filesError && (
                    <p className="text-[12px] font-semibold text-[#9B221A]" role="alert">
                      {filesError}
                    </p>
                  )}
                </div>

                <div className="shrink-0 px-[16px] pb-[14px] pt-2">
                  {justError && (
                    <p role="alert" className="mb-2 rounded-lg bg-[#FCE8E6] px-3 py-2 text-[13px] text-[#9B221A]">
                      {justError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={justSending || justFiles.length === 0}
                    className="h-[48px] w-full rounded-[10px] bg-[#1B4F8F] text-[16px] font-semibold text-white disabled:opacity-65"
                  >
                    {justSending ? "Envoi…" : "Envoyer"}
                  </button>
                  <div className="app-popup-handle mt-2 flex justify-center">
                    <span className="h-[4px] w-[40px] rounded-full bg-[#C5CFDC]" />
                  </div>
                </div>
              </form>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
