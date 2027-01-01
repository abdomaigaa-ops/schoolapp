"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ActionMenu, type SupportMenuItem } from "@/features/support-cours/components/action-menu";
import { DeleteDialog, InfoDialog, ItemNameDialog, ModalShell } from "@/features/support-cours/components/dialogs";
import { IconeDossier } from "@/features/support-cours/components/icone-dossier";
import { IconeFichier } from "@/features/support-cours/components/icone-fichier";
import {
  SUPPORT_HINT_DESKTOP,
  SUPPORT_HINT_TOUCH,
  accordElement,
  formatTailleFichier,
} from "@/features/support-cours/domain/rules";
import { UiSelect } from "@/components/ui-select";
import type {
  EncadrementDocumentView,
  EncadrementDocumentsView,
  EncadrementDossierView,
} from "@/features/encadrement/domain/types";

type ApiResult = { ok: true; data: unknown } | { ok: false; status: number; message: string };

async function callApi(url: string, init: RequestInit): Promise<ApiResult> {
  try {
    const headers = new Headers(init.headers);
    if (typeof init.body === "string") headers.set("Content-Type", "application/json");
    const res = await fetch(url, { ...init, headers, cache: "no-store" });
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      // Corps vide ou non JSON.
    }
    if (res.ok) return { ok: true, data };
    const obj = data as { erreur?: { message?: unknown }; detail?: unknown } | null;
    const message =
      typeof obj?.erreur?.message === "string"
        ? obj.erreur.message
        : typeof obj?.detail === "string"
          ? obj.detail
          : "L'opération n'a pas pu être terminée. Réessayez.";
    return { ok: false, status: res.status, message };
  } catch {
    return { ok: false, status: 0, message: "La connexion a été perdue. Réessayez." };
  }
}

type MenuState = { x: number; y: number; label: string; items: SupportMenuItem[] };
type FolderDialogState = { mode: "create" | "rename"; itemId?: string; initialName?: string };
type DeleteTarget = { kind: "FOLDER" | "FILE"; id: string; name: string; count?: number };
type UploadTarget = {
  dossierId: string | null;
  documentId?: string | null;
  docNom?: string | null;
  destination: string;
};

function MenuPoints() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}

