"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  SUPPORT_VISIBLE_BY,
  validateSupportName,
  type SupportItemKind,
} from "../domain/rules";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type ModalShellProps = {
  titleId: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
  maxWidthClass?: string;
};

export function ModalShell({
  titleId,
  onClose,
  busy = false,
  children,
  maxWidthClass = "md:max-w-[440px]",
}: ModalShellProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [zoneClavier, setZoneClavier] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let frame = 0;
    const maj = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const hauteur = vv.height;
        const clavierOuvert = hauteur < window.innerHeight - 80;
        setZoneClavier(clavierOuvert ? { top: vv.offsetTop, height: hauteur } : null);
      });
    };
    maj();
    vv.addEventListener("resize", maj);
    vv.addEventListener("scroll", maj);
    window.addEventListener("resize", maj);
    return () => {
      window.cancelAnimationFrame(frame);
      vv.removeEventListener("resize", maj);
      vv.removeEventListener("scroll", maj);
      window.removeEventListener("resize", maj);
    };
  }, []);

  useEffect(() => {
    const precedent = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const card = cardRef.current;
    if (card) {
      const cible =
        card.querySelector<HTMLElement>("[data-autofocus]") ??
        card.querySelector<HTMLElement>(FOCUSABLE) ??
        card;
      cible.focus({ preventScroll: true });
    }
    return () => {
      precedent?.focus({ preventScroll: true });
    };
  }, []);

  // Scroller le champ focalisé en vue dans le modal (complément au
  // repositionnement du backdrop par zoneClavier).
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const scrollerChamp = (target: HTMLElement | null) => {
      if (!target) return;
      setTimeout(() => {
        try {
          target.scrollIntoView({ block: "nearest", behavior: "smooth" });
        } catch {
          target.scrollIntoView({ block: "nearest" });
        }
      }, 250);
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        scrollerChamp(target);
      }
    };
    card.addEventListener("focusin", onFocusIn);
    return () => {
      card.removeEventListener("focusin", onFocusIn);
    };
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-popup)] flex items-end justify-center bg-[rgba(15,23,42,0.45)] md:items-center md:px-6"
      style={
        zoneClavier
          ? { top: zoneClavier.top, height: zoneClavier.height, bottom: "auto" }
          : undefined
      }
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            if (!busy) {
              event.preventDefault();
              onClose();
            }
            return;
          }
          if (event.key !== "Tab") return;
          const card = cardRef.current;
          if (!card) return;
          const noeuds = Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (n) => n.offsetParent !== null || n === document.activeElement,
          );
          if (noeuds.length === 0) {
            event.preventDefault();
            card.focus();
            return;
          }
          const premier = noeuds[0];
          const dernier = noeuds[noeuds.length - 1];
          if (event.shiftKey && document.activeElement === premier) {
            event.preventDefault();
            dernier.focus();
          } else if (!event.shiftKey && document.activeElement === dernier) {
            event.preventDefault();
            premier.focus();
          }
        }}
        style={
          zoneClavier
            ? { maxHeight: Math.max(180, Math.floor(zoneClavier.height * 0.92)) }
            : undefined
        }
        className={`max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-white px-5 pb-5 pt-5 shadow-xl outline-none md:rounded-2xl md:px-6 md:pb-6 ${maxWidthClass}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

type ItemNameDialogProps = {
  kind: SupportItemKind;
  mode: "create" | "rename";
  initialName?: string;
  courseTitle?: string;
  courseCode?: string;
  context?: { label: string; value: string }[];
  onCancel: () => void;
  onSubmit: (name: string) => Promise<string | null>;
};

export function ItemNameDialog({
  kind,
  mode,
  initialName = "",
  courseTitle = "",
  courseCode = "",
  context,
  onCancel,
  onSubmit,
}: ItemNameDialogProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputId = `support-name-${kind.toLowerCase()}-${mode}`;
  const errorId = `${inputId}-error`;

  const estDossier = kind === "FOLDER";
  const titre = estDossier
    ? mode === "create"
      ? "Créer un dossier"
      : "Renommer le dossier"
    : "Renommer le fichier";
  const labelChamp = estDossier && mode === "create" ? "Nom du dossier" : "Nouveau nom";
  const labelAction = estDossier && mode === "create" ? "Créer le dossier" : "Enregistrer";

  const soumettre = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const validation = validateSupportName(name, kind);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setError(null);
    setBusy(true);
    const erreur = await onSubmit(validation.name);
    if (erreur) {
      setError(erreur);
      setBusy(false);
    }
  };

  return (
    <ModalShell titleId={`${inputId}-titre`} onClose={onCancel} busy={busy}>
      <form onSubmit={soumettre} noValidate>
        <h2 id={`${inputId}-titre`} className="text-[1.125rem] font-bold text-[#16202b]">
          {titre}
        </h2>

        {estDossier && mode === "create" && (
          <div className="mb-4 mt-3 space-y-2 border-b border-[#e3e8ef] pb-3">
            {context ? (
              context.map((row) => (
                <div key={row.label}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#68798b]">{row.label}</p>
                  <p className="break-words text-sm font-semibold text-[#26313d]">{row.value}</p>
                </div>
              ))
            ) : (
              <>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#68798b]">Matière</p>
                  <p className="break-words text-sm font-semibold text-[#26313d]">
                    {courseTitle} — {courseCode}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#68798b]">Visible par</p>
                  <p className="text-sm text-[#26313d]">{SUPPORT_VISIBLE_BY}</p>
                </div>
              </>
            )}
          </div>
        )}

        <div className={estDossier && mode === "create" ? "" : "mt-4"}>
          <label htmlFor={inputId} className="mb-1 block text-[13px] font-semibold text-[#26313d]">
            {labelChamp}
          </label>
          <input
            id={inputId}
            data-autofocus
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            maxLength={60}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={`min-h-11 w-full rounded-lg border px-3 text-base text-[#16202b] outline-none transition-colors focus:border-[#1B4B89] focus:ring-2 focus:ring-[#1B4B89]/20 ${
              error ? "border-[#B42318]" : "border-[#cfd8e3]"
            }`}
          />
          {error && (
            <p id={errorId} role="alert" className="mt-2 break-words text-center text-[13px] leading-snug text-[#B42318]">
              {error}
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 md:flex-row md:justify-end">
          <button
            type="submit"
            disabled={busy}
            className="order-1 min-h-12 w-full rounded-lg bg-[#1B4B89] px-4 text-sm font-semibold text-white hover:bg-[#153c70] disabled:cursor-not-allowed disabled:opacity-60 md:order-2 md:min-h-11 md:w-auto"
          >
            {busy ? "Enregistrement…" : labelAction}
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
      </form>
    </ModalShell>
  );
}

type DeleteDialogProps = {
  name: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => Promise<string | null>;
};

export function DeleteDialog({ name, message, onCancel, onConfirm }: DeleteDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmer = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const erreur = await onConfirm();
    if (erreur) {
      setError(erreur);
      setBusy(false);
    }
  };

  return (
    <ModalShell titleId="support-delete-titre" onClose={onCancel} busy={busy}>
      <h2 id="support-delete-titre" className="break-words text-[1.125rem] font-bold text-[#16202b]">
        Supprimer « {name} » ?
      </h2>
      <p className="mt-2 break-words text-sm leading-relaxed text-[#26313d]">{message}</p>
      {error && (
        <p role="alert" className="mt-3 break-words text-center text-[13px] leading-snug text-[#B42318]">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-2 md:flex-row md:justify-end">
        <button
          type="button"
          onClick={confirmer}
          disabled={busy}
          className="order-1 min-h-12 w-full rounded-lg bg-[#B42318] px-4 text-sm font-semibold text-white hover:bg-[#971d13] disabled:cursor-not-allowed disabled:opacity-60 md:order-2 md:min-h-11 md:w-auto"
        >
          {busy ? "Suppression…" : "Supprimer"}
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

export function InfoDialog({
  title,
  message,
  onClose,
}: {
  title: string;
  message: string;
  onClose: () => void;
}) {
  return (
    <ModalShell titleId="support-info-titre" onClose={onClose}>
      <h2 id="support-info-titre" className="break-words text-[1.125rem] font-bold text-[#16202b]">
        {title}
      </h2>
      <p className="mt-2 break-words text-sm leading-relaxed text-[#26313d]">{message}</p>
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          data-autofocus
          onClick={onClose}
          className="min-h-12 w-full rounded-lg bg-[#1B4B89] px-4 text-sm font-semibold text-white hover:bg-[#153c70] md:min-h-11 md:w-auto"
        >
          Fermer
        </button>
      </div>
    </ModalShell>
  );
}
