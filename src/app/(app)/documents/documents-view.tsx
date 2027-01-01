"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { requestDocumentAction } from "@/app/actions";
import { TableScroller } from "@/components/table-scroller";
import { UiSelect } from "@/components/ui-select";
import { EnTetePilote } from "@/components/en-tete-pilote";
import {
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  type DocumentRow,
} from "@/lib/documents";

// Couleurs des statuts : lettres colorées, sans fond.
const STATUS_COLOR: Record<DocumentRow["status"], string> = {
  EN_ATTENTE: "#92400E",
  DELIVRE: "#166534",
  REFUSE: "#B91C1C",
};

export type YearPeriods = { year: string; semesters: string[]; finished: boolean };

const SELECT_CLASS = "ui-select w-full";
const LABEL_CLASS = "mb-1 block text-[13px] font-semibold text-[#26313d]";

export function DocumentsView({
  program,
  year,
  semester,
  years,
  periods,
  initialRows,
  conventionStageActive = true,
}: {
  program: string;
  year: string;
  semester: string;
  years: string[];
  periods: YearPeriods[];
  initialRows: DocumentRow[];
  conventionStageActive?: boolean;
}) {
  const [rows, setRows] = useState<DocumentRow[]>(initialRows);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [type, setType] = useState("ATTESTATION_INSCRIPTION");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Relevé de notes : semestres de chaque année, puis années entières terminées.
  const semesterOptions = periods.flatMap((p) =>
    p.semesters.map((sem) => ({
      value: `${p.year}|${sem}`,
      label: `Année ${p.year} — semestre ${sem.replace(/^S/, "")}`,
    })),
  );
  const fullYearOptions = periods
    .filter((p) => p.finished)
    .map((p) => ({ value: p.year, label: `Année entière ${p.year}` }));

  // Choix de période : vide = première période proposée.
  const [periodChoice, setPeriodChoice] = useState("");
  const periodValue = periodChoice || (semesterOptions[0]?.value ?? "");
  const [attestYear, setAttestYear] = useState(years[0] ?? year);
  const [stageStart, setStageStart] = useState("");
  const [stageEnd, setStageEnd] = useState("");

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => setVisible(true), 10);
      return () => clearTimeout(t);
    }
  }, [open]);

  const openPopup = () => {
    setError(null);
    setOpen(true);
  };

  const closePopup = () => {
    setVisible(false);
    setTimeout(() => {
      setOpen(false);
      setError(null);
    }, 280);
  };

  const pending = rows.filter((r) => r.status === "EN_ATTENTE").length;

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    // Les valeurs sont lues dans le formulaire lui-même : aucune désynchronisation.
    const data = new FormData(e.currentTarget);
    const formType = String(data.get("type") ?? type);
    const period = String(data.get("period") ?? "");

    const fd = new FormData();
    fd.set("type", formType);

    if (formType === "RELEVE_NOTES") {
      // « 2026/2027|S3 » : un semestre · « 2025/2026 » : l'année entière.
      if (period.includes("|")) {
        const [y, sem] = period.split("|");
        fd.set("academicYear", y);
        fd.set("scope", "SEMESTRE");
        fd.set("semesterCode", sem);
      } else if (period) {
        fd.set("academicYear", period);
        fd.set("scope", "ANNEE");
      } else {
        setError("Choisissez une période.");
        return;
      }
    } else if (formType === "CONVENTION_STAGE") {
      const start = String(data.get("stageStart") ?? "");
      const end = String(data.get("stageEnd") ?? "");
      if (!start || !end) {
        setError("Indiquez le début et la fin du stage.");
        return;
      }
      if (end < start) {
        setError("La fin du stage doit suivre le début.");
        return;
      }
      fd.set("academicYear", year);
      fd.set("stageStart", start);
      fd.set("stageEnd", end);
    } else {
      fd.set("academicYear", String(data.get("attestYear") ?? attestYear));
    }

    setSubmitting(true);
    const res = await requestDocumentAction(fd);
    setSubmitting(false);
    if (!res.success || !res.request) {
      setError(res.error ?? "Erreur lors de la demande.");
      return;
    }
    setRows((prev) => [res.request as DocumentRow, ...prev]);
    closePopup();
  };

  return (
    <div className="page bg-white">
      <EnTetePilote
        title="Documents"
        subtitle={program}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
        right={
          <button
            type="button"
            onClick={openPopup}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-[#1B4F8F] px-3 text-[14px] font-semibold text-white"
            style={{ height: 40, minWidth: 44 }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Demander
          </button>
        }
      />

      <section className="docs-sec mt-1 flex min-h-0 flex-1 flex-col overflow-hidden">
        <TableScroller
          cols={["42%", "0px", "16%", "18%", "24%"]}
          tableClassName="notes-table docs-table"
          ariaLabel="Demandes de documents"
          className="border-y border-[var(--border)] docs-cols"
          style={{ flex: "1 1 auto" }}
          minHeight={112}
          head={
            <tr>
              <th scope="col">Document</th>
              <th scope="col" className="docs-colref">
                <span className="docs-colref-txt">Référence</span>
              </th>
              <th scope="col">Statut</th>
              <th scope="col">Date</th>
              <th scope="col">Action</th>
            </tr>
          }
        >
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="py-6 text-center text-[#5f7083]" style={{ whiteSpace: "normal" }}>
                Aucune demande.
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={{ textAlign: "left", verticalAlign: "middle" }}>
                <span className="doc-name block">{r.name}</span>
                {r.detail ? <span className="doc-detail block">{r.detail}</span> : null}
                <span className={r.motif ? "doc-motif doc-refline-m block" : "doc-ref doc-refline-m block"}>
                  {r.motif ?? r.referenceLine}
                </span>
              </td>
              <td className="docs-colref" style={{ verticalAlign: "middle" }}>
                <span className="doc-ref-d block">{r.referenceLine}</span>
                {r.motif ? <span className="doc-motif block">{r.motif}</span> : null}
              </td>
              <td style={{ verticalAlign: "middle" }}>
                <span className="doc-status" style={{ color: STATUS_COLOR[r.status] }}>
                  {r.statusLabel}
                </span>
              </td>
              <td style={{ verticalAlign: "middle" }}>
                <span className="doc-when block">
                  <span className="doc-legend">{r.dateLegend}</span>{" "}
                  <span className="doc-date">{r.dateShort}</span>
                </span>
              </td>
              <td style={{ verticalAlign: "middle" }}>
                {r.canDownload ? (
                  <span className="inline-flex flex-wrap items-center justify-center gap-1">
                    <Link
                      href={`/documents/lecteur/${r.id}`}
                      aria-label={`Lire ${r.name}, ${r.detail}`}
                      className="doc-pdf relative inline-flex items-center justify-center gap-1 rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-[#1B4F8F] px-1.5 font-semibold text-white"
                      style={{ height: 32, minWidth: 44, fontSize: 12.5 }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                      Lire
                    </Link>
                    <a
                      href={`/api/documents/${r.id}/pdf`}
                      aria-label={`Télécharger ${r.name}, ${r.detail}`}
                      className="doc-pdf relative inline-flex items-center justify-center gap-1 rounded-[8px] border-[1.5px] border-[#1B4F8F] bg-white px-1.5 font-semibold text-[#1B4F8F]"
                      style={{ height: 32, minWidth: 44, fontSize: 12.5 }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      PDF
                    </a>
                  </span>
                ) : (
                  <span aria-label="Pas encore disponible" style={{ color: "#6B7280" }}>
                    —
                  </span>
                )}
              </td>
            </tr>
          ))}
        </TableScroller>
      </section>

      <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="text-[11px] text-[#26313d]">
          Total : <strong className="text-[12px] text-[#16202b]">{rows.length} demande{rows.length > 1 ? "s" : ""}</strong>
          {pending > 0 ? ` • ${pending} en attente` : ""}
        </p>
      </footer>

      {open && (
        <>
          <div
            className={`app-popup-backdrop fixed transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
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
            onClick={closePopup}
            aria-hidden="true"
          />
          <div
            className="app-popup fixed left-0 right-0 mx-auto w-full max-w-[430px] transition-transform duration-[280ms] ease-out"
            data-visible={visible ? "true" : "false"}
            style={{
              zIndex: "var(--z-popup)",
              top: "calc(56px + env(safe-area-inset-top, 0px))",
              transform: visible ? "translateY(0)" : "translateY(-100%)",
            }}
          >
            <div className="app-popup-card app-popup-card-pad rounded-b-[20px] bg-white px-[16px] pb-[14px] pt-[8px] shadow-[0_14px_30px_rgba(27,79,143,0.28)]">
              <div className="flex items-center justify-between">
                <h2 className="text-[20px] font-bold text-[#111827]">Nouvelle demande</h2>
                <button
                  type="button"
                  onClick={closePopup}
                  aria-label="Fermer"
                  className="flex h-[44px] w-[44px] items-center justify-center text-[20px] text-[#4B5563]"
                >
                  ×
                </button>
              </div>

              <form onSubmit={onSubmit} className="mt-2 space-y-3">
                <div>
                  <label htmlFor="doc-type" className={LABEL_CLASS}>
                    Type de document
                  </label>
                  <UiSelect
                    id="doc-type"
                    name="type"
                    value={type}
                    onChange={(v) => {
                      setType(v);
                      setError(null);
                    }}
                    ariaLabel="Type de document"
                    options={DOCUMENT_TYPES.filter(
                      (t) => t !== "CONVENTION_STAGE" || conventionStageActive,
                    ).map((t) => ({ value: t, label: DOCUMENT_TYPE_LABELS[t] }))}
                  />
                </div>

                {type === "RELEVE_NOTES" && (
                  <div>
                    <label htmlFor="doc-period" className={LABEL_CLASS}>
                      Période
                    </label>
                    <UiSelect
                      id="doc-period"
                      name="period"
                      value={periodValue}
                      onChange={(v) => setPeriodChoice(v)}
                      ariaLabel="Période"
                      options={[
                        ...semesterOptions.map((o) => ({ value: o.value, label: o.label })),
                        ...fullYearOptions.map((o) => ({ value: o.value, label: o.label })),
                      ]}
                    />
                  </div>
                )}

                {(type === "ATTESTATION_INSCRIPTION" ||
                  type === "ATTESTATION_SCOLARITE" ||
                  type === "ATTESTATION_REUSSITE") && (
                  <div>
                    <label htmlFor="doc-year" className={LABEL_CLASS}>
                      Année
                    </label>
                    <UiSelect
                      id="doc-year"
                      name="attestYear"
                      value={attestYear}
                      onChange={(v) => setAttestYear(v)}
                      ariaLabel="Année"
                      options={years.map((y) => ({ value: y, label: y }))}
                    />
                  </div>
                )}

                {type === "CONVENTION_STAGE" && (
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1">
                      <label htmlFor="doc-stage-start" className={LABEL_CLASS}>
                        Début du stage
                      </label>
                      <input
                        id="doc-stage-start"
                        name="stageStart"
                        type="date"
                        value={stageStart}
                        onChange={(e) => setStageStart(e.target.value)}
                        required
                        className={SELECT_CLASS}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <label htmlFor="doc-stage-end" className={LABEL_CLASS}>
                        Fin du stage
                      </label>
                      <input
                        id="doc-stage-end"
                        name="stageEnd"
                        type="date"
                        value={stageEnd}
                        min={stageStart || undefined}
                        onChange={(e) => setStageEnd(e.target.value)}
                        required
                        className={SELECT_CLASS}
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <p className="rounded-lg bg-[#FCE8E6] px-3 py-2 text-[13px] text-[#9B221A]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[48px] w-full rounded-[10px] bg-[#1B4F8F] text-[16px] font-semibold text-white disabled:opacity-65"
                >
                  {submitting ? "Envoi…" : "Demander"}
                </button>
              </form>

              <p className="mt-2 text-[13px] text-[#4B5563]">
                L&apos;attestation d&apos;inscription est générée automatiquement pour un
                étudiant inscrit. Les autres demandes sont traitées par la scolarité.
              </p>

              <div className="app-popup-handle mt-3 flex justify-center">
                <span className="h-[4px] w-[40px] rounded-full bg-[#C5CFDC]" />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
