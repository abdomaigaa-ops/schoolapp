"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconBack, IconMail, IconSearch, IconTrash } from "./icons";
import { MailRail } from "./mail-folder-nav";
import { MailToastHost } from "./mail-toast-host";
import { MailFooter, useOnline } from "./ui";
import { api } from "../api/client";
import type {
  MailBrouillonsResponse,
  MailBrouillonView,
  MailCounters,
} from "../domain/mail";

function pluriel(n: number, singulier: string, plurielMot: string): string {
  return `${n} ${n > 1 ? plurielMot : singulier}`;
}

function texteDestinataires(b: MailBrouillonView): string | null {
  const noms = b.destinataires.map((d) => d.nom).filter(Boolean);
  if (noms.length === 0) return null;
  if (noms.length <= 2) return `À : ${noms.join(", ")}`;
  return `À : ${noms[0]}, ${noms[1]} +${noms.length - 2}`;
}

type ToastState = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

type Confirmation = "selection" | "vider";

export function MailDraftsScreen({
  brouillons,
  counters,
  userId,
  initialSearch = "",
  basePath = "/enseignant/messages",
}: {
  brouillons: MailBrouillonsResponse;
  counters: MailCounters;
  userId: string;
  initialSearch?: string;
  basePath?: string;
}) {
  const online = useOnline();
  const [items, setItems] = useState<MailBrouillonView[]>(brouillons.donnees);
  const [search, setSearch] = useState(initialSearch);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const annulerRef = useRef<HTMLButtonElement>(null);
  const selectionBtnRef = useRef<HTMLButtonElement>(null);
  const viderBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setItems(brouillons.donnees);
  }, [brouillons]);

  useEffect(() => {
    setSelection((prev) => {
      if (prev.size === 0) return prev;
      const ids = new Set(items.map((b) => b.id));
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [items]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!confirmation) return;
    const raf = requestAnimationFrame(() => annulerRef.current?.focus({ preventScroll: true }));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermerConfirmation();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmation]);

  function afficherToast(next: ToastState | null, duree = 6000) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(next);
    if (next) {
      toastTimer.current = setTimeout(() => setToast(null), duree);
    }
  }

  const total = items.length;
  const nombreVides = useMemo(() => items.filter((b) => b.vide).length, [items]);
  const tousSelectionnes = total > 0 && selection.size === total;

  const liveCounters = useMemo<MailCounters>(
    () => ({
      ...counters,
      brouillons: total,
      dossiers: counters.dossiers.map((d) =>
        d.id === "brouillons" ? { ...d, total } : d,
      ),
    }),
    [counters, total],
  );

  const brouillonsFiltres = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((b) =>
      `${b.objet} ${b.apercu} ${b.destinataires.map((d) => d.nom).join(" ")}`
        .toLowerCase()
        .includes(needle),
    );
  }, [items, search]);

  const sousTitre = `${pluriel(total, "brouillon", "brouillons")}${
    nombreVides > 0 ? ` · ${nombreVides} vide${nombreVides > 1 ? "s" : ""}` : ""
  }`;

  function reinitialiserToast() {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }

  async function restaurer(b: MailBrouillonView, index: number) {
    reinitialiserToast();
    const res = await api.restaurerBrouillon(b.id);
    if (!res.ok) {
      const expire = res.status === 410;
      afficherToast(
        {
          message: expire
            ? "Le délai d'annulation est expiré."
            : "La restauration est impossible. Réessayez.",
          actionLabel: expire ? undefined : "Réessayer",
          onAction: expire ? undefined : () => void restaurer(b, index),
        },
        8000,
      );
      return;
    }
    setItems((prev) => {
      if (prev.some((x) => x.id === b.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, b);
      return next;
    });
  }

  async function supprimerUn(b: MailBrouillonView, index: number) {
    if (!online) {
      afficherToast({ message: "Connexion requise pour supprimer." }, 4000);
      return;
    }
    reinitialiserToast();
    setSelection((prev) => {
      if (!prev.has(b.id)) return prev;
      const next = new Set(prev);
      next.delete(b.id);
      return next;
    });
    setItems((prev) => prev.filter((x) => x.id !== b.id));
    const res = await api.supprimerBrouillon(b.id);
    if (!res.ok) {
      setItems((prev) => {
        if (prev.some((x) => x.id === b.id)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, b);
        return next;
      });
      afficherToast(
        {
          message: `Suppression impossible. ${res.message}`,
          actionLabel: "Réessayer",
          onAction: () => void supprimerUn(b, index),
        },
        8000,
      );
      return;
    }
    afficherToast(
      {
        message: "Brouillon supprimé",
        actionLabel: "Annuler",
        onAction: () => void restaurer(b, index),
      },
      6000,
    );
  }

  function fermerConfirmation() {
    const cible = confirmation === "selection" ? selectionBtnRef.current : viderBtnRef.current;
    setConfirmation(null);
    cible?.focus({ preventScroll: true });
  }

  async function supprimerGroupe(ids: string[]) {
    const uniques = [...new Set(ids)];
    setConfirmation(null);
    if (uniques.length === 0) return;
    if (!online) {
      afficherToast({ message: "Connexion requise pour supprimer." }, 4000);
      return;
    }
    reinitialiserToast();
    const snapshot = items;
    const selectionAvant = selection;
    setBusy(true);
    const cibles = new Set(uniques);
    setItems((prev) => prev.filter((b) => !cibles.has(b.id)));
    setSelection(new Set());
    const res = await api.supprimerBrouillons({ ids: uniques });
    setBusy(false);
    if (!res.ok) {
      setItems(snapshot);
      setSelection(selectionAvant);
      afficherToast(
        {
          message: `Suppression impossible. ${res.message}`,
          actionLabel: "Réessayer",
          onAction: () => void supprimerGroupe(uniques),
        },
        8000,
      );
      return;
    }
    const n = res.data.supprimes;
    afficherToast(
      n > 0
        ? { message: `${pluriel(n, "brouillon", "brouillons")} supprimé${n > 1 ? "s" : ""}` }
        : { message: "Aucun brouillon à supprimer." },
      6000,
    );
  }

  async function confirmerSuppression() {
    if (confirmation === "selection") await supprimerGroupe([...selection]);
    else if (confirmation === "vider") await supprimerGroupe(items.map((b) => b.id));
  }

  function basculerTout(coche: boolean) {
    setSelection(coche ? new Set(items.map((b) => b.id)) : new Set());
  }

  const titreConfirmation =
    confirmation === "selection"
      ? `Supprimer ${pluriel(selection.size, "brouillon", "brouillons")} sélectionné${selection.size > 1 ? "s" : ""} ?`
      : `Vider les brouillons (${pluriel(total, "brouillon", "brouillons")}) ?`;

  return (
    <div className="mailPage">
      <div className="mailPageBody">
        <MailRail
          counters={liveCounters}
          dossierActif="brouillons"
          mode="list"
          userId={userId}
          basePath={basePath}
        />

        <main className="mailContent">
          <EnTetePilote
            title="Brouillons"
            subtitle={sousTitre}
            backHref={basePath}
            backParent="Messagerie"
            right={
              <div className="mailHeaderTools mailDesktopOnly">
                <div className="mailSearchPill mailSearchDesktop" role="search">
                  <IconSearch size={19} />
                  <input
                    type="search"
                    className="mailSearchInput"
                    placeholder="Rechercher"
                    aria-label="Rechercher dans les brouillons"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            }
          />

          <div className="mailListSurface mailDraftSurface">
            {total > 0 ? (
              <div className="mailCorbeilleBar">
                <label className="mailCorbeilleSelectAll">
                  <input
                    type="checkbox"
                    checked={tousSelectionnes}
                    onChange={(e) => basculerTout(e.target.checked)}
                  />
                  <span>Tout sélectionner</span>
                </label>
                <div className="mailCorbeilleActions">
                  <button
                    ref={selectionBtnRef}
                    type="button"
                    className="mailReplyBtn"
                    disabled={selection.size === 0 || busy}
                    onClick={() => setConfirmation("selection")}
                  >
                    Supprimer la sélection ({selection.size})
                  </button>
                  <button
                    ref={viderBtnRef}
                    type="button"
                    className="mailReplyBtn"
                    disabled={busy || items.length === 0}
                    onClick={() => setConfirmation("vider")}
                  >
                    Vider les brouillons
                  </button>
                </div>
              </div>
            ) : null}

            {brouillonsFiltres.length === 0 ? (
              <div className="mailEmpty">
                <IconMail size={32} />
                <p>
                  {search.trim()
                    ? "Aucun brouillon ne correspond à votre recherche."
                    : "Aucun brouillon"}
                </p>
              </div>
            ) : (
              <ul className="mailRows mailDraftRows">
                {brouillonsFiltres.map((b) => {
                  const destinatairesTexte = texteDestinataires(b);
                  const index = items.findIndex((x) => x.id === b.id);
                  const initiales = b.destinataires[0]?.initiales || "BR";
                  return (
                    <li key={b.id} className="mailDraftRow">
                      <label className="mailRowCheck">
                        <input
                          type="checkbox"
                          aria-label={`Sélectionner ${b.objet_vide ? "le brouillon sans objet" : b.objet}`}
                          checked={selection.has(b.id)}
                          onChange={(e) => {
                            setSelection((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(b.id);
                              else next.delete(b.id);
                              return next;
                            });
                          }}
                        />
                      </label>
                      <Link
                        href={`${basePath}/nouveau?brouillon=${encodeURIComponent(b.id)}`}
                        className="mailDraftLink"
                      >
                        <span className="mailAvatar mailDraftAvatar" aria-hidden="true">
                          {initiales}
                        </span>
                        <span className="mailDraftBody">
                          <span className="mailDraftTop">
                            <span
                              className={`mailDraftRecipient ${
                                destinatairesTexte ? "" : "mailDraftMuted mailDraftItalic"
                              }`}
                            >
                              {destinatairesTexte ?? "À : (Sans destinataire)"}
                            </span>
                            <span className="mailDraftDate">{b.date_label}</span>
                          </span>
                          <span
                            className={`mailDraftSubject ${
                              b.objet_vide ? "mailDraftMuted" : ""
                            }`}
                          >
                            {b.objet_vide ? "(Sans objet)" : b.objet}
                          </span>
                          <span
                            className={`mailDraftPreview ${
                              b.apercu ? "" : "mailDraftMuted mailDraftItalic"
                            }`}
                          >
                            {b.apercu || "Brouillon vide"}
                          </span>
                        </span>
                      </Link>
                      <div className="mailDraftActionWrap">
                        <button
                          type="button"
                          className="mailRowStar"
                          aria-label="Supprimer le brouillon"
                          title="Supprimer le brouillon"
                          disabled={busy}
                          onClick={() => void supprimerUn(b, index)}
                        >
                          <IconTrash size={19} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </main>
      </div>

      <div className="mailFoot">
        <MailFooter basePath={basePath} />
      </div>
      <MailToastHost />

      {toast ? (
        <div className="mailToastWrap">
          <div className="mailToastSimple mailDraftToast" role="status" aria-live="polite">
            <span>{toast.message}</span>
            <span className="mailDraftToastActions">
              {toast.actionLabel && toast.onAction ? (
                <button
                  type="button"
                  className="mailDraftToastAction"
                  onClick={() => {
                    const action = toast.onAction;
                    reinitialiserToast();
                    action?.();
                  }}
                >
                  {toast.actionLabel}
                </button>
              ) : null}
              <button
                type="button"
                className="mailDraftToastClose"
                aria-label="Fermer"
                onClick={() => reinitialiserToast()}
              >
                ×
              </button>
            </span>
          </div>
        </div>
      ) : null}

      {confirmation ? (
        <div className="mailDialogLayer">
          <div
            className="mailDialogBackdrop"
            aria-hidden="true"
            onClick={() => fermerConfirmation()}
          />
          <div
            className="mailDialog mailDraftConfirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mail-draft-confirm-title"
            onKeyDown={(e) => {
              if (e.key !== "Tab") return;
              const focusables = [
                annulerRef.current,
                e.currentTarget.querySelector<HTMLButtonElement>(".mailDialogBtnDanger"),
              ].filter((x): x is HTMLButtonElement => Boolean(x));
              if (focusables.length === 0) return;
              const index = focusables.indexOf(document.activeElement as HTMLButtonElement);
              e.preventDefault();
              const next = index + (e.shiftKey ? -1 : 1);
              focusables[(next + focusables.length) % focusables.length].focus();
            }}
          >
            <h2 id="mail-draft-confirm-title" className="mailDialogTitle">
              {titreConfirmation}
            </h2>
            <p className="mailDraftConfirmText">Cette action est définitive.</p>
            <div className="mailDialogActions">
              <button
                ref={annulerRef}
                type="button"
                className="mailDialogBtn"
                onClick={() => fermerConfirmation()}
              >
                Annuler
              </button>
              <button
                type="button"
                className="mailDialogBtn mailDialogBtnDanger"
                disabled={busy}
                onClick={() => void confirmerSuppression()}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
