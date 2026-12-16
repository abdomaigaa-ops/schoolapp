"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { type GradeView, type CourseStats, type StatsMetric } from "@/lib/adapter";
import { courseStatsAction } from "@/app/actions";
import { TableScroller } from "@/components/table-scroller";
import { resumeSemestre } from "@/lib/modules";
import type { LigneAffichageModule, ReglesNotation, DecisionModule } from "@/lib/modules";
import { formatNombre } from "@/lib/format";

const METRIC_LABEL: Record<StatsMetric, string> = {
  final: "Note finale",
  cc: "Contrôle continu",
  tp: "TP",
  value: "Ordinaire",
  retake: "Rattrapage",
};

// Mobile : Code + Matière dans une seule colonne (col-matiere masquée).
// Tablette et ordinateur : colonnes séparées (largeurs dans globals.css,
// clés notes-cols).
const COLS = ["27%", "0px", "9%", "9%", "10%", "10%", "10%", "12%", "0px", "13%"];

function note(value: number | null, digits: number, published: boolean, separateur: string): string {
  if (value === null) return published ? "—" : "…";
  const s = formatNombre(value, digits, separateur);
  const intPart = s.split(separateur)[0];
  if (intPart.length === 1) return "\u2007" + s;
  return s;
}

function fmt(value: number | null, separateur: string): string {
  return value === null ? "—" : formatNombre(value, 2, separateur);
}

function titreCoupe(t: string): string {
  return t.replace(/Thermodynamique/g, "Thermo\u00ADdynamique");
}

type Anchor = { code: string; metric: StatsMetric };

/** Sigle, couleur et libellé d'une décision de module (DEF en rouge sombre). */
function decisionAffiche(d: DecisionModule): { sigle: string; color: string; aria: string } {
  if (d === "VO") return { sigle: "VO", color: "#166534", aria: "Validé en session ordinaire" };
  if (d === "VRAT") return { sigle: "VRAT", color: "#0E7490", aria: "Validé en session de rattrapage" };
  if (d === "VC") return { sigle: "VC", color: "#166534", aria: "Validé par compensation" };
  if (d === "NV") return { sigle: "NV", color: "#B91C1C", aria: "Non validé" };
  if (d === "DEF") return { sigle: "DEF", color: "#7F1D1D", aria: "Défaillant" };
  return { sigle: "…", color: "#5F7083", aria: "En attente" };
}

function Sigle({ d }: { d: DecisionModule }) {
  const { sigle, color, aria } = decisionAffiche(d);
  return (
    <span
      role="img"
      aria-label={aria}
      title={aria}
      style={{ fontWeight: 700, fontSize: "0.75rem", letterSpacing: "0.02em", color }}
    >
      {sigle}
    </span>
  );
}

type Props = {
  grades: GradeView[];
  year: string;
  semester: string;
  /** Règles résolues côté serveur (profil + configuration de la marque). */
  regles: ReglesNotation;
  /** « , » en LMD, « . » à l'école. */
  separateurDecimal: string;
};

