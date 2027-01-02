"use client";

import { EspacePied } from "@/components/espace-pied";

import { EnTetePilote } from "@/components/en-tete-pilote";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  SUPPORT_ALREADY_DELETED_MESSAGE,
  SUPPORT_FOREIGN_DELETE_MESSAGE,
  SUPPORT_HINT_DESKTOP,
  SUPPORT_HINT_TOUCH,
  SUPPORT_VISIBLE_BY_LINE,
  accordElement,
  cheminDestination,
  messageSuppressionDossier,
  messageSuppressionFichier,
} from "../domain/rules";
import type { SupportCourseView, SupportFileItem, SupportFolderItem } from "../types";
import { ActionMenu, type SupportMenuItem } from "./action-menu";
import { AddFileDialog } from "./add-file-dialog";
import { DeleteDialog, InfoDialog, ItemNameDialog } from "./dialogs";
import { IconeDossier } from "./icone-dossier";
import { IconeFichier } from "./icone-fichier";

type ApiResult =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; code: string; detail: string };

async function callApi(url: string, init: RequestInit): Promise<ApiResult> {
  try {
    const headers = new Headers(init.headers);
    if (typeof init.body === "string") headers.set("Content-Type", "application/json");
    const response = await fetch(url, { ...init, headers });
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      // Corps vide ou non JSON.
    }
    if (response.ok) return { ok: true, status: response.status, data };
    const obj = data && typeof data === "object" ? (data as { detail?: unknown; code?: unknown }) : {};
    return {
      ok: false,
      status: response.status,
      code: typeof obj.code === "string" ? obj.code : "",
      detail:
        typeof obj.detail === "string"
          ? obj.detail
          : "L'opération n'a pas pu être terminée. Réessayez.",
    };
  } catch {
    return {
      ok: false,
      status: 0,
      code: "RESEAU",
      detail: "La connexion a été perdue. Réessayez.",
    };
  }
}

type MenuState = {
  x: number;
  y: number;
  label: string;
  items: SupportMenuItem[];
};

type FolderDialogState = {
  kind: "FOLDER" | "FILE";
  mode: "create" | "rename";
  parentId: string | null;
  itemId?: string;
  initialName?: string;
};

type AddDialogState = {
  parentId: string | null;
  destination: string;
};

type DeleteTarget = {
  kind: "FOLDER" | "FILE";
  id: string;
  name: string;
  descendantCount?: number;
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
  readOnly = false,
}: {
  folder: SupportFolderItem;
  onOpen: (folder: SupportFolderItem) => void;
  onMenu?: (folder: SupportFolderItem, x: number, y: number) => void;
  readOnly?: boolean;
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
    <li className="relative w-[108px] sm:w-[124px]">
      <button
        type="button"
        aria-haspopup="menu"
        onClick={(event) => {
          if (longPressRef.current) {
            event.preventDefault();
            longPressRef.current = false;
            return;
          }
          onOpen(folder);
        }}
        onPointerDown={(event) => {
          if (readOnly || !onMenu || event.pointerType === "mouse" || event.button !== 0) return;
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
          if (readOnly || !onMenu) return;
          event.preventDefault();
          if (Date.now() - dernierLongPressRef.current < 800) return;
          onMenu(folder, event.clientX, event.clientY);
        }}
        onKeyDown={(event) => {
          if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
            if (!onMenu) return;
            event.preventDefault();
            const rect = event.currentTarget.getBoundingClientRect();
            onMenu(folder, rect.left + rect.width / 2, rect.bottom);
          }
        }}
        className="group flex w-full touch-manipulation select-none flex-col items-center gap-1.5 rounded-[12px] text-center outline-none focus-visible:ring-2 focus-visible:ring-[#1B4B89] focus-visible:ring-offset-2"
      >
        <span className="flex h-[90px] w-full items-center justify-center rounded-[10px] border border-[#b9c6d8] bg-white px-2 transition-colors group-hover:border-[#8fa8c4] group-hover:bg-[#f8fbff] sm:h-[94px]">
          <IconeDossier rempli={folder.descendantCount > 0} />
        </span>
        <span className="w-full break-words text-center text-[13px] font-bold leading-tight text-[#16202b]">
          {folder.name}
        </span>
      </button>
      {!readOnly && onMenu && (
        <button
          type="button"
          aria-label={`Actions pour ${folder.name}`}
          aria-haspopup="menu"
          onClick={(event) => {
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            onMenu(folder, Math.max(8, rect.right - 220), rect.bottom + 4);
          }}
          className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-md text-[#26313d] hover:bg-[#EEF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89]"
        >
          <MenuPoints />
        </button>
      )}
    </li>
  );
}

