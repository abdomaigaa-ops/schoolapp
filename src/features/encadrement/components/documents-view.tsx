"use client";

import { EspacePied } from "@/components/espace-pied";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionMenu, type SupportMenuItem } from "@/features/support-cours/components/action-menu";
import { DeleteDialog, InfoDialog, ItemNameDialog } from "@/features/support-cours/components/dialogs";
import { IconeDossier } from "@/features/support-cours/components/icone-dossier";
import { IconeFichier } from "@/features/support-cours/components/icone-fichier";
import {
  SUPPORT_HINT_DESKTOP,
  SUPPORT_HINT_TOUCH,
  accordElement,
} from "@/features/support-cours/domain/rules";
import { api } from "../api/client";
import {
  niveauAnneeCourt,
  type EncadrementDocumentView,
  type EncadrementDocumentsView,
  type EncadrementDossierView,
} from "../domain/types";
import { DeposerDocumentDialog } from "./deposer-document-dialog";
import { DocumentDetailDialog } from "./document-detail-dialog";

type MenuState = {
  x: number;
  y: number;
  label: string;
  items: SupportMenuItem[];
};

type FolderDialogState = {
  mode: "create" | "rename";
  itemId?: string;
  initialName?: string;
};

type DeleteTarget = {
  kind: "FOLDER" | "FILE";
  id: string;
  name: string;
  descendantCount?: number;
};

type UploadTarget = {
  dossierId: string | null;
  destination: string;
  documentId?: string | null;
  docNom?: string | null;
};

function messageSuppressionDossierEncadrement(count: number): string {
  if (count <= 0) return "Le dossier sera supprimé.";
  if (count === 1) return "Le dossier et son document seront supprimés.";
  return `Le dossier et ses ${count} documents seront supprimés.`;
}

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
          if (event.pointerType === "mouse" || event.button !== 0) return;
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
          event.preventDefault();
          if (Date.now() - dernierLongPressRef.current < 800) return;
          onMenu(folder, event.clientX, event.clientY);
        }}
        onKeyDown={(event) => {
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
    </li>
  );
}