export function NotesModulesView({ grades, year, semester, regles, separateurDecimal }: Props) {
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<Anchor | null>(null);
  const [statsByCourse, setStatsByCourse] = useState<Record<string, CourseStats>>({});
  const [loading, setLoading] = useState(false);

  // Une seule fonction calcule les modules, la moyenne et les crédits.
  const { modules, ...resume } = useMemo(() => {
    const lignes: LigneAffichageModule[] = grades.map((g) => ({
      id: g.id,
      courseCode: g.courseCode,
      courseTitle: g.courseTitle,
      cc: g.cc,
      tp: g.tp,
      value: g.value,
      retake: g.retake,
      jury: g.jury,
      final: g.final,
      coefficient: g.coefficient,
      credits: g.credits,
      semester: g.semester,
      published: g.published,
      statutDefaillance: g.statutDefaillance,
      motifDefaillance: g.motifDefaillance,
      sourceDefaillance: g.sourceDefaillance,
    }));
    return resumeSemestre(lignes, regles);
  }, [grades, regles]);

  // Légende générée depuis les décisions réellement activées.
  const decisionsActivees: { sigle: string; libelle: string; color: string }[] = [
    { sigle: "VO", libelle: "validé en session ordinaire", color: "#166534" },
    { sigle: "VRAT", libelle: "validé au rattrapage", color: "#0E7490" },
    ...(regles.compensationSemestre
      ? [{ sigle: "VC", libelle: "validé par compensation", color: "#166534" }]
      : []),
    { sigle: "NV", libelle: "non validé", color: "#B91C1C" },
    ...(regles.statutDefaillantActif
      ? [{ sigle: "DEF", libelle: "défaillant", color: "#7F1D1D" }]
      : []),
  ];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Statistiques chargées seulement au tap, puis mises en cache.
  useEffect(() => {
    if (!open) return;
    const code = open.code;
    if (statsByCourse[code]) return;
    let cancelled = false;
    setLoading(true);
    void courseStatsAction(year, semester, code)
      .then((res) => {
        if (cancelled || !res.success || !res.stats) return;
        setStatsByCourse((prev) => ({ ...prev, [code]: res.stats as CourseStats }));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, year, semester, statsByCourse]);

  const openCourse = open ? statsByCourse[open.code] ?? null : null;
  const openMetric = open ? open.metric : null;
  const openStats = openCourse && openMetric ? openCourse.metrics[openMetric] : null;

  const basculer = (code: string) =>
    setOuverts((prev) => ({ ...prev, [code]: !prev[code] }));

  const openPopover = (code: string, metric: StatsMetric) => setOpen({ code, metric });

  // Pop-up fixe : centré horizontalement, remonté depuis le bas.
  let popoverStyle: CSSProperties = {};
  if (open && typeof window !== "undefined") {
    const width = 260;
    const left = Math.max(8, (window.innerWidth - width) / 2);
    const top = Math.max(8, Math.min(window.innerHeight * 0.35, window.innerHeight - 360));
    popoverStyle = { position: "fixed", top, left, width };
  }

  const cellClass = "cursor-pointer hover:bg-[#eef2f7]";

  const titreModule = (openCode: string) =>
    modules.find((m) => m.code === openCode)?.titre ??
    modules.flatMap((m) => m.ecues.map((e) => e.ligne)).find((l) => l.courseCode === openCode)?.courseTitle ??
    "";

  /** Cellules de notes d'une ligne ECUE (déplié) ou du module (moyennes). */
  function cellulesNotes(opts: {
    cc: number | null;
    tp: number | null;
    value: number | null;
    retake: number | null;
    jury: number | null;
    finale: number | null;
    published: boolean;
    codeStat: string;
    credits?: number | null;
    clickable: (metric: StatsMetric) => boolean;
  }) {
    const { cc, tp, value, retake, jury, finale, published, codeStat, credits, clickable } = opts;
    const cls = (on: boolean) => (on ? cellClass : "");
    return (
      <>
        <td className={`num ${cls(clickable("cc"))}`} onClick={() => clickable("cc") && openPopover(codeStat, "cc")}>
          {note(cc, 1, published, separateurDecimal)}
        </td>
        <td className={`num ${cls(clickable("tp"))}`} onClick={() => clickable("tp") && openPopover(codeStat, "tp")}>
          {note(tp, 1, published, separateurDecimal)}
        </td>
        <td className={`num ${cls(clickable("value"))}`} onClick={() => clickable("value") && openPopover(codeStat, "value")}>
          {note(value, 1, published, separateurDecimal)}
        </td>
        <td className={`num ${cls(clickable("retake"))}`} onClick={() => clickable("retake") && openPopover(codeStat, "retake")}>
          {note(retake, 1, published, separateurDecimal)}
        </td>
        <td className="num col-jury">{note(jury, 1, published, separateurDecimal)}</td>
        <td className={`col-final font-bold text-[#16202b] ${cls(clickable("final"))}`} onClick={() => clickable("final") && openPopover(codeStat, "final")}>
          {note(finale, 2, published, separateurDecimal)}
        </td>
        <td className="num col-credits-mod">{credits === null || credits === undefined ? "—" : String(credits)}</td>
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TableScroller
        cols={COLS}
        tableClassName="notes-table"
        ariaLabel="Notes par module"
        className="border-y border-[var(--border)] notes-cols mod-cols"
        head={
          <tr>
            <th className="col-module col-code" scope="col">
              <span className="block">Code</span>
              <span className="block col-code-mat">Module</span>
            </th>
            <th className="col-module col-matiere" scope="col">
              <span className="col-matiere-txt">Module</span>
            </th>
            <th className="num col-cc" scope="col">
              <span className="lbl-s">CC</span>
              <span className="lbl-l">Contrôle continu</span>
            </th>
            <th className="num col-tp" scope="col">
              TP
            </th>
            <th className="num col-exam" scope="col">
              <span className="lbl-s">Ord.</span>
              <span className="lbl-l">Ordinaire</span>
            </th>
            <th className="num col-retake" scope="col">
              <span className="lbl-s">Rat.</span>
              <span className="lbl-l">Rattrapage</span>
            </th>
            <th className="num col-jury" scope="col">
              Jury
            </th>
            <th className="col-final" scope="col">
              <span className="lbl-s">Finale</span>
              <span className="lbl-l">Note finale</span>
            </th>
            <th className="num col-credits-mod" scope="col">
              <span className="lbl-s">Créd.</span>
              <span className="lbl-l">Crédits</span>
            </th>
            <th className="col-status" scope="col" aria-label="Décision" title="Décision">
              <span className="lbl-s">Déc.</span>
              <span className="lbl-l">Décision</span>
            </th>
          </tr>
        }
      >
        {modules.map((m) => {
          const n = m.note;
          const def = n.decision === "DEF";
          const multi = m.ecues.length > 1;
          const estOuvert = !!ouverts[m.code];
          const titre = titreCoupe(m.titre);
          // Un module à plusieurs matières se déplie pour ses matières ; un
          // module à une seule matière se déplie aussi s'il est DEF, pour
          // montrer le motif et la consigne (jamais coupés dans la colonne Déc.).
          const depliable = multi || def;
          const titreChevron = multi
            ? estOuvert
              ? "Masquer les matières"
              : "Afficher les matières"
            : estOuvert
              ? "Masquer le détail du module"
              : "Afficher le détail du module";
          const onChevronKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              basculer(m.code);
            }
          };
          const chevron = depliable ? (
            <button
              type="button"
              className="mod-chevron-tr"
              aria-label={titreChevron}
              title={titreChevron}
              aria-expanded={estOuvert}
              onClick={(e) => {
                e.stopPropagation();
                basculer(m.code);
              }}
              onKeyDown={onChevronKey}
            >
              {estOuvert ? "▾" : "›"}
            </button>
          ) : null;
          const motifDef = n.motifDefaillant;
          // Bloc sous « DEF » : visible à partir de la tablette seulement ;
          // sur mobile le détail est dans la ligne dépliée du module.
          const defBloc = def ? (
            <span className="mod-def-bloc block text-[0.625rem] leading-tight">
              {motifDef ? <span className="mod-def-motif block">{motifDef}</span> : null}
              {n.consigneDefaillant ? (
                <span className="mod-def-consigne block">{n.consigneDefaillant}</span>
              ) : null}
            </span>
          ) : null;
          const defDetail = def ? (
            <tr key={`${m.code}:detail-def`} className="mod-ecue-row mod-def-row">
              <td colSpan={10} className="mod-def-detail">
                {motifDef ? (
                  <span className="block">
                    <span className="font-semibold">Motif : </span>
                    {motifDef}
                  </span>
                ) : null}
                {n.consigneDefaillant ? (
                  <span className="mod-def-consigne block">{n.consigneDefaillant}</span>
                ) : null}
              </td>
            </tr>
          ) : null;

          // Module à une seule matière : la ligne montre ses notes.
          if (!multi) {
            const ligne = m.ecues[0].ligne;
            const published = ligne.published;
            const clickable = (metric: StatsMetric) =>
              !published || (metric === "cc" ? ligne.cc !== null : metric === "tp" ? ligne.tp !== null : metric === "value" ? ligne.value !== null : metric === "retake" ? ligne.retake !== null : ligne.final !== null);
            const openModule = () => {
              if (clickable("final")) openPopover(ligne.courseCode, "final");
            };
            const onModuleKey = (e: ReactKeyboardEvent<HTMLTableCellElement>) => {
              if (clickable("final") && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                openPopover(ligne.courseCode, "final");
              }
            };
            const cellModule = clickable("final") ? cellClass : "";
            return [
              <tr key={m.code}>
                <td
                  className={`col-module col-code ${cellModule}`}
                  onClick={openModule}
                  role={clickable("final") ? "button" : undefined}
                  tabIndex={clickable("final") ? 0 : undefined}
                  onKeyDown={onModuleKey}
                >
                  <span className="mod-head">
                    <span className="mod-head-txt">
                      <span className="block text-[0.6875rem] font-bold leading-tight text-[#16202b]">
                        {m.codeAffiche}
                      </span>
                      <span className="course-title course-title-m mt-1 block leading-snug text-[#26313d]">
                        {titreCoupe(ligne.courseTitle)}
                      </span>
                    </span>
                    {chevron}
                  </span>
                </td>
                <td
                  className={`col-module col-matiere ${cellModule}`}
                  onClick={openModule}
                  role={clickable("final") ? "button" : undefined}
                  tabIndex={clickable("final") ? 0 : undefined}
                  onKeyDown={onModuleKey}
                >
                  <span className="mod-head">
                    <span className="mod-head-txt">
                      <span className="course-title block leading-snug text-[#26313d]">{titreCoupe(ligne.courseTitle)}</span>
                    </span>
                    {chevron}
                  </span>
                </td>
                {cellulesNotes({
                  cc: ligne.cc,
                  tp: ligne.tp,
                  value: ligne.value,
                  retake: ligne.retake,
                  jury: ligne.jury,
                  finale: ligne.final ?? null,
                  published,
                  codeStat: ligne.courseCode,
                  credits: ligne.credits,
                  clickable,
                })}
                <td className="col-status">
                  <Sigle d={n.decision} />
                  {defBloc}
                </td>
              </tr>,
              ...(def && estOuvert ? [defDetail] : []),
            ];
          }

          // Module à plusieurs matières : ligne du module + ECUE dépliables.
          const publie = m.ecues.every((e) => e.ligne.published);
          const moyenne = (cle: "cc" | "tp" | "value" | "retake" | "jury"): number | null => {
            const vals = m.ecues.map((e) => e.ligne[cle]).filter((v) => v !== null) as number[];
            if (!vals.length || !publie) return null;
            return Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100;
          };
          const clickableModule = (metric: StatsMetric) =>
            metric === "final" ? n.finale !== null : false;
          return [
            <tr key={m.code}>
              <td className="col-module col-code">
                <span className="mod-head">
                  <span className="mod-head-txt">
                    <span className="block text-[0.6875rem] font-bold leading-tight text-[#16202b]">
                      {m.codeAffiche}
                    </span>
                    <span className="course-title course-title-m mt-1 block leading-snug text-[#26313d]">
                      {titre}
                    </span>
                  </span>
                  {chevron}
                </span>
              </td>
              <td className="col-module col-matiere">
                <span className="mod-head">
                  <span className="mod-head-txt">
                    <span className="course-title block leading-snug text-[#26313d]">{titre}</span>
                  </span>
                  {chevron}
                </span>
              </td>
              {cellulesNotes({
                cc: moyenne("cc"),
                tp: moyenne("tp"),
                value: moyenne("value"),
                retake: moyenne("retake"),
                jury: moyenne("jury"),
                finale: n.finale,
                published: publie,
                codeStat: m.code,
                credits: m.credits,
                clickable: clickableModule,
              })}
              <td className="col-status">
                <Sigle d={n.decision} />
                {defBloc}
              </td>
            </tr>,
            ...(estOuvert && defDetail ? [defDetail] : []),
            ...(estOuvert
              ? m.ecues.map((e) => {
                  const l = e.ligne;
                  const det = n.detailEcue.find((x) => x.code === l.courseCode);
                  const published = l.published;
                  const clickableE = (metric: StatsMetric) =>
                    !published ||
                    (metric === "cc" ? l.cc !== null : metric === "tp" ? l.tp !== null : metric === "value" ? l.value !== null : metric === "retake" ? l.retake !== null : l.final !== null);
                  return (
                    <tr key={`${m.code}:${e.codeAffiche}`} className="mod-ecue-row">
                      <td className="col-module col-code mod-ecue-cell">
                        <span className="block text-[0.6875rem] font-bold leading-tight text-[#16202b]">{e.codeAffiche}</span>
                        <span className="course-title course-title-m mt-1 block leading-snug text-[#26313d]">{titreCoupe(l.courseTitle)}</span>
                        <span className="mod-credits-m block text-[0.625rem] leading-tight text-[#5f7083]">Crédits : {l.credits} · coef. {l.coefficient}</span>
                      </td>
                      <td className="col-module col-matiere mod-ecue-cell">
                        <span className="course-title block leading-snug text-[#26313d]">{titreCoupe(l.courseTitle)}</span>
                      </td>
                      {cellulesNotes({
                        cc: l.cc,
                        tp: l.tp,
                        value: l.value,
                        retake: l.retake,
                        jury: l.jury,
                        finale: det?.finale ?? l.final ?? null,
                        published,
                        codeStat: l.courseCode,
                        credits: l.credits,
                        clickable: clickableE,
                      })}
                      <td className="col-status">
                        <Sigle d={det?.decision ?? "..."} />
                      </td>
                    </tr>
                  );
                })
              : []),
          ];
        })}
      </TableScroller>

      <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-3 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="text-[0.75rem] text-[#26313d]">
          Moyenne du semestre :{" "}
          <strong className="text-[0.8125rem] text-[#16202b]">
            {resume.moyenne === null ? "—" : formatNombre(resume.moyenne, 2, separateurDecimal)}
          </strong>{" "}
          / 20
          {resume.aDefaillant ? " (provisoire)" : ""}
        </p>
        <p className="mt-0.5 text-[0.75rem] text-[#5f6b7a]">
          {resume.valides} / {resume.total} modules validés
          {resume.creditsTotal > 0 ? ` · Crédits validés : ${resume.creditsValides} / ${resume.creditsTotal}` : ""}
        </p>
        <p className="mt-1 text-[0.6875rem] leading-snug text-[#6b7b8c]" aria-label="Légende des statuts">
          {decisionsActivees.map((d, i) => (
            <span key={d.sigle}>
              {i > 0 ? " · " : ""}
              <span style={{ color: d.color, fontWeight: 700 }}>{d.sigle}</span> = {d.libelle}
            </span>
          ))}{" "}
          · Ord. = session ordinaire · Rat. = rattrapage
        </p>
      </footer>

      {open && openMetric ? (
        <>
          <div
            className="fixed inset-0 bg-black/10"
            style={{ zIndex: "var(--z-popover-backdrop)" }}
            onClick={() => setOpen(null)}
            aria-hidden="true"
          />
          <div
            className="rounded-xl border border-[#D6DDE6] bg-white p-3 shadow-lg"
            style={{ ...popoverStyle, position: "fixed", zIndex: "var(--z-popover)" }}
            role="dialog"
            aria-label="Statistiques de la promotion"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-semibold uppercase text-[#6b7b8c]">{open.code}</p>
                <h2 className="text-[0.875rem] font-bold text-[#16202b]">{titreModule(open.code)}</h2>
                <p className="mt-0.5 text-[0.6875rem] text-[#5f7083]">
                  Statistiques — {METRIC_LABEL[openMetric]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Fermer"
                className="shrink-0 text-[1.125rem] leading-none text-[#5f7083]"
              >
                ×
              </button>
            </div>

            {loading && !openStats ? (
              <p className="py-4 text-center text-[0.75rem] text-[#5f7083]">Chargement…</p>
            ) : openStats ? (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[0.75rem]">
                <dt className="text-[#5f7083]">Moyenne de la promotion</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.average, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">Plus forte note</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.max, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">Plus faible note</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.min, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">Médiane</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.median, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">1er quartile (Q1)</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.q1, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">3e quartile (Q3)</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.q3, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">Votre note</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : fmt(openStats.studentValue, separateurDecimal)}
                </dd>
                <dt className="text-[#5f7083]">Classement</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0
                    ? "… / …"
                    : openStats.rank !== null
                    ? `${openStats.rank} / ${openStats.count}`
                    : "…"}
                </dd>
                <dt className="text-[#5f7083]">Étudiants notés</dt>
                <dd className="text-right font-semibold text-[#16202b]">
                  {openStats.count === 0 ? "…" : openStats.count}
                </dd>
              </dl>
            ) : (
              <p className="py-4 text-center text-[0.75rem] text-[#5f7083]">
                Statistiques indisponibles.
              </p>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