function BoutonAction({
  children,
  onClick,
  danger = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-2.5 text-[12px] font-semibold hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89] ${
        danger ? "text-[#B42318]" : "text-[#1B4B89]"
      }`}
    >
      {children}
    </button>
  );
}

function FolderTile({
  folder,
  onOpen,
  onMenu,
}: {
  folder: EncadrementDossierView;
  onOpen: (folder: EncadrementDossierView) => void;
  onMenu: (folder: EncadrementDossierView, x: number, y: number) => void;
}) {
  const timerRef = useRef<number | null>(null);
  const departRef = useRef<{ x: number; y: number } | null>(null);
  const longPressRef = useRef(false);
  const dernierLongPressRef = useRef(0);

  const effacerTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    departRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <li className="relative w-full max-w-[124px] sm:w-[124px] sm:max-w-none">
      <button
        type="button"
        aria-haspopup={folder.owned ? "menu" : undefined}
        onClick={(event) => {
          if (longPressRef.current) {
            event.preventDefault();
            longPressRef.current = false;
            return;
          }
          onOpen(folder);
        }}
        onPointerDown={(event) => {
          if (!folder.owned || event.pointerType === "mouse" || event.button !== 0) return;
          effacerTimer();
          departRef.current = { x: event.clientX, y: event.clientY };
          longPressRef.current = false;
          timerRef.current = window.setTimeout(() => {
            const depart = departRef.current;
            if (!depart) return;
            longPressRef.current = true;
            dernierLongPressRef.current = Date.now();
            effacerTimer();
            onMenu(folder, depart.x, depart.y);
          }, 520);
        }}
        onPointerMove={(event) => {
          const depart = departRef.current;
          if (!depart) return;
          if (Math.hypot(event.clientX - depart.x, event.clientY - depart.y) > 10) effacerTimer();
        }}
        onPointerUp={effacerTimer}
        onPointerCancel={effacerTimer}
        onPointerLeave={effacerTimer}
        onContextMenu={(event) => {
          if (!folder.owned) return;
          event.preventDefault();
          if (Date.now() - dernierLongPressRef.current < 800) return;
          onMenu(folder, event.clientX, event.clientY);
        }}
        onKeyDown={(event) => {
          if (!folder.owned) return;
          if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
            event.preventDefault();
            const rect = event.currentTarget.getBoundingClientRect();
            onMenu(folder, rect.left + rect.width / 2, rect.bottom);
          }
        }}
        className="group flex w-full touch-manipulation select-none flex-col items-center gap-1.5 rounded-[12px] text-center outline-none focus-visible:ring-2 focus-visible:ring-[#1B4B89] focus-visible:ring-offset-2"
      >
        <span className="flex h-[94px] w-full items-center justify-center rounded-[10px] border border-[#b9c6d8] bg-white px-2 transition-colors group-hover:border-[#8fa8c4] group-hover:bg-[#f8fbff]">
          <IconeDossier rempli={folder.nombre_documents > 0} />
        </span>
        <span className="w-full break-words text-center text-[13px] font-bold leading-tight text-[#16202b]">
          {folder.nom}
        </span>
        <span className="w-full text-center text-[12px] leading-tight text-[#5f7083]">
          {accordElement(folder.nombre_documents)}
        </span>
      </button>
      {folder.owned && (
        <button
          type="button"
          aria-label={`Actions pour ${folder.nom}`}
          aria-haspopup="menu"
          onClick={(event) => {
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            onMenu(folder, Math.max(8, rect.right - 220), rect.bottom + 4);
          }}
          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-end pr-1.5 rounded-lg text-[#26313d] hover:bg-[#EEF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89]"
        >
          <MenuPoints />
        </button>
      )}
    </li>
  );
}

function FileRow({
  doc,
  onMenu,
  onRename,
  onDelete,
  onNouvelleVersion,
}: {
  doc: EncadrementDocumentView;
  onMenu: (doc: EncadrementDocumentView, x: number, y: number) => void;
  onRename: (doc: EncadrementDocumentView) => void;
  onDelete: (doc: EncadrementDocumentView) => void;
  onNouvelleVersion: (doc: EncadrementDocumentView) => void;
}) {
  const nomFichier =
    doc.versions[0]?.nom_fichier || `${doc.nom}.${(doc.type || "fichier").toLowerCase()}`;
  const lecteurUrl = `/doctorant/ma-these/documents/lecteur/${encodeURIComponent(doc.id)}`;
  const telechargerUrl = `/api/doctorant/encadrement/documents/${encodeURIComponent(doc.id)}/fichier`;
  return (
    <li className="border-b border-[#e3e8ef] bg-white">
      <div className="flex items-center gap-3 px-4 py-2 md:px-8">
      <IconeFichier nom={nomFichier} />
      <div className="min-w-0 flex-1">
        <Link
          href={lecteurUrl}
          className="block rounded break-words text-[15px] font-bold leading-tight text-[#16202b] hover:text-[#1B4B89] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          {doc.nom}
        </Link>
        <p className="mt-0.5 break-words text-[13px] text-[#5f7083]">
          {doc.date_label} · v{doc.version_courante} · {doc.statut_label}
        </p>
      </div>

      <div className="hidden shrink-0 items-center gap-2 md:flex">
        <a
          href={lecteurUrl}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#1B4B89] px-2.5 text-[12px] font-semibold text-white hover:bg-[#163d70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          Ouvrir
        </a>
        <a
          href={telechargerUrl}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-2.5 text-[12px] font-semibold text-[#1B4B89] hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          Télécharger
        </a>
        <BoutonAction onClick={() => onNouvelleVersion(doc)}>Nouvelle version</BoutonAction>
        {doc.owned && (
          <>
            <BoutonAction onClick={() => onRename(doc)}>Renommer</BoutonAction>
            <BoutonAction danger onClick={() => onDelete(doc)}>
              Supprimer
            </BoutonAction>
          </>
        )}
      </div>

      <a
        href={telechargerUrl}
        aria-label={`Télécharger ${doc.nom}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#1B4B89] hover:bg-[#EEF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      </a>

      <button
        type="button"
        aria-label={`Actions pour ${doc.nom}`}
        aria-haspopup="menu"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          onMenu(doc, Math.max(8, rect.right - 220), rect.bottom + 4);
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#26313d] hover:bg-[#EEF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
      >
        <MenuPoints />
      </button>
      </div>
      {doc.commentaires.length > 0 && (
        <details className="px-4 pb-2 md:px-8">
          <summary className="cursor-pointer text-[13px] font-semibold text-[#1B4B89]">
            Observations de l&apos;enseignant ({doc.commentaires.length})
          </summary>
          <ul className="mt-1.5 space-y-1.5">
            {doc.commentaires.map((c) => (
              <li key={c.id} className="rounded-lg border border-[#e3e8ef] bg-[#f8fafc] px-3 py-2">
                <p className="text-[12px] font-semibold text-[#26313d]">
                  {c.auteur} · {c.date_label}
                </p>
                <p className="mt-0.5 break-words whitespace-pre-line text-[13px] leading-snug text-[#26313d]">{c.texte}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function UploadDialog({
  dossiers,
  dossierId,
  documentId = null,
  docNom = null,
  destination,
  onCancel,
  onUploaded,
}: {
  dossiers: { id: string; nom: string }[];
  dossierId: string | null;
  documentId?: string | null;
  docNom?: string | null;
  destination: string;
  onCancel: () => void;
  onUploaded: (dossierId: string) => void;
}) {
  const [cibleId, setCibleId] = useState(dossierId ?? dossiers[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const choisirDossier = !dossierId && !documentId && dossiers.length > 1;
  const cibleNom = dossiers.find((d) => d.id === cibleId)?.nom ?? destination;

  const envoyer = async () => {
    if (busy) return;
    if (!cibleId) {
      setError("Choisissez un dossier de destination.");
      return;
    }
    if (!file) {
      setError("Choisissez un fichier.");
      return;
    }
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("fichier", file, file.name);
    form.append("dossier_id", cibleId);
    form.append("nom", file.name);
    form.append("note_de_version", note.trim());
    if (documentId) form.append("document_id", documentId);
    const res = await callApi("/api/doctorant/encadrement/documents", { method: "POST", body: form });
    if (res.ok) {
      onUploaded(cibleId);
      return;
    }
    setError(res.message);
    setBusy(false);
  };

  return (
    <ModalShell titleId="doctorant-upload-titre" onClose={busy ? () => undefined : onCancel} busy={busy} maxWidthClass="md:max-w-[520px]">
      <h2 id="doctorant-upload-titre" className="text-[1.125rem] font-bold text-[#16202b]">
        {documentId && docNom ? `Nouvelle version — ${docNom}` : "Ajouter un fichier"}
      </h2>
      <div className="mt-3 border-b border-[#e3e8ef] pb-3">
        {choisirDossier ? (
          <>
            <label htmlFor="doctorant-upload-dossier" className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#68798b]">
              Dossier de destination
            </label>
            <UiSelect
              id="doctorant-upload-dossier"
              value={cibleId}
              onChange={(v) => setCibleId(v)}
              ariaLabel="Dossier de destination"
              options={dossiers.map((d) => ({ value: d.id, label: d.nom }))}
            />
          </>
        ) : (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#68798b]">Destination</p>
            <p className="break-words text-sm font-semibold text-[#26313d]">{cibleNom}</p>
          </>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        aria-label="Choisir un fichier"
        accept=".pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg"
        onChange={(event) => {
          const choisi = event.target.files?.[0] ?? null;
          event.target.value = "";
          setFile(choisi);
          setError(null);
        }}
      />
      {!file ? (
        <button
          type="button"
          data-autofocus
          onClick={() => inputRef.current?.click()}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#cfd8e3] bg-white px-4 text-sm font-semibold text-[#1B4B89] hover:bg-[#f5f8fc]"
        >
          Choisir un fichier
        </button>
      ) : (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#dbe4ef] bg-[#EEF1F6] px-3 py-3">
          <IconeFichier nom={file.name} size={40} />
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold text-[#16202b]">{file.name}</p>
            <p className="text-xs text-[#5f7083]">{formatTailleFichier(file.size)}</p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-semibold text-[#1B4B89] hover:bg-white"
          >
            Changer
          </button>
        </div>
      )}

      <div className="mt-3">
        <label htmlFor="doctorant-upload-note" className="mb-1 block text-[13px] font-semibold text-[#26313d]">
          Note de version (facultatif)
        </label>
        <input
          id="doctorant-upload-note"
          type="text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={300}
          placeholder="Ex. : corrections du chapitre 2"
          className="min-h-11 w-full rounded-lg border border-[#cfd8e3] px-3 text-base text-[#16202b] outline-none focus:border-[#1B4B89]"
        />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-[#5f7083]">
        Formats : PDF, DOCX, XLSX, PPTX, PNG ou JPG — 50 Mo max.
      </p>
      {error && (
        <p role="alert" className="mt-3 break-words text-center text-[13px] leading-snug text-[#B42318]">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2 md:flex-row md:justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={() => void envoyer()}
          className="order-1 min-h-12 w-full rounded-lg bg-[#1B4B89] px-4 text-sm font-semibold text-white hover:bg-[#153c70] disabled:opacity-60 md:order-2 md:min-h-11 md:w-auto"
        >
          {busy ? "Envoi…" : documentId ? "Déposer la version" : "Ajouter le fichier"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="order-2 min-h-12 w-full rounded-lg border border-transparent text-sm font-semibold text-[#1B4B89] hover:bg-[#f0f4f8] disabled:opacity-60 md:order-1 md:min-h-11 md:w-auto md:border-[#cfd8e3] md:bg-white md:px-4"
        >
          Annuler
        </button>
      </div>
    </ModalShell>
  );
}

export function DoctorantDocumentsView({
  initialView,
  contexte,
}: {
  initialView: EncadrementDocumentsView;
  contexte: string;
}) {
  const router = useRouter();
  const basePath = "/doctorant/ma-these/documents";

  const [data, setData] = useState(initialView);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [folderDialog, setFolderDialog] = useState<FolderDialogState | null>(null);
  const [upload, setUpload] = useState<UploadTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [infoDialog, setInfoDialog] = useState<{ title: string; message: string } | null>(null);
  const [annonce, setAnnonce] = useState("");

  const dossiers = data.dossiers;
  const dossierId = data.dossier_courant;
  const dossierCourant = dossierId ? dossiers.find((d) => d.id === dossierId) ?? null : null;
  const total = dossierCourant ? dossierCourant.documents.length : dossiers.length;

  const rafraichir = async (cibleId: string | null = dossierId) => {
    const qs = cibleId ? `?dossier=${encodeURIComponent(cibleId)}` : "";
    const res = await callApi(`/api/doctorant/encadrement/documents${qs}`, { method: "GET" });
    if (res.ok) setData(res.data as EncadrementDocumentsView);
  };

  const ouvrirDossier = (folder: EncadrementDossierView) => {
    router.push(`${basePath}?dossier=${encodeURIComponent(folder.id)}`);
  };

  const demanderNouveauDossier = () => setFolderDialog({ mode: "create" });

  const demanderUpload = () => {
    if (dossierCourant) {
      setUpload({ dossierId: dossierCourant.id, destination: dossierCourant.nom });
      return;
    }
    if (dossiers.length === 0) {
      setInfoDialog({
        title: "Aucun dossier",
        message: "Créez d'abord un dossier pour y ajouter un document.",
      });
      return;
    }
    setUpload({
      dossierId: dossiers.length === 1 ? dossiers[0].id : null,
      destination: dossiers[0]?.nom ?? "Dossier",
    });
  };

  const ouvrirMenuDossier = (folder: EncadrementDossierView, x: number, y: number) => {
    const items: SupportMenuItem[] = [{ label: "Ouvrir", onClick: () => ouvrirDossier(folder) }];
    if (folder.owned) {
      items.push({
        label: "Renommer",
        separatorBefore: true,
        onClick: () => setFolderDialog({ mode: "rename", itemId: folder.id, initialName: folder.nom }),
      });
      items.push({
        label: "Supprimer",
        danger: true,
        onClick: () =>
          setDeleteTarget({ kind: "FOLDER", id: folder.id, name: folder.nom, count: folder.nombre_documents }),
      });
    }
    setMenu({ x, y, label: `Actions pour ${folder.nom}`, items });
  };

  const ouvrirMenuFichier = (doc: EncadrementDocumentView, x: number, y: number) => {
    const lecteurUrl = `/doctorant/ma-these/documents/lecteur/${encodeURIComponent(doc.id)}`;
    const items: SupportMenuItem[] = [
      { label: "Ouvrir", href: lecteurUrl },
      {
        label: "Télécharger",
        href: `/api/doctorant/encadrement/documents/${encodeURIComponent(doc.id)}/fichier`,
      },
      {
        label: "Nouvelle version",
        separatorBefore: true,
        onClick: () =>
          setUpload({
            dossierId: doc.dossier_id,
            documentId: doc.id,
            docNom: doc.nom,
            destination: dossierCourant?.nom ?? "Dossier",
          }),
      },
    ];
    if (doc.owned) {
      items.push({
        label: "Renommer",
        separatorBefore: true,
        onClick: () => setFolderDialog({ mode: "rename", itemId: doc.id, initialName: doc.nom }),
      });
      items.push({
        label: "Supprimer",
        danger: true,
        onClick: () => setDeleteTarget({ kind: "FILE", id: doc.id, name: doc.nom }),
      });
    }
    setMenu({ x, y, label: `Actions pour ${doc.nom}`, items });
  };

  const ouvrirMenuCreation = (event: React.MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({
      x: Math.max(8, rect.right - 220),
      y: rect.bottom + 4,
      label: dossierCourant ? "Actions dans ce dossier" : "Actions sur les documents",
      items: [
        { label: "Créer un dossier", onClick: demanderNouveauDossier },
        { label: "Ajouter un fichier", onClick: demanderUpload },
      ],
    });
  };

  const soumettreNom = async (nom: string): Promise<string | null> => {
    const dialogue = folderDialog;
    if (!dialogue) return null;
    let res: ApiResult;
    if (dialogue.mode === "create") {
      res = await callApi("/api/doctorant/encadrement/dossiers", {
        method: "POST",
        body: JSON.stringify({ nom }),
      });
    } else {
      const estDossier = dossiers.some((d) => d.id === dialogue.itemId);
      const url = estDossier
        ? `/api/doctorant/encadrement/dossiers/${encodeURIComponent(dialogue.itemId as string)}`
        : `/api/doctorant/encadrement/documents/${encodeURIComponent(dialogue.itemId as string)}`;
      res = await callApi(url, { method: "PATCH", body: JSON.stringify({ nom }) });
    }
    if (res.ok) {
      setFolderDialog(null);
      setAnnonce(dialogue.mode === "create" ? "Dossier créé." : "Nom enregistré.");
      await rafraichir();
      return null;
    }
    if (res.status === 404) {
      setFolderDialog(null);
      setInfoDialog({ title: "Élément introuvable", message: res.message });
      await rafraichir();
      return null;
    }
    if (res.status === 401) {
      setFolderDialog(null);
      setInfoDialog({ title: "Session expirée", message: res.message });
      return null;
    }
    return res.message;
  };

  const confirmerSuppression = async (): Promise<string | null> => {
    const cible = deleteTarget;
    if (!cible) return null;
    const url =
      cible.kind === "FOLDER"
        ? `/api/doctorant/encadrement/dossiers/${encodeURIComponent(cible.id)}`
        : `/api/doctorant/encadrement/documents/${encodeURIComponent(cible.id)}`;
    const res = await callApi(url, { method: "DELETE" });
    if (res.ok) {
      const etaitCourant = cible.kind === "FOLDER" && cible.id === dossierId;
      setDeleteTarget(null);
      setAnnonce("Élément supprimé.");
      if (etaitCourant) {
        router.push(basePath);
      } else {
        await rafraichir();
      }
      return null;
    }
    if (res.status === 404) {
      setDeleteTarget(null);
      setInfoDialog({ title: "Élément introuvable", message: res.message });
      await rafraichir();
      return null;
    }
    return res.message;
  };

  const messageSuppression = deleteTarget
    ? deleteTarget.kind === "FOLDER"
      ? (deleteTarget.count ?? 0) <= 0
        ? "Le dossier sera supprimé."
        : (deleteTarget.count ?? 0) === 1
          ? "Le dossier et son document seront supprimés."
          : `Le dossier et ses ${deleteTarget.count} documents seront supprimés.`
      : "Le document et ses versions seront supprimés."
    : "";

  const actionsDesktop = (
    <div className="hidden items-center gap-2 md:flex">
      <BoutonAction onClick={demanderNouveauDossier}>Créer un dossier</BoutonAction>
      <BoutonAction onClick={demanderUpload}>Ajouter un fichier</BoutonAction>
    </div>
  );

  const actionsMobile = (
    <button
      type="button"
      aria-label={dossierCourant ? "Actions dans ce dossier" : "Actions sur les documents"}
      aria-haspopup="menu"
      onClick={ouvrirMenuCreation}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#16202b] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
    >
      <MenuPoints />
    </button>
  );

  return (
    <>
      {dossierCourant ? (
        <EnTetePilote
          title={dossierCourant.nom}
          subtitle={`${contexte} · ${accordElement(total)}`}
          backHref={basePath}
          backParent="Documents de la thèse"
        />
      ) : (
        <EnTetePilote
          title="Documents de la thèse"
          backHref="/doctorant/ma-these"
          backParent="Ma thèse"
        />
      )}

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
        {data.dossier_manquant && (
          <div role="alert" className="mx-4 mt-3 rounded-lg border border-[#f2cdc8] bg-[#fef4f3] px-3 py-2 text-sm text-[#9b221a] md:mx-8">
            Ce dossier n&apos;existe plus. Vous êtes revenu à la liste des dossiers.
          </div>
        )}

        {dossierCourant ? (
          <div className="flex items-center justify-between gap-2 bg-[#EEF1F6] px-4 py-2 md:px-8">
            <p className="min-w-0 break-words text-[12px] text-[#26313d]">
              {contexte} · Visible par votre directeur, vos co-encadrants et vous.
            </p>
            {actionsDesktop}
            {actionsMobile}
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3 bg-[#EEF1F6] px-4 py-2 md:px-8">
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-[15px] font-bold leading-tight text-[#16202b] md:text-[16px]">
                {contexte}
              </h2>
              <p className="mt-0.5 break-words text-[12px] text-[#26313d]">
                Visible par votre directeur, vos co-encadrants et vous.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {actionsDesktop}
              {actionsMobile}
            </div>
          </div>
        )}

        {dossierCourant ? (
          dossierCourant.documents.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-[#26313d]">Ce dossier est vide.</p>
              <p className="mt-1 hidden text-sm text-[#5f7083] md:block">
                Utilisez « Ajouter un fichier » pour y déposer un document.
              </p>
              <p className="mt-1 text-sm text-[#5f7083] md:hidden">
                Touchez ⋮ à droite du dossier pour ajouter un fichier.
              </p>
            </div>
          ) : (
            <ul aria-label="Fichiers" className="border-t border-[#e3e8ef]">
              {dossierCourant.documents.map((doc) => (
                <FileRow
                  key={doc.id}
                  doc={doc}
                  onMenu={ouvrirMenuFichier}
                  onRename={(d) => setFolderDialog({ mode: "rename", itemId: d.id, initialName: d.nom })}
                  onDelete={(d) => setDeleteTarget({ kind: "FILE", id: d.id, name: d.nom })}
                  onNouvelleVersion={(d) =>
                    setUpload({
                      dossierId: d.dossier_id,
                      documentId: d.id,
                      docNom: d.nom,
                      destination: dossierCourant.nom,
                    })
                  }
                />
              ))}
            </ul>
          )
        ) : dossiers.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#26313d]">Aucun dossier</p>
            <p className="mt-1 text-sm text-[#5f7083] md:hidden">
              Touchez ⋮ à droite pour créer un dossier.
            </p>
            <p className="mt-1 hidden text-sm text-[#5f7083] md:block">
              Utilisez « Créer un dossier » ou « Ajouter un fichier ».
            </p>
          </div>
        ) : (
          <>
            <ul aria-label="Dossiers" className="grid grid-cols-3 justify-items-center gap-x-3 gap-y-4 px-4 pb-2 pt-3 sm:flex sm:flex-wrap sm:items-start sm:justify-center md:px-8">
              {dossiers.map((dossier) => (
                <FolderTile
                  key={dossier.id}
                  folder={dossier}
                  onOpen={ouvrirDossier}
                  onMenu={ouvrirMenuDossier}
                />
              ))}
            </ul>
            <p className="px-4 pb-3 pt-1 text-center text-[12px] leading-snug text-[#4b5c70] md:px-8">
              <span className="md:hidden">{SUPPORT_HINT_TOUCH}</span>
              <span className="hidden md:inline">{SUPPORT_HINT_DESKTOP}</span>
            </p>
          </>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {annonce}
      </p>

      {menu && (
        <ActionMenu
          x={menu.x}
          y={menu.y}
          label={menu.label}
          items={menu.items}
          onClose={() => setMenu(null)}
        />
      )}

      {folderDialog && (
        <ItemNameDialog
          key={`${folderDialog.mode}-${folderDialog.itemId ?? "new"}`}
          kind="FOLDER"
          mode={folderDialog.mode}
          initialName={folderDialog.initialName}
          context={
            folderDialog.mode === "create"
              ? [
                  { label: "Thèse", value: contexte },
                  { label: "Visible par", value: "Votre directeur, vos co-encadrants et vous" },
                ]
              : undefined
          }
          onCancel={() => setFolderDialog(null)}
          onSubmit={soumettreNom}
        />
      )}

      {upload && (
        <UploadDialog
          dossiers={dossiers.map((d) => ({ id: d.id, nom: d.nom }))}
          dossierId={upload.dossierId}
          documentId={upload.documentId}
          docNom={upload.docNom}
          destination={upload.destination}
          onCancel={() => setUpload(null)}
          onUploaded={(idDossier) => {
            const etaitVersion = Boolean(upload.documentId);
            setUpload(null);
            setAnnonce(etaitVersion ? "Nouvelle version déposée." : "Document ajouté.");
            if (!dossierCourant || dossierCourant.id !== idDossier) {
              router.push(`${basePath}?dossier=${encodeURIComponent(idDossier)}`);
            } else {
              void rafraichir();
            }
          }}
        />
      )}

      {deleteTarget && (
        <DeleteDialog
          key={deleteTarget.id}
          name={deleteTarget.name}
          message={messageSuppression}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmerSuppression}
        />
      )}

      {infoDialog && (
        <InfoDialog
          title={infoDialog.title}
          message={infoDialog.message}
          onClose={() => setInfoDialog(null)}
        />
      )}
    </>
  );
}