function FileRow({
  doc,
  onDetails,
  onMenu,
  onRename,
  onDelete,
}: {
  doc: EncadrementDocumentView;
  onDetails: (doc: EncadrementDocumentView) => void;
  onMenu: (doc: EncadrementDocumentView, x: number, y: number) => void;
  onRename: (doc: EncadrementDocumentView) => void;
  onDelete: (doc: EncadrementDocumentView) => void;
}) {
  const nomFichier =
    doc.versions[0]?.nom_fichier || `${doc.nom}.${(doc.type || "fichier").toLowerCase()}`;
  const telechargerUrl = `/api/v1/documents/${encodeURIComponent(doc.id)}/versions/${doc.version_courante}/fichier`;
  return (
    <li className="flex items-center gap-3 border-b border-[#e3e8ef] bg-white px-4 py-2 md:px-8">
      <button
        type="button"
        onClick={() => onDetails(doc)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-[#1B4B89] focus-visible:ring-offset-2"
      >
        <IconeFichier nom={nomFichier} />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[15px] font-bold leading-tight text-[#16202b]">
            {doc.nom}
          </span>
          <span className="mt-0.5 block break-words text-[13px] text-[#5f7083]" title={doc.date_label}>
            {doc.date_label} · v{doc.version_courante} · {doc.statut_label}
          </span>
        </span>
      </button>

      <div className="hidden shrink-0 items-center gap-2 md:flex">
        <a
          href={telechargerUrl}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-2.5 text-[12px] font-semibold text-[#1B4B89] hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
        >
          Télécharger
        </a>
        <BoutonAction onClick={() => onRename(doc)}>Renommer</BoutonAction>
        <BoutonAction danger onClick={() => onDelete(doc)}>
          Supprimer
        </BoutonAction>
      </div>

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
    </li>
  );
}

export function DocumentsView({
  initialView,
  encadrementId,
  initialDossierId,
}: {
  initialView: EncadrementDocumentsView;
  encadrementId: string;
  initialDossierId: string | null;
}) {
  const router = useRouter();
  const basePath = `/enseignant/encadres/${encodeURIComponent(encadrementId)}/documents`;
  const retourHref = `/enseignant/encadres/${encodeURIComponent(encadrementId)}`;

  const [data, setData] = useState(initialView);
  const [dossierId, setDossierId] = useState<string | null>(initialDossierId);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [folderDialog, setFolderDialog] = useState<FolderDialogState | null>(null);
  const [upload, setUpload] = useState<UploadTarget | null>(null);
  const [docId, setDocId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [infoDialog, setInfoDialog] = useState<{ title: string; message: string } | null>(null);
  const [annonce, setAnnonce] = useState("");

  useEffect(() => {
    setData(initialView);
  }, [initialView]);

  useEffect(() => {
    setDossierId(initialDossierId);
  }, [initialDossierId]);

  const encadre = data.encadrement;
  const nomComplet = `${encadre.encadre.prenom} ${encadre.encadre.nom}`;
  const niveau = niveauAnneeCourt(encadre.niveau, encadre.annee);
  const dossiers = data.dossiers;

  const dossierCourant = useMemo(
    () => (dossierId ? dossiers.find((d) => d.id === dossierId) ?? null : null),
    [dossiers, dossierId],
  );

  const docSelectionne: EncadrementDocumentView | null = useMemo(() => {
    if (!docId) return null;
    for (const d of dossiers) {
      const found = d.documents.find((doc) => doc.id === docId);
      if (found) return found;
    }
    return null;
  }, [dossiers, docId]);

  const rafraichir = async () => {
    const res = await api.documentsView(encadrementId);
    if (res.ok) setData(res.data);
  };

  const ouvrirDossier = (dossier: EncadrementDossierView) => {
    router.push(`${basePath}?dossier=${encodeURIComponent(dossier.id)}`);
  };

  const retourRacine = () => {
    router.push(basePath);
  };

  const demanderNouveauDossier = () =>
    setFolderDialog({ mode: "create" });

  const demanderUpload = () => {
    if (dossierCourant) {
      setUpload({ dossierId: dossierCourant.id, destination: dossierCourant.nom });
      return;
    }
    if (dossiers.length === 0) {
      setInfoDialog({
        title: "Aucun dossier",
        message: "Créez d'abord un dossier pour y déposer un document.",
      });
      return;
    }
    setUpload({
      dossierId: dossiers.length === 1 ? dossiers[0].id : null,
      destination: dossiers[0]?.nom ?? "Dossier",
    });
  };

  const ouvrirMenuDossier = (dossier: EncadrementDossierView, x: number, y: number) => {
    setMenu({
      x,
      y,
      label: `Actions pour ${dossier.nom}`,
      items: [
        { label: "Ouvrir", onClick: () => ouvrirDossier(dossier) },
        {
          label: "Renommer",
          separatorBefore: true,
          onClick: () =>
            setFolderDialog({ mode: "rename", itemId: dossier.id, initialName: dossier.nom }),
        },
        {
          label: "Supprimer",
          danger: true,
          onClick: () =>
            setDeleteTarget({
              kind: "FOLDER",
              id: dossier.id,
              name: dossier.nom,
              descendantCount: dossier.nombre_documents,
            }),
        },
      ],
    });
  };

  const ouvrirMenuFichier = (doc: EncadrementDocumentView, x: number, y: number) => {
    setMenu({
      x,
      y,
      label: `Actions pour ${doc.nom}`,
      items: [
        {
          label: "Télécharger",
          href: `/api/v1/documents/${encodeURIComponent(doc.id)}/versions/${doc.version_courante}/fichier`,
        },
        {
          label: "Renommer",
          separatorBefore: true,
          onClick: () =>
            setFolderDialog({ mode: "rename", itemId: doc.id, initialName: doc.nom }),
        },
        {
          label: "Supprimer",
          danger: true,
          onClick: () => setDeleteTarget({ kind: "FILE", id: doc.id, name: doc.nom }),
        },
      ],
    });
  };

  const ouvrirMenuCreation = (event: React.MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({
      x: Math.max(8, rect.right - 220),
      y: rect.bottom + 4,
      label: dossierCourant ? "Actions dans ce dossier" : "Actions sur les documents",
      items: [
        { label: "Nouveau dossier", onClick: demanderNouveauDossier },
        { label: "Déposer un document", onClick: demanderUpload },
      ],
    });
  };

  const soumettreNom = async (nom: string): Promise<string | null> => {
    const dialogue = folderDialog;
    if (!dialogue) return null;
    let res;
    if (dialogue.mode === "create") {
      res = await api.creerDossier(encadrementId, nom);
    } else {
      const dossierConcerne = dossiers.some((d) => d.id === dialogue.itemId);
      res = dossierConcerne
        ? await api.renommerDossier(encadrementId, dialogue.itemId as string, nom)
        : await api.renommerDocument(dialogue.itemId as string, nom);
    }
    if (res.ok) {
      setFolderDialog(null);
      await rafraichir();
      setAnnonce(dialogue.mode === "create" ? "Dossier créé." : "Nom enregistré.");
      return null;
    }
    if (res.status === 404) {
      setFolderDialog(null);
      setInfoDialog({ title: "Élément introuvable", message: res.message });
      await rafraichir();
      return null;
    }
    const champs = res.details?.champs as Record<string, unknown> | undefined;
    return typeof champs?.nom === "string" ? champs.nom : res.message;
  };

  const confirmerSuppression = async (): Promise<string | null> => {
    const cible = deleteTarget;
    if (!cible) return null;
    const res =
      cible.kind === "FOLDER"
        ? await api.supprimerDossier(encadrementId, cible.id)
        : await api.supprimerDocument(cible.id);
    if (res.ok) {
      const etaitCourant = cible.kind === "FOLDER" && cible.id === dossierId;
      const etaitSelectionne = cible.kind === "FILE" && cible.id === docId;
      setDeleteTarget(null);
      if (etaitSelectionne) setDocId(null);
      await rafraichir();
      if (etaitCourant) router.push(basePath);
      setAnnonce("Élément supprimé.");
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
      ? messageSuppressionDossierEncadrement(deleteTarget.descendantCount ?? 0)
      : "Le document et ses versions seront supprimés."
    : "";

  const total = dossierCourant ? dossierCourant.documents.length : dossiers.length;

  const actionsDesktop = (
    <div className="hidden items-center gap-2 md:flex">
      <BoutonAction onClick={demanderNouveauDossier}>Nouveau dossier</BoutonAction>
      <BoutonAction onClick={demanderUpload}>Déposer un document</BoutonAction>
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
    <section className="page support-page bg-white">
      {dossierCourant ? (
        <header className="page-head flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 pb-1 pt-1 md:px-8">
          <button
            type="button"
            onClick={retourRacine}
            className="inline-flex min-h-8 shrink-0 items-center text-[13px] font-medium text-[#1B4B89] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
          >
            ‹ Documents
          </button>
          <h1 className="min-w-0 break-words text-[1.125rem] font-bold leading-tight text-[#16202b] md:text-[1.25rem]">
            {dossierCourant.nom}
          </h1>
          <p className="w-full text-[12px] leading-snug text-[#5f7083]">
            {nomComplet} · {niveau} · {accordElement(total)}
          </p>
        </header>
      ) : (
        <header className="page-head flex items-center gap-3 px-4 pb-1 pt-1 md:px-8">
          <Link
            href={retourHref}
            className="inline-flex min-h-8 shrink-0 items-center text-[13px] font-medium text-[#1B4B89] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
          >
            ‹ Espace d&apos;encadrement
          </Link>
          <h1 className="min-w-0 truncate text-[1.125rem] font-bold leading-tight text-[#16202b] md:text-[1.25rem]">
            Documents
          </h1>
        </header>
      )}

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
        {data.dossier_manquant && (
          <div
            role="alert"
            className="mx-4 mt-3 rounded-lg border border-[#f2cdc8] bg-[#fef4f3] px-3 py-2 text-sm text-[#9b221a] md:mx-8"
          >
            Ce dossier n&apos;existe plus. Vous êtes revenu à la liste des dossiers.
          </div>
        )}

        {dossierCourant ? (
          <div className="flex items-center justify-between gap-2 bg-[#EEF1F6] px-4 py-2 md:px-8">
            <p className="min-w-0 break-words text-[12px] text-[#26313d]">
              {nomComplet} · {niveau}
            </p>
            {actionsDesktop}
            {actionsMobile}
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3 bg-[#EEF1F6] px-4 py-2 md:px-8">
            <div className="min-w-0 flex-1">
              <div className="mb-0.5 flex flex-wrap gap-1.5">
                <span className="inline-flex min-h-[20px] items-center whitespace-nowrap rounded-full bg-[#dce8f7] px-2.5 py-0.5 text-[11px] font-medium leading-none text-[#1B4B89]">
                  {niveau}
                </span>
              </div>
              <h2 className="break-words text-[15px] font-bold leading-tight text-[#16202b] md:text-[16px]">
                {nomComplet}
              </h2>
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
                Utilisez « Déposer un document ».
              </p>
              <p className="mt-1 text-sm text-[#5f7083] md:hidden">
                Touchez ⋮ à droite du dossier pour déposer un document.
              </p>
            </div>
          ) : (
            <ul aria-label="Documents" className="border-t border-[#e3e8ef]">
              {dossierCourant.documents.map((doc) => (
                <FileRow
                  key={doc.id}
                  doc={doc}
                  onDetails={(d) => setDocId(d.id)}
                  onMenu={ouvrirMenuFichier}
                  onRename={(d) =>
                    setFolderDialog({ mode: "rename", itemId: d.id, initialName: d.nom })
                  }
                  onDelete={(d) => setDeleteTarget({ kind: "FILE", id: d.id, name: d.nom })}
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
              Utilisez « Nouveau dossier » ou « Déposer un document ».
            </p>
          </div>
        ) : (
          <>
            <ul
              aria-label="Dossiers"
              className="grid grid-cols-3 justify-items-center gap-x-3 gap-y-4 px-4 pb-2 pt-3 sm:flex sm:flex-wrap sm:items-start sm:justify-center md:px-8"
            >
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

      <footer className="page-foot border-t border-[var(--border)] bg-[#EEF1F6] px-4 py-2 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          <EspacePied espace="enseignant" />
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
          key={`${folderDialog.mode}-${folderDialog.itemId ?? "new"}`}
          kind="FOLDER"
          mode={folderDialog.mode}
          initialName={folderDialog.initialName}
          context={
            folderDialog.mode === "create"
              ? [
                  { label: "Encadré", value: nomComplet },
                  { label: "Niveau", value: niveau },
                ]
              : undefined
          }
          onCancel={() => setFolderDialog(null)}
          onSubmit={soumettreNom}
        />
      )}

      {upload && (
        <DeposerDocumentDialog
          dossiers={dossiers.map((d) => ({ id: d.id, nom: d.nom }))}
          dossierId={upload.dossierId}
          documentId={upload.documentId}
          docNom={upload.docNom}
          destination={upload.destination}
          onCancel={() => setUpload(null)}
          onUploaded={(idDossier) => {
            const docIdDepose = upload.documentId ?? null;
            setUpload(null);
            void rafraichir();
            if (docIdDepose) {
              setDocId(docIdDepose);
              setAnnonce("Nouvelle version déposée.");
            } else {
              if (dossierCourant && dossierCourant.id !== idDossier) {
                router.push(`${basePath}?dossier=${encodeURIComponent(idDossier)}`);
              }
              setAnnonce("Document déposé.");
            }
          }}
        />
      )}

      {docSelectionne && (
        <DocumentDetailDialog
          doc={docSelectionne}
          onClose={() => setDocId(null)}
          onRefresh={rafraichir}
          onNouvelleVersion={() => {
            const dossierDuDoc = dossiers.find((d) => d.id === docSelectionne.dossier_id);
            setDocId(null);
            setUpload({
              dossierId: docSelectionne.dossier_id,
              destination: dossierDuDoc?.nom ?? "Dossier",
              documentId: docSelectionne.id,
              docNom: docSelectionne.nom,
            });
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