function FileRow({
  file,
  onMenu,
  onRename,
  onDelete,
  lecteurBase,
  dossierId = null,
  downloadBase = "/api/enseignant/support-de-cours",
  readOnly = false,
}: {
  file: SupportFileItem;
  onMenu: (file: SupportFileItem, x: number, y: number) => void;
  onRename: (file: SupportFileItem) => void;
  onDelete: (file: SupportFileItem) => void;
  lecteurBase: string;
  dossierId?: string | null;
  downloadBase?: string;
  readOnly?: boolean;
}) {
  const telechargerUrl = `${downloadBase}/fichiers/${file.id}/download`;
  const lecteurUrl = `${lecteurBase}/${encodeURIComponent(file.id)}`;
  const lecteurHref = dossierId ? `${lecteurUrl}?dossier=${encodeURIComponent(dossierId)}` : lecteurUrl;
  return (
    <li className="flex items-center gap-3 border-b border-[#e3e8ef] bg-white px-4 py-2 md:px-8">
      <IconeFichier nom={file.name} />
      <div className="min-w-0 flex-1">
        <Link
          href={lecteurHref}
          className="block break-words rounded text-[15px] font-bold leading-tight text-[#16202b] hover:text-[#1B4B89] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          {file.name}
        </Link>
        <p className="mt-0.5 text-[13px] text-[#5f7083]" title={file.dateTimeLabel}>
          {file.dateLabel}
        </p>
      </div>

      <div className="hidden shrink-0 items-center gap-2 md:flex">
        <Link
          href={lecteurHref}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#1B4B89] bg-[#1B4B89] px-2.5 text-[12px] font-semibold text-white hover:bg-[#163d70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          Ouvrir
        </Link>
        <a
          href={telechargerUrl}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-2.5 text-[12px] font-semibold text-[#1B4B89] hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          Télécharger
        </a>
        {file.owned && (
          <>
            <BoutonAction onClick={() => onRename(file)}>Renommer</BoutonAction>
            <BoutonAction danger onClick={() => onDelete(file)}>
              Supprimer
            </BoutonAction>
          </>
        )}
      </div>

      {readOnly && (
        <a
          href={telechargerUrl}
          aria-label={`Télécharger ${file.name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#1B4B89] hover:bg-[#EEF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </a>
      )}

      {!readOnly && (
        <button
          type="button"
          aria-label={`Actions pour ${file.name}`}
          aria-haspopup="menu"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            onMenu(file, Math.max(8, rect.right - 220), rect.bottom + 4);
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#26313d] hover:bg-[#EEF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
        >
          <MenuPoints />
        </button>
      )}
    </li>
  );
}

export function TeacherCourseView({
  view,
  readOnly = false,
  basePath = "/enseignant/support-de-cours",
  rootBackHref,
  rootBackParent,
  downloadBase = "/api/enseignant/support-de-cours",
  apiBase = "/api/enseignant/support-de-cours",
  footerText,
  helpText,
}: {
  view: SupportCourseView;
  readOnly?: boolean;
  basePath?: string;
  rootBackHref?: string;
  rootBackParent?: string;
  downloadBase?: string;
  apiBase?: string;
  footerText?: string;
  helpText?: string;
}) {
  const router = useRouter();
  const course = view.course;
  const dossier = view.folder;
  const lecteurBase = `${basePath}/${course.id}/lecteur`;
  const currentParentId = dossier?.id ?? null;
  const destination = cheminDestination(
    course.title,
    view.folderPath.map((f) => f.name),
  );
  const backHref = dossier
    ? view.parentFolder
      ? `${basePath}/${course.id}?dossier=${encodeURIComponent(view.parentFolder.id)}`
      : `${basePath}/${course.id}`
    : basePath;
  const backLabel = dossier ? (view.parentFolder?.name ?? course.title) : "Mes matières";
  const labelCreer = dossier ? "Créer un dossier ici" : "Créer un dossier";
  const labelAjouter = dossier ? "Ajouter un fichier ici" : "Ajouter un fichier";

  const [menu, setMenu] = useState<MenuState | null>(null);
  const [folderDialog, setFolderDialog] = useState<FolderDialogState | null>(null);
  const [addDialog, setAddDialog] = useState<AddDialogState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [infoDialog, setInfoDialog] = useState<{ title: string; message: string } | null>(null);
  const [annonce, setAnnonce] = useState("");

  const ouvrirDossier = (folder: SupportFolderItem) => {
    router.push(`${basePath}/${course.id}?dossier=${encodeURIComponent(folder.id)}`);
  };

  const ouvrirMenuDossier = (folder: SupportFolderItem, x: number, y: number) => {
    const items: SupportMenuItem[] = [
      { label: "Ouvrir", onClick: () => ouvrirDossier(folder) },
    ];
    if (folder.owned) {
      items.push({
        label: "Renommer",
        separatorBefore: true,
        onClick: () =>
          setFolderDialog({
            kind: "FOLDER",
            mode: "rename",
            parentId: null,
            itemId: folder.id,
            initialName: folder.name,
          }),
      });
      items.push({
        label: "Supprimer",
        danger: true,
        onClick: () => {
          if (folder.containsForeign) {
            setInfoDialog({ title: "Suppression impossible", message: SUPPORT_FOREIGN_DELETE_MESSAGE });
          } else {
            setDeleteTarget({
              kind: "FOLDER",
              id: folder.id,
              name: folder.name,
              descendantCount: folder.descendantCount,
            });
          }
        },
      });
    }
    setMenu({ x, y, label: `Actions pour ${folder.name}`, items });
  };

  const ouvrirMenuFichier = (file: SupportFileItem, x: number, y: number) => {
    const items: SupportMenuItem[] = [
      { label: "Télécharger", href: `${apiBase}/fichiers/${file.id}/download` },
    ];
    if (file.owned) {
      items.push({
        label: "Renommer",
        separatorBefore: true,
        onClick: () =>
          setFolderDialog({
            kind: "FILE",
            mode: "rename",
            parentId: null,
            itemId: file.id,
            initialName: file.name,
          }),
      });
      items.push({
        label: "Supprimer",
        danger: true,
        onClick: () => setDeleteTarget({ kind: "FILE", id: file.id, name: file.name }),
      });
    }
    setMenu({ x, y, label: `Actions pour ${file.name}`, items });
  };

  const ouvrirMenuCreation = (event: React.MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({
      x: Math.max(8, rect.right - 220),
      y: rect.bottom + 4,
      label: dossier ? "Actions dans ce dossier" : "Actions sur la matière",
      items: [
        { label: labelCreer, onClick: () => setFolderDialog({ kind: "FOLDER", mode: "create", parentId: currentParentId }) },
        { label: labelAjouter, onClick: () => setAddDialog({ parentId: currentParentId, destination }) },
      ],
    });
  };

  const soumettreNom = async (name: string): Promise<string | null> => {
    const dialogue = folderDialog;
    if (!dialogue) return null;
    const creation = dialogue.mode === "create";
    const estDossier = dialogue.kind === "FOLDER";
    const url = creation
      ? `${apiBase}/dossiers`
      : estDossier
        ? `${apiBase}/dossiers/${dialogue.itemId}`
        : `${apiBase}/fichiers/${dialogue.itemId}`;
    const resultat = await callApi(url, {
      method: creation ? "POST" : "PATCH",
      body: JSON.stringify(creation ? { courseId: course.id, parentId: dialogue.parentId, name } : { name }),
    });
    if (resultat.ok) {
      setFolderDialog(null);
      setAnnonce(creation ? "Dossier créé." : "Nom enregistré.");
      router.refresh();
      return null;
    }
    if (resultat.status === 404) {
      setFolderDialog(null);
      setInfoDialog({ title: "Élément introuvable", message: resultat.detail || SUPPORT_ALREADY_DELETED_MESSAGE });
      router.refresh();
      return null;
    }
    if (resultat.status === 401) {
      setFolderDialog(null);
      setInfoDialog({ title: "Session expirée", message: resultat.detail });
      return null;
    }
    return resultat.detail;
  };

  const confirmerSuppression = async (): Promise<string | null> => {
    const cible = deleteTarget;
    if (!cible) return null;
    const url =
      cible.kind === "FOLDER"
        ? `${apiBase}/dossiers/${cible.id}`
        : `${apiBase}/fichiers/${cible.id}`;
    const resultat = await callApi(url, { method: "DELETE" });
    if (resultat.ok) {
      setDeleteTarget(null);
      setAnnonce("Élément supprimé.");
      router.refresh();
      return null;
    }
    if (resultat.status === 404) {
      setDeleteTarget(null);
      setInfoDialog({ title: "Élément introuvable", message: resultat.detail || SUPPORT_ALREADY_DELETED_MESSAGE });
      router.refresh();
      return null;
    }
    if (resultat.status === 409 && resultat.code === "SUPPRESSION_IMPOSSIBLE") {
      setDeleteTarget(null);
      setInfoDialog({ title: "Suppression impossible", message: resultat.detail });
      router.refresh();
      return null;
    }
    if (resultat.status === 401) {
      setDeleteTarget(null);
      setInfoDialog({ title: "Session expirée", message: resultat.detail });
      return null;
    }
    return resultat.detail;
  };

  const demanderSuppressionFichier = (file: SupportFileItem) => {
    setDeleteTarget({ kind: "FILE", id: file.id, name: file.name });
  };

  const messageSuppression = deleteTarget
    ? deleteTarget.kind === "FOLDER"
      ? messageSuppressionDossier(deleteTarget.descendantCount ?? 0)
      : messageSuppressionFichier()
    : "";

  return (
    <section className="page support-page bg-white">
      {dossier ? (
        <EnTetePilote
          title={dossier.name}
          subtitle={`${course.title} · ${accordElement(view.totalChildren)}`}
          backHref={backHref}
          backParent={backLabel}
        />
      ) : (
        <EnTetePilote
          title="Supports de cours"
          backHref={rootBackHref ?? basePath}
          backParent={rootBackParent ?? "Mes matières"}
        />
      )}

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
        {view.folderMissing && (
          <div
            role="alert"
            className="mx-4 mt-3 rounded-lg border border-[#f2cdc8] bg-[#fef4f3] px-3 py-2 text-sm text-[#9b221a] md:mx-8"
          >
            Ce dossier n&apos;existe plus. Vous êtes revenu à la racine de la matière.
          </div>
        )}

        {dossier ? (
          <div className="flex items-center justify-between gap-2 bg-[#EEF1F6] px-4 py-2 md:px-8">
            <p className="min-w-0 break-words text-[12px] text-[#26313d]">{SUPPORT_VISIBLE_BY_LINE}</p>
            {!readOnly && (
              <div className="hidden shrink-0 items-center gap-2 md:flex">
                <BoutonAction
                  onClick={() => setFolderDialog({ kind: "FOLDER", mode: "create", parentId: currentParentId })}
                >
                  {labelCreer}
                </BoutonAction>
                <BoutonAction
                  onClick={() => setAddDialog({ parentId: currentParentId, destination })}
                >
                  {labelAjouter}
                </BoutonAction>
              </div>
            )}
            {!readOnly && (
              <button
                type="button"
                aria-label="Actions dans ce dossier"
                aria-haspopup="menu"
                onClick={ouvrirMenuCreation}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#16202b] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
              >
                <MenuPoints />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3 bg-[#EEF1F6] px-4 py-2 md:px-8">
            <div className="min-w-0 flex-1">
              {!readOnly && view.labels.length > 0 && (
                <div className="mb-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  {view.labels.map((label) => (
                    <span
                      key={label}
                      className="whitespace-nowrap text-[13px] font-semibold leading-snug text-[#1B4B89] md:text-[14px]"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}
              <h2 className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[15px] font-bold leading-snug text-[#16202b] md:text-[17px]">
                <span className="whitespace-nowrap text-[14px] font-semibold tabular-nums text-[#1B4B89] md:text-[16px]">
                  {course.displayCode}
                </span>
                <span className="min-w-0 break-words">{course.title}</span>
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!readOnly && (
              <div className="hidden items-center gap-2 md:flex">
                <BoutonAction
                  onClick={() => setFolderDialog({ kind: "FOLDER", mode: "create", parentId: currentParentId })}
                >
                  {labelCreer}
                </BoutonAction>
                <BoutonAction
                  onClick={() => setAddDialog({ parentId: currentParentId, destination })}
                >
                  {labelAjouter}
                </BoutonAction>
              </div>
            )}
              {!readOnly && (
                <button
                  type="button"
                  aria-label="Actions sur la matière"
                  aria-haspopup="menu"
                  onClick={ouvrirMenuCreation}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#16202b] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B4B89] md:hidden"
                >
                  <MenuPoints />
                </button>
              )}
            </div>
          </div>
        )}

        {view.totalChildren === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#26313d]">
              {dossier ? "Ce dossier est vide." : "Aucun dossier"}
            </p>
            {!dossier && !readOnly && (
              <>
                <p className="muted mt-1 md:hidden">Touchez ⋮ à droite de la matière pour en créer un.</p>
                <p className="muted mt-1 hidden md:block">
                  Utilisez « Créer un dossier » ou « Ajouter un fichier ».
                </p>
              </>
            )}
            {dossier && !readOnly && (
              <p className="muted mt-1 hidden md:block">
                Utilisez « Créer un dossier ici » ou « Ajouter un fichier ici ».
              </p>
            )}
          </div>
        ) : (
          <>
            {view.folders.length > 0 && (
              <>
                <ul
                  aria-label="Dossiers"
                  className="flex flex-wrap items-start gap-x-3 gap-y-4 px-4 pb-2 pt-3 md:px-8"
                >
                  {view.folders.map((folder) => (
                    <FolderTile
                      key={folder.id}
                      folder={folder}
                      onOpen={ouvrirDossier}
                      onMenu={readOnly ? undefined : ouvrirMenuDossier}
                      readOnly={readOnly}
                    />
                  ))}
                </ul>
                <p className="px-4 pb-3 pt-1 text-center text-[12px] leading-snug text-[#4b5c70] md:px-8">
                  {readOnly ? (helpText || "Touchez un dossier pour l'ouvrir, un fichier pour le lire.") : (
                    <>
                      <span className="md:hidden">{SUPPORT_HINT_TOUCH}</span>
                      <span className="hidden md:inline">{SUPPORT_HINT_DESKTOP}</span>
                    </>
                  )}
                </p>
              </>
            )}

            {view.files.length > 0 && (
              <ul aria-label="Fichiers" className="border-t border-[#e3e8ef]">
                {view.files.map((file) => (
                  <FileRow
                    key={file.id}
                    file={file}
                    onMenu={ouvrirMenuFichier}
                    onRename={(f) =>
                      setFolderDialog({
                        kind: "FILE",
                        mode: "rename",
                        parentId: null,
                        itemId: f.id,
                        initialName: f.name,
                      })
                    }
                    onDelete={demanderSuppressionFichier}
                    lecteurBase={lecteurBase}
                    dossierId={dossier?.id ?? null}
                    downloadBase={downloadBase}
                    readOnly={readOnly}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          {footerText ?? <EspacePied espace="enseignant" />}
        </p>
      </footer>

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
          key={`${folderDialog.kind}-${folderDialog.mode}-${folderDialog.itemId ?? "new"}`}
          kind={folderDialog.kind}
          mode={folderDialog.mode}
          initialName={folderDialog.initialName}
          courseTitle={course.title}
          courseCode={course.displayCode}
          onCancel={() => setFolderDialog(null)}
          onSubmit={soumettreNom}
        />
      )}

      {addDialog && (
        <AddFileDialog
          courseId={course.id}
          parentId={addDialog.parentId}
          destination={addDialog.destination}
          uploadUrl={`${apiBase}/fichiers`}
          onCancel={() => setAddDialog(null)}
          onUploaded={() => {
            setAddDialog(null);
            setAnnonce("Fichier ajouté.");
            router.refresh();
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
    </section>
  );
}

export const StudentCourseView = TeacherCourseView;
