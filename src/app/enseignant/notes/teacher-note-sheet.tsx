"use client";

import { EspacePied } from "@/components/espace-pied";
import Link from "next/link";
import styles from "../emploi-du-temps/teacher-edt.module.css";

import { useEffect, useMemo, useRef, useState } from "react";
import { TableScroller } from "@/components/table-scroller";
import { type DemoEvaluation, DEMO_STUDENTS } from "./demo-data";
import { enregistrerNotesEnseignantAction, soumettreNotesEnseignantAction } from "./actions";
import { buildCsvModel, downloadCsv, downloadCsvBlob, maxCsvSizeBytes, type CsvPreview } from "@/lib/notes-csv";
import {
  describeImport,
  formatTailleFichier,
  messageEnvoiInterrompu,
  messageErreurRapport,
  messageFichierTropGros,
  progressionEnPourcent,
  type ImportPhase,
  type ImportState,
} from "@/lib/notes-import-state";

type SelectedFile = { file: File; name: string; size: number; tooLarge: boolean };

function IconDocument({ className = "" }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function IconCheck({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#16a34a] text-white ${className}`}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </span>
  );
}

function IconAlert() {
  return (
    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
      !
    </span>
  );
}

function IconSpinner() {
  return (
    <span
      className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#cbd5e1] border-t-[var(--brand)]"
      aria-hidden="true"
    />
  );
}

export function TeacherNoteSheet({
  evaluation,
  initialNotes = {},
  initialStatut = "a_saisir",
}: {
  evaluation?: DemoEvaluation;
  initialNotes?: Record<string, number | null>;
  initialStatut?: string;
}) {
  const EVAL = evaluation ?? { code: "MAT3011", course: "Analyse numérique", evaluation: "Contrôle continu", id: "demo-eval-01", session: "Ordinaire", group: "MPI-2", students: 4 };

  const codeFeuille = `${EVAL.code}-CC-2026S1`;

  const [grades, setGrades] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const s of DEMO_STUDENTS) {
      const v = initialNotes[s.number];
      init[s.number] = v != null ? String(v) : "";
    }
    return init;
  });
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [transmitModalOpen, setTransmitModalOpen] = useState(false);
  const [transmitting, setTransmitting] = useState(false);
  const [locked, setLocked] = useState(initialStatut === "soumis");
  const [savedDraft, setSavedDraft] = useState(initialStatut === "enregistre");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Fenêtre « Importer des notes » : tout se passe dans la même fenêtre.
  const [importOpen, setImportOpen] = useState(false);
  const [phase, setPhase] = useState<ImportPhase>("choosing");
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);
  const [progress, setProgress] = useState({ loaded: 0, total: 0, percent: 0 });
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [interrupted, setInterrupted] = useState<{ percent: number; message: string } | null>(null);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [importedNumbers, setImportedNumbers] = useState<Set<string>>(new Set());
  const [importedMessage, setImportedMessage] = useState<string | null>(null);
  const [isMd, setIsMd] = useState(false);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const lastPercentRef = useRef(0);
  const importerButtonRef = useRef<HTMLButtonElement | null>(null);
  const importDialogRef = useRef<HTMLDivElement | null>(null);
  const confirmDialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
    if (xhrRef.current) {
      const xhr = xhrRef.current;
      xhrRef.current = null;
      xhr.abort();
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsMd(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const open = importOpen || confirmReplaceOpen;
    if (!open) return;
    const dialog = importOpen ? importDialogRef.current : confirmDialogRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusableSelector = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const getFocusable = () =>
      dialog ? Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter((el) => !el.hasAttribute("disabled")) : [];
    const focusables = getFocusable();
    if (focusables.length > 0) focusables[0].focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (importOpen) closeImport();
        else setConfirmReplaceOpen(false);
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      const list = getFocusable();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (importOpen) importerButtonRef.current?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importOpen, confirmReplaceOpen]);

  const normalizedQuery = query.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const filteredStudents = useMemo(() => {
    if (!normalizedQuery) return DEMO_STUDENTS;
    return DEMO_STUDENTS.filter((s) => {
      const fullName1 = `${s.lastName} ${s.firstName}`;
      const fullName2 = `${s.firstName} ${s.lastName}`;
      return [s.number, s.lastName, s.firstName, fullName1, fullName2].some((v) =>
        v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").includes(normalizedQuery)
      );
    });
  }, [normalizedQuery]);

  const missing = DEMO_STUDENTS.filter((s) => grades[s.number].trim() === "");
  const invalid = DEMO_STUDENTS.filter((s) => {
    const v = grades[s.number].trim();
    if (v === "") return false;
    if (/^def$/i.test(v)) return false;
    const n = Number(v.replace(",", "."));
    return Number.isNaN(n) || n < 0 || n > 20;
  });

  const openDraftModal = () => {
    setDraftModalOpen(true);
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      setDraftModalOpen(false);
    }, 3000);
  };

  const closeDraftModal = () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
    setDraftModalOpen(false);
  };

  const handleSave = async () => {
    if (locked) return;
    setSaveError(null);
    const res = await enregistrerNotesEnseignantAction(EVAL.id, grades);
    if (!res.ok) {
      setSaveError(res.erreur);
      return;
    }
    setSavedDraft(true);
    openDraftModal();
  };

  const handleSaveClick = async () => {
    if (locked) return;
    if (savedDraft) {
      setSavedDraft(false);
      return;
    }
    await handleSave();
  };

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery("");
    } else {
      setSearchOpen(true);
    }
  };

  const focusFirst = (list: typeof DEMO_STUDENTS) => {
    if (list.length === 0) return;
    const target = list[0].number;
    if (!filteredStudents.some((s) => s.number === target)) {
      setSearchOpen(false);
      setQuery("");
    }
    setTimeout(() => {
      const el = inputRefs.current[target];
      if (el) el.focus();
    }, 0);
  };

  const handleTransmit = async () => {
    if (locked) return;
    setTransmitting(true);
    setSaveError(null);
    const res = await soumettreNotesEnseignantAction(EVAL.id, grades);
    setTransmitting(false);
    setTransmitModalOpen(false);
    if (!res.ok) {
      setSaveError(res.erreur);
      return;
    }
    setSavedDraft(true);
    setLocked(true);
  };

  const showWarnings = savedDraft && (missing.length > 0 || invalid.length > 0);

  // Import helpers
  const abortActiveUpload = () => {
    const xhr = xhrRef.current;
    xhrRef.current = null;
    if (xhr) xhr.abort();
  };

  function clearImport() {
    setPhase("choosing");
    setSelectedFile(null);
    setProgress({ loaded: 0, total: 0, percent: 0 });
    setPreview(null);
    setAnalysisId(null);
    setReportError(null);
    setReportBusy(false);
    setInterrupted(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function closeImport() {
    abortActiveUpload();
    setImportOpen(false);
    clearImport();
  }

  const openImport = () => {
    if (locked) return;
    abortActiveUpload();
    clearImport();
    setImportOpen(true);
  };

  const downloadTemplate = () => {
    const content = buildCsvModel(codeFeuille, DEMO_STUDENTS);
    downloadCsv(`${EVAL.code}_Controle-continu.csv`, content);
  };

  const openFilePicker = () => {
    setPhase("choosing");
    setPreview(null);
    setAnalysisId(null);
    setReportError(null);
    setReportBusy(false);
    setInterrupted(null);
    setProgress({ loaded: 0, total: 0, percent: 0 });
    setSelectedFile(null);
    const input = fileInputRef.current;
    if (input) {
      input.value = "";
      input.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(null);
    setAnalysisId(null);
    setReportError(null);
    setReportBusy(false);
    setInterrupted(null);
    setPhase("choosing");
    setSelectedFile({ file, name: file.name, size: file.size, tooLarge: file.size > maxCsvSizeBytes() });
  };

  const startUpload = () => {
    if (!selectedFile || selectedFile.tooLarge) return;
    const file = selectedFile.file;
    abortActiveUpload();
    setPreview(null);
    setAnalysisId(null);
    setReportError(null);
    setReportBusy(false);
    setInterrupted(null);
    setProgress({ loaded: 0, total: file.size, percent: 0 });
    lastPercentRef.current = 0;
    setPhase("uploading");

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    const form = new FormData();
    form.append("evaluationId", EVAL.id);
    form.append("statut", locked ? "verrouillee" : "brouillon");
    form.append("fichier", file, file.name);

    xhr.upload.onprogress = (ev) => {
      if (xhrRef.current !== xhr || !ev.lengthComputable) return;
      const percent = progressionEnPourcent(ev.loaded, ev.total);
      lastPercentRef.current = percent;
      setProgress({ loaded: ev.loaded, total: ev.total, percent });
    };
    xhr.upload.onload = () => {
      if (xhrRef.current !== xhr) return;
      lastPercentRef.current = 100;
      setProgress({ loaded: 1, total: 1, percent: 100 });
      setPhase("analyzing");
    };
    xhr.onload = () => {
      if (xhrRef.current !== xhr) return;
      xhrRef.current = null;
      let body: { preview?: CsvPreview; analysisId?: string | null } | null = null;
      try {
        body = JSON.parse(xhr.responseText) as { preview?: CsvPreview; analysisId?: string | null };
      } catch {
        body = null;
      }
      if ((xhr.status === 200 || xhr.status === 422) && body?.preview) {
        setPreview(body.preview);
        setAnalysisId(body.analysisId ?? null);
        setReportError(null);
        setPhase("result");
        return;
      }
      setInterrupted({ percent: 100, message: "L'analyse a échoué. Rien n'a été enregistré." });
      setPhase("interrupted");
    };
    xhr.onerror = () => {
      if (xhrRef.current !== xhr) return;
      xhrRef.current = null;
      setInterrupted({
        percent: lastPercentRef.current,
        message: messageEnvoiInterrompu(lastPercentRef.current),
      });
      setPhase("interrupted");
    };
    xhr.onabort = () => {
      if (xhrRef.current === xhr) xhrRef.current = null;
    };
    xhr.open("POST", "/api/enseignant/notes/import-analysis");
    xhr.send(form);
  };

  const cancelUpload = () => {
    abortActiveUpload();
    setProgress({ loaded: 0, total: 0, percent: 0 });
    setPhase("choosing");
  };

  const downloadErrorReport = async () => {
    if (!analysisId || reportBusy) return;
    setReportError(null);
    setReportBusy(true);
    try {
      const url = `/api/enseignant/notes/${encodeURIComponent(EVAL.id)}/import-analysis/${encodeURIComponent(analysisId)}/errors.csv`;
      const res = await fetch(url, { method: "GET", credentials: "same-origin", cache: "no-store" });
      if (!res.ok) {
        setReportError(messageErreurRapport(res.status));
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] ?? `${EVAL.code}_Controle-continu_erreurs.csv`;
      downloadCsvBlob(filename, blob);
    } catch {
      setReportError(messageErreurRapport(null));
    } finally {
      setReportBusy(false);
    }
  };

  const affectedExisting = useMemo(() => {
    if (!preview) return [];
    const readySet = new Set(preview.ready.map((r) => r.matricule.toLowerCase()));
    return DEMO_STUDENTS.filter((s) => readySet.has(s.number.toLowerCase()) && grades[s.number].trim() !== "");
  }, [preview, grades]);

  const applyNotes = () => {
    if (!preview) return;
    setGrades((g) => {
      const next = { ...g };
      for (const r of preview.ready) {
        const student = DEMO_STUDENTS.find((s) => s.number.toLowerCase() === r.matricule.toLowerCase());
        if (student) next[student.number] = r.note;
      }
      return next;
    });
    setImportedNumbers(new Set(preview.ready.map((r) => {
      const student = DEMO_STUDENTS.find((s) => s.number.toLowerCase() === r.matricule.toLowerCase());
      return student ? student.number : r.matricule;
    })));
    setImportedMessage(`${preview.ready.length} note${preview.ready.length > 1 ? "s" : ""} importée${preview.ready.length > 1 ? "s" : ""}. Vérifiez-les puis enregistrez. Rien n'est transmis.`);
  };

  const fillSheet = () => {
    if (!preview || preview.ready.length === 0) return;
    if (affectedExisting.length > 0) {
      setImportOpen(false);
      setConfirmReplaceOpen(true);
      return;
    }
    applyNotes();
    setImportOpen(false);
    clearImport();
  };

  const cancelReplace = () => {
    setConfirmReplaceOpen(false);
    clearImport();
  };

  const confirmReplace = () => {
    applyNotes();
    setConfirmReplaceOpen(false);
    clearImport();
  };

  const importState: ImportState = {
    phase,
    fileName: selectedFile?.name ?? null,
    fileSize: selectedFile?.size ?? 0,
    tooLarge: selectedFile?.tooLarge ?? false,
    progress,
    preview,
    interrupted,
    analysisId,
  };
  const desc = describeImport(importState, codeFeuille);

  const handlePrimary = () => {
    if (desc.primary.disabled) return;
    if (desc.primary.action === "verify" || desc.primary.action === "retry") startUpload();
    else if (desc.primary.action === "fill") fillSheet();
    else if (desc.primary.action === "download-template") downloadTemplate();
    else if (desc.primary.action === "cancel-upload") cancelUpload();
    else if (desc.primary.action === "change-file") openFilePicker();
  };

  const handleSecondary = () => {
    if (!desc.secondary) return;
    if (desc.secondary.action === "close") closeImport();
    else if (desc.secondary.action === "cancel-upload") cancelUpload();
    else if (desc.secondary.action === "change-file") openFilePicker();
    else if (desc.secondary.action === "fill") fillSheet();
  };

  const cardBase = "rounded-lg border px-3 py-3";
  const cardNeutral = `${cardBase} border-[#dbe4ef] bg-[#f1f5fa]`;
  const cardDanger = `${cardBase} border-red-200 bg-[#fef4f3]`;

  const renderFileCard = () => {
    if (!desc.fileName) return null;

    if (desc.card === "result" || desc.card === "rejected") {
      return (
        <div className={`rounded-xl border px-4 py-4 ${desc.redCard ? "border-red-200 bg-[#fef4f3]" : "border-[#dbe4ef] bg-[#f1f5fa]"}`}>
          <div className="flex items-start gap-3">
            <IconDocument className="mt-0.5 shrink-0 text-[#1c5fa8]" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold text-[#26313d]">{desc.fileName}</p>
              <p className="mt-0.5 text-xs text-[#68798b]">{desc.fileMeta}</p>
              {desc.card === "rejected" ? (
                <>
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-red-600">
                    <IconAlert /> Fichier non accepté
                  </p>
                  {desc.summary.reason?.kind === "other-sheet" ? (
                    <p className="mt-2 text-sm leading-relaxed text-[#26313d]">
                      Ce fichier est celui d'une autre feuille. Il porte le code{" "}
                      <strong>{desc.summary.reason.fileCode}</strong>. Cette feuille est{" "}
                      <strong>{desc.summary.reason.sheetCode}</strong>.
                    </p>
                  ) : (
                    <p className="mt-2 text-sm leading-relaxed text-[#26313d]">{desc.summary.reason?.text}</p>
                  )}
                </>
              ) : (
                <>
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#16a34a]">
                    <IconCheck /> {desc.statusLine}
                  </p>
                  {desc.summary.headline && (
                    <p className="mt-2 break-words text-sm font-bold text-[#26313d]">{desc.summary.headline}</p>
                  )}
                  {desc.summary.unchanged && (
                    <p className="mt-0.5 text-xs text-[#68798b]">{desc.summary.unchanged}</p>
                  )}
                  {desc.summary.emptyPhrase && (
                    <p className="mt-1 text-xs text-[#68798b]">{desc.summary.emptyPhrase}</p>
                  )}
                  {desc.summary.problemsDisplay === "list" && desc.summary.rejectedList.length > 0 && (
                    <>
                      <div
                        className="mt-3 max-h-[150px] overflow-y-auto border-t border-[#dbe4ef]"
                        aria-label="Lignes refusées"
                      >
                        {desc.summary.rejectedList.map((r, i) => (
                          <div key={`${r.line}-${i}`} className="border-b border-[#e2e8f0] py-2.5 last:border-b-0">
                            <p className="break-words text-[13px] font-bold text-[#26313d]">
                              Ligne {r.line} · {r.matricule}
                            </p>
                            <p className="mt-0.5 break-words text-[13px] text-red-600">{r.reason}</p>
                          </div>
                        ))}
                      </div>
                      {desc.summary.rejectedPhrase && (
                        <p className="mt-2 text-xs text-[#68798b]">{desc.summary.rejectedPhrase}</p>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
          {desc.card === "result" && desc.summary.problemsDisplay === "generic" && (
            <>
              <div className="mt-3 rounded-lg border border-red-200 bg-[#fef4f3] px-3 py-3">
                <p className="text-sm font-bold text-red-700">Votre fichier comporte plusieurs problèmes.</p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#26313d]">
                  Trop de lignes sont refusées pour les afficher toutes. Corrigez le fichier, puis importez-le à nouveau.
                </p>
              </div>
              {desc.showDownloadReport && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={downloadErrorReport}
                    disabled={reportBusy}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#cfd8e3] bg-white px-3 py-2 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand)]/5 disabled:opacity-60"
                  >
                    <svg className="shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span className="min-w-0 text-center leading-snug">Télécharger le rapport des erreurs (.csv)</span>
                  </button>
                  {reportError && (
                    <p className="mt-2 break-words text-xs text-red-600" role="alert">
                      {reportError}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      );
    }

    if (desc.card === "uploading") {
      return (
        <div className={cardNeutral}>
          <div className="flex items-start gap-3">
            <IconDocument className="mt-0.5 shrink-0 text-[#1c5fa8]" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold text-[#26313d]">{desc.fileName}</p>
              <p className="mt-0.5 text-xs text-[#68798b]">{desc.fileMeta}</p>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#d7e2ef]"
                role="progressbar"
                aria-label="Progression de l'envoi"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={desc.progressPercent ?? 0}
              >
                <div
                  className="h-full rounded-full bg-[var(--brand)] transition-[width] duration-150"
                  style={{ width: `${desc.progressPercent ?? 0}%` }}
                />
              </div>
            </div>
            {desc.showCancelInCard && (
              <button
                type="button"
                onClick={cancelUpload}
                aria-label="Annuler l'envoi"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#68798b] hover:bg-white"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>
      );
    }

    if (desc.card === "analyzing") {
      return (
        <div className={cardNeutral}>
          <div className="flex items-start gap-3">
            <IconDocument className="mt-0.5 shrink-0 text-[#1c5fa8]" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold text-[#26313d]">{desc.fileName}</p>
              <p className="mt-0.5 text-xs text-[#68798b]">{desc.fileMeta}</p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[#16a34a]" />
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#16a34a]">
                <IconCheck /> Envoi terminé
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-[var(--brand)]">
                <IconSpinner /> Analyse du fichier en cours…
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (desc.card === "interrupted") {
      return (
        <div className={cardDanger}>
          <div className="flex items-start gap-3">
            <IconDocument className="mt-0.5 shrink-0 text-[#1c5fa8]" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold text-[#26313d]">{desc.fileName}</p>
              <p className="mt-1 text-xs leading-relaxed text-red-600">{desc.interruptedMessage}</p>
            </div>
          </div>
        </div>
      );
    }

    // chosen / too-large
    return (
      <div className={desc.card === "too-large" ? cardDanger : cardNeutral}>
        <div className="flex items-start gap-3">
          <IconDocument className="mt-0.5 shrink-0 text-[#1c5fa8]" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-bold text-[#26313d]">{desc.fileName}</p>
            <p className="mt-0.5 text-xs text-[#68798b]">{desc.fileMeta}</p>
            {desc.tooLargeMessage && (
              <p className="mt-1 text-xs leading-relaxed text-red-600">{desc.tooLargeMessage}</p>
            )}
          </div>
          {desc.showChangeInCard && (
            <button
              type="button"
              onClick={openFilePicker}
              className="shrink-0 text-sm font-semibold text-[var(--brand)]"
            >
              Changer
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <Link href="/enseignant/notes" className={styles.backLink}>
              ← Mes feuilles de notes
            </Link>
            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">
              Feuille de notes
            </h1>
            <p className="muted text-[12px] leading-snug sm:text-[13px]">
              {EVAL.code} · {EVAL.course} · {EVAL.evaluation}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center md:flex">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nom ou matricule"
                aria-label="Rechercher un étudiant par matricule, nom ou prénom"
                className="lg-input !h-9 !w-[220px] !text-[16px]"
              />
            </div>
            <button
              type="button"
              onClick={toggleSearch}
              aria-label="Rechercher un étudiant"
              aria-expanded={searchOpen}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10 md:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
            <button
              type="button"
              onClick={openImport}
              ref={importerButtonRef}
              disabled={locked}
              aria-label="Importer des notes"
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#e8f1fd] px-2.5 text-[12px] font-semibold text-[#1c3552] hover:bg-[#dbe8fb] disabled:cursor-not-allowed disabled:bg-[#eef1f5] disabled:text-[#9aa7b5]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
              <span className="hidden sm:inline">Importer des notes</span>
              <span className="sm:hidden">Importer</span>
            </button>
          </div>
        </div>
        {searchOpen && (
          <div className="mt-2 flex items-center gap-2 md:hidden">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom ou matricule"
              aria-label="Rechercher un étudiant par matricule, nom ou prénom"
              className="lg-input !h-9 !text-[16px]"
              autoFocus
            />
            <button
              type="button"
              onClick={() => { setSearchOpen(false); setQuery(""); }}
              aria-label="Fermer la recherche"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10"
            >
              ×
            </button>
          </div>
        )}
      </header>

      {saveError && (
        <p role="alert" className="mx-4 mt-3 rounded-[6px] bg-[#fdecea] px-4 py-2.5 text-sm font-medium text-[#c62828] sm:mx-6">
          {saveError}
        </p>
      )}

      <TableScroller
            cols={isMd
              ? ["calc(13ch + 36px)", "calc((100% - (13ch + 36px) - 120px) / 2)", "calc((100% - (13ch + 36px) - 120px) / 2)", "120px"]
              : ["calc(13ch + 20px)", "calc((100% - (13ch + 20px) - 76px) / 2)", "calc((100% - (13ch + 20px) - 76px) / 2)", "76px"]}
            ariaLabel="Feuille de notes"
            tableClassName="notes-table note-sheet"
            className="flex-1 min-h-0 border-b border-[var(--border)]"
            head={
              <tr>
                <th scope="col" style={{ paddingLeft: isMd ? "24px" : "12px", paddingRight: isMd ? "12px" : "8px" }}>Matricule</th>
                <th scope="col" className="col-module">Nom</th>
                <th scope="col" className="col-module">Prénom</th>
                <th scope="col" style={{ paddingLeft: "6px", paddingRight: isMd ? "24px" : "8px" }}>Note</th>
              </tr>
            }
          >
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center text-sm text-[#6b7b8c] py-4">
                  Aucun étudiant trouvé.
                </td>
              </tr>
            ) : filteredStudents.map((student) => {
              const v = grades[student.number].trim();
              const isMissing = v === "";
              const isInvalid = !isMissing && !/^def$/i.test(v) && (Number.isNaN(Number(v.replace(",", "."))) || Number(v.replace(",", ".")) < 0 || Number(v.replace(",", ".")) > 20);
              let borderClass = "border-[var(--border)]";
              if (!locked && savedDraft) {
                if (isInvalid) borderClass = "border-red-500";
                else if (isMissing) borderClass = "border-amber-500";
              }
              const imported = importedNumbers.has(student.number);
              return (
                <tr key={student.number} style={{ height: 46 }}>
                  <td className="text-center text-xs" style={{ whiteSpace: "nowrap", minWidth: "13ch", paddingTop: 4, paddingBottom: 4, paddingLeft: isMd ? "24px" : "12px", paddingRight: isMd ? "12px" : "8px", boxSizing: "border-box" }}>{student.number}</td>
                  <td className="col-module" style={{ whiteSpace: "normal", hyphens: "auto", overflowWrap: "break-word", wordBreak: "normal", paddingTop: 4, paddingBottom: 4 }}>{student.lastName}</td>
                  <td className="col-module" style={{ whiteSpace: "normal", hyphens: "auto", overflowWrap: "break-word", wordBreak: "normal", paddingTop: 4, paddingBottom: 4 }}>{student.firstName}</td>
                  <td className="text-center" style={{ paddingTop: 4, paddingBottom: 4, paddingLeft: "6px", paddingRight: isMd ? "24px" : "8px" }}>
                    <input
                      ref={(el) => { inputRefs.current[student.number] = el; }}
                      type="text"
                      inputMode="decimal"
                      disabled={locked}
                      readOnly={savedDraft}
                      value={grades[student.number]}
                      onChange={(e) =>
                        setGrades((g) => ({ ...g, [student.number]: e.target.value }))
                      }
                      className={`h-9 w-full min-w-[60px] rounded border ${borderClass} px-1.5 py-0.5 text-center text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand)] read-only:bg-[#f0f4f8] disabled:bg-[#f0f4f8] disabled:text-[#9aa7b5] ${imported ? "bg-[#dbeafe] text-[#1c3552]" : ""}`}
                      aria-label={`Note de ${student.lastName} ${student.firstName}`}
                    />
                  </td>
                </tr>
              );
            })}
          </TableScroller>

      <div className="border-t border-[var(--border)] bg-white px-4 py-2 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            {importedMessage && (
              <div className="mb-1 flex w-full max-w-[520px] items-center gap-2 rounded-lg bg-[#1e293b] px-3 py-1.5 text-white shadow">
                <span className="text-green-400">✓</span>
                <p className="text-[12px] font-semibold leading-snug">{importedMessage}</p>
              </div>
            )}
            {locked ? (
              <p className="text-center text-[13px] font-semibold text-[#1c3552] md:text-left">
                🔒 Notes transmises. Saisie verrouillée, en attente de validation.
              </p>
            ) : showWarnings ? (
              <div className="space-y-0.5 text-center text-[12px] font-semibold md:text-left">
                {invalid.length > 0 && (
                  <button
                    type="button"
                    onClick={() => focusFirst(invalid)}
                    className="block w-full text-red-700 md:w-auto"
                  >
                    ⛔ {invalid.length} note{invalid.length > 1 ? "s" : ""} invalide{invalid.length > 1 ? "s" : ""} · La note doit être entre 0 et 20.
                  </button>
                )}
                {missing.length > 0 && (
                  <button
                    type="button"
                    onClick={() => focusFirst(missing)}
                    className="block w-full text-amber-800 md:w-auto"
                  >
                    ⚠ {missing.length} note{missing.length > 1 ? "s" : ""} manquante{missing.length > 1 ? "s" : ""} · Complétez-les pour transmettre.
                  </button>
                )}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={locked}
              className="h-8 flex-1 rounded-lg border border-[var(--border)] bg-white px-3 text-[12px] font-semibold text-[#1c3552] hover:bg-[#f0f4f8] disabled:cursor-not-allowed disabled:border-[#cbd5e1] disabled:bg-[#eef1f5] disabled:text-[#9aa7b5] md:flex-none md:min-w-[110px]"
            >
              {savedDraft ? "Modifier" : "Enregistrer"}
            </button>
            <button
              type="button"
              onClick={() => setTransmitModalOpen(true)}
              disabled={locked || missing.length > 0 || invalid.length > 0 || !savedDraft}
              className="h-8 flex-1 rounded-lg bg-[#1c3552] px-3 text-[12px] font-semibold text-white hover:bg-[#162a40] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-white md:flex-none md:min-w-[110px]"
            >
              Transmettre
            </button>
          </div>
        </div>
      </div>

      <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] leading-tight text-[#6b7b8c]">
          <EspacePied espace="enseignant" />
        </p>
      </footer>

      {/* Fenêtre « Importer des notes » */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-0 md:items-center md:px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-title"
        >
          <div
            ref={importDialogRef}
            className="max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-lg md:max-w-[520px] md:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="import-title" className="text-lg font-bold text-[#1c3552]">Importer des notes</h2>
                <p className="mt-1 text-sm text-[#68798b]">{EVAL.code} · {EVAL.evaluation}</p>
              </div>
              <button
                type="button"
                onClick={closeImport}
                aria-label="Fermer"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#68798b] hover:bg-[#f0f4f8]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {desc.showSteps && (
              <div className="mt-4 space-y-4">
                <div className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-bold text-white">1</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#26313d]">Téléchargez le modèle</p>
                    <p className="mt-1 text-xs text-[#68798b]">Il contient déjà vos {DEMO_STUDENTS.length} étudiants. Remplissez seulement la colonne « note ».</p>
                    <button
                      type="button"
                      onClick={downloadTemplate}
                      className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#cfd8e3] bg-white px-3 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand)]/5"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <polyline points="19 12 12 19 5 12" />
                      </svg>
                      Télécharger le modèle (.csv)
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-bold text-white">2</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#26313d]">Importez le fichier rempli</p>
                    {!selectedFile && (
                      <button
                        type="button"
                        onClick={openFilePicker}
                        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#cfd8e3] bg-white px-3 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand)]/5"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <line x1="12" y1="19" x2="12" y2="5" />
                          <polyline points="5 12 12 5 19 12" />
                        </svg>
                        Importer le fichier rempli
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      aria-label="Choisir un fichier CSV"
                      onChange={handleFileChange}
                    />
                    {selectedFile && <div className="mt-2">{renderFileCard()}</div>}
                  </div>
                </div>
              </div>
            )}

            {!desc.showSteps && <div className="mt-4">{renderFileCard()}</div>}

            <div className="mt-5 flex flex-col gap-2 md:flex-row md:items-center md:justify-end">
              <button
                type="button"
                onClick={handlePrimary}
                disabled={desc.primary.disabled}
                className={`order-1 min-h-11 w-full rounded-lg px-4 text-sm font-semibold md:order-2 md:w-auto ${
                  desc.primary.disabled
                    ? "cursor-not-allowed bg-[#94a3b3] text-white"
                    : "bg-[#1c3552] text-white hover:bg-[#162a40]"
                }`}
              >
                {desc.primary.label}
              </button>
              {desc.secondary && (
                <button
                  type="button"
                  onClick={handleSecondary}
                  className={`order-2 w-full rounded-lg px-4 text-sm font-semibold text-[var(--brand)] md:order-1 md:w-auto ${
                    desc.secondary.action === "fill"
                      ? "flex min-h-12 items-center justify-center border border-[var(--border)] bg-white hover:bg-[#f0f4f8] md:min-h-11"
                      : "min-h-11 hover:bg-[#f0f4f8] md:border md:border-[var(--border)] md:bg-white"
                  }`}
                >
                  {desc.secondary.label}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Transmit modal */}
      {transmitModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
            <h2 className="text-lg font-bold text-[#1c3552]">Transmettre les notes ?</h2>
            <p className="mt-1 text-sm text-[#68798b]">
              {EVAL.code} · {EVAL.evaluation} · {DEMO_STUDENTS.length} étudiants
            </p>
            <p className="mt-3 text-sm text-[#26313d]">
              Après transmission, la saisie est verrouillée. La plateforme valide
              les notes, puis les publie. Les étudiants ne voient rien avant la
              publication.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTransmitModalOpen(false)}
                disabled={transmitting}
                className="min-h-11 rounded-lg border border-[var(--border)] bg-white px-3 text-sm font-semibold text-[#1c3552] disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleTransmit}
                disabled={transmitting}
                className="min-h-11 rounded-lg bg-[#1c3552] px-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {transmitting ? "Envoi…" : "Transmettre"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draft modal */}
      {draftModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={closeDraftModal}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
            <h2 className="text-lg font-bold text-[#1c3552]">✓ Brouillon enregistré</h2>
            <p className="mt-3 text-sm text-[#26313d]">Vous pouvez encore le modifier.</p>
          </div>
        </div>
      )}

      {/* Replace confirmation modal */}
      {confirmReplaceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 md:px-6" role="dialog" aria-modal="true">
          <div ref={confirmDialogRef} className="w-full max-w-[430px] rounded-lg bg-white p-5 shadow-lg md:max-w-[520px]">
            <h2 className="text-lg font-bold text-[#1c3552]">Remplacer les notes saisies ?</h2>
            <p className="mt-3 text-sm text-[#26313d]">
              {affectedExisting.length} note{affectedExisting.length > 1 ? "s" : ""} déjà saisie{affectedExisting.length > 1 ? "s" : ""} dans cette feuille sera{affectedExisting.length > 1 ? "ont" : ""} remplacée{affectedExisting.length > 1 ? "s" : ""} par celles du fichier : {affectedExisting.map((s) => `${s.lastName} ${s.firstName}`).join(" et ")}.
            </p>
            <div className="mt-4 flex flex-col gap-3 md:flex-row md:justify-end">
              <button
                type="button"
                onClick={cancelReplace}
                className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-white px-3 text-sm font-semibold text-[#1c3552] md:w-auto"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmReplace}
                className="min-h-11 w-full rounded-lg bg-[#1c3552] px-3 text-sm font-semibold text-white md:w-auto"
              >
                Remplacer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
