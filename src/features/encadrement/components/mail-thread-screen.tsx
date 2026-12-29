"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconArchive,
  IconBack,
  IconChevronRight,
  IconForward,
  IconLabel,
  IconMail,
  IconReply,
  IconReplyAll,
  IconStar,
  IconTrash,
} from "./icons";
import { MailRail } from "./mail-folder-nav";
import { MailToastHost } from "./mail-toast-host";
import { ApercuPieceJointe, estPdf, estTexte } from "./mail-attachment-preview";
import { MailFooter } from "./ui";
import { api } from "../api/client";
import type {
  MailCounters,
  MailDossierId,
  MailFiltre,
  MailLibelleId,
  MailThreadView,
} from "../domain/mail";
import { libelleMailLabel, urlFilMail, urlListeMail } from "../domain/mail";
import { retirerImagesJointes, sanitizeHtml } from "../domain/sanitize";
import { formatTaille, type PieceJointeView } from "../domain/types";

const FOLDER_LABEL: Record<MailDossierId | MailLibelleId, string> = {
  reception: "Réception",
  suivis: "Suivis",
  envoyes: "Envoyés",
  brouillons: "Brouillons",
  archives: "Archives",
  corbeille: "Corbeille",
  encadres: "Encadrés",
  administration: "Administration",
};

function initialeDe(nom: string): string {
  const p = nom.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return (p[0][0] + p[p.length - 1][0]).toUpperCase();
  return (nom.trim().slice(0, 2) || "?").toUpperCase();
}

function nomsParticipants(liste: { nom: string }[]): string {
  return liste.map((p) => p.nom).join(", ");
}

function tailleFr(taille: number): string {
  return formatTaille(taille).replace(".", ",");
}

function estImage(nom: string): boolean {
  return /\.(png|jpe?g|gif|webp)$/i.test(nom);
}

function versionFr(version: string | null | undefined): string {
  if (!version) return "";
  const v = version.replace(/^v/i, "");
  return v ? ` · v${v}` : "";
}

export function MailThreadScreen({
  thread: initialThread,
  initialCounters,
  selection,
  userId,
  teacherName,
  basePath = "/enseignant/messages",
  side = "encadrant",
  initialMessageId = null,
}: {
  thread: MailThreadView;
  initialCounters: MailCounters;
  selection: {
    dossier?: MailDossierId | null;
    libelle?: MailLibelleId | null;
    filtre?: MailFiltre | null;
    q?: string;
    encadrement?: string | null;
  };
  userId: string;
  teacherName: string;
  basePath?: string;
  side?: "encadrant" | "encadre";
  initialMessageId?: string | null;
}) {
  const router = useRouter();
  const [thread, setThread] = useState(initialThread);
  const [counters, setCounters] = useState(initialCounters);
  const [messageActif, setMessageActif] = useState<string | null>(initialMessageId);
  const [details, setDetails] = useState<Set<string>>(new Set());
  const [menuLibelles, setMenuLibelles] = useState(false);
  const [toast, setToast] = useState<{ text: string; actionLabel?: string; onAction?: () => void } | null>(null);
  const [modalToutTelecharger, setModalToutTelecharger] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [downloadDone, setDownloadDone] = useState<Set<string>>(new Set());
  const [cloudLoading, setCloudLoading] = useState<Set<string>>(new Set());
  const [cloudDone, setCloudDone] = useState<Set<string>>(new Set());
  const [toutTelechargerProgress, setToutTelechargerProgress] = useState<number | null>(null);
  const marqueLuRef = useRef<string | null>(null);

  useEffect(() => {
    setThread(initialThread);
  }, [initialThread]);

  useEffect(() => {
    // Le message demandé (ou le dernier de la conversation) est ouvert
    // directement ; les autres messages restent masqués par défaut.
    const messages = initialThread.messages;
    const cible =
      initialMessageId && messages.some((m) => m.id === initialMessageId)
        ? initialMessageId
        : messages[messages.length - 1]?.id ?? null;
    setMessageActif(cible);
    setDetails(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialThread.id, initialMessageId]);

  useEffect(() => {
    setCounters(initialCounters);
  }, [initialCounters]);

  useEffect(() => {
    try {
      window.dispatchEvent(new CustomEvent("schoolapp:teacher-msg-unread", { detail: counters.non_lus }));
    } catch {
      /* ignore */
    }
  }, [counters.non_lus]);

  const dossierActif: MailDossierId = (selection.dossier as MailDossierId) ?? thread.dossier;
  const paramsActuels = {
    dossier: dossierActif,
    libelle: selection.libelle ?? null,
    filtre: selection.filtre ?? null,
    q: selection.q,
    encadrement: selection.encadrement ?? null,
  };

  const retourCorrespondant = selection.libelle
    ? `${basePath}/reception/${encodeURIComponent(thread.correspondant_id)}?libelle=${selection.libelle}`
    : `${basePath}/${dossierActif}/${encodeURIComponent(thread.correspondant_id)}`;

  async function rafraichirCompteurs() {
    try {
      const res = await api.dossiers();
      if (res.ok) setCounters(res.data);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (thread.non_lus <= 0) return;
    if (marqueLuRef.current === thread.id) return;
    marqueLuRef.current = thread.id;
    let cancelled = false;
    void (async () => {
      try {
        const res = await api.actionFil(thread.id, "lu");
        if (cancelled) return;
        if (res.ok) {
          setThread((t) => ({ ...t, non_lus: 0 }));
          await rafraichirCompteurs();
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.id, thread.non_lus]);

  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/v1/messages/flux");
      const handler = (ev: MessageEvent) => {
        try {
          const data = JSON.parse(ev.data) as { fil_id: string };
          if (data.fil_id === thread.id) {
            api.fil(thread.id, paramsActuels).then((r) => {
              if (r.ok) setThread(r.data);
              void rafraichirCompteurs();
            });
          } else {
            void rafraichirCompteurs();
          }
        } catch {
          /* ignore */
        }
      };
      es.addEventListener("fil.mis_a_jour", handler as EventListener);
      es.addEventListener("message.recu", handler as EventListener);
    } catch {
      /* ignore */
    }
    return () => {
      if (es) es.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.id, dossierActif, selection.libelle, selection.filtre, selection.q, selection.encadrement]);

  function lienReponse(mode: "repondre" | "repondre_a_tous" | "transferer"): string {
    const p = new URLSearchParams();
    p.set("mode", mode);
    if (selection.libelle) p.set("libelle", selection.libelle);
    else if (dossierActif !== "reception") p.set("dossier", dossierActif);
    if (selection.filtre) p.set("filtre", selection.filtre);
    if (selection.q) p.set("q", selection.q);
    if (selection.encadrement) p.set("encadrement", selection.encadrement);
    return `${basePath}/fil/${encodeURIComponent(thread.id)}/repondre?${p.toString()}`;
  }

  async function toggleSuivi() {
    try {
      const res = await api.actionFil(thread.id, thread.suivis ? "non_suivi" : "suivi");
      if (res.ok) setThread((t) => ({ ...t, suivis: !t.suivis }));
    } catch {
      setToast({ text: "Impossible de modifier le suivi." });
    }
  }

  async function archiver() {
    try {
      await api.actionFil(thread.id, "archive");
      router.push(retourCorrespondant);
      router.refresh();
    } catch {
      setToast({ text: "Archivage impossible." });
    }
  }

  async function corbeille() {
    try {
      await api.actionFil(thread.id, "corbeille");
      router.push(retourCorrespondant);
      router.refresh();
    } catch {
      setToast({ text: "Suppression impossible." });
    }
  }

  async function restaurer() {
    try {
      await api.actionFil(thread.id, "restaurer");
      const r = await api.fil(thread.id, paramsActuels);
      if (r.ok) setThread(r.data);
      await rafraichirCompteurs();
    } catch {
      setToast({ text: "Restauration impossible." });
    }
  }

  async function marquerNonLu() {
    try {
      await api.actionFil(thread.id, "non_lu");
      setThread((t) => ({ ...t, non_lus: Math.max(t.messages.length, 1) }));
      await rafraichirCompteurs();
      setToast({ text: "Marqué comme non lu." });
    } catch {
      setToast({ text: "Action impossible." });
    }
  }

  async function supprimerDefinitif() {
    if (!window.confirm("Supprimer définitivement ce message ?")) return;
    try {
      await api.actionFil(thread.id, "supprimer");
      router.push(retourCorrespondant);
      router.refresh();
    } catch {
      setToast({ text: "Suppression impossible." });
    }
  }

  const messages = thread.messages;
  const dernierMessage = messages.length ? messages[messages.length - 1] : null;
  const messageOuvert = messages.find((m) => m.id === messageActif) ?? dernierMessage;
  const messagesAffiches = messageOuvert ? [messageOuvert] : [];
  const prevId = thread.precedent ?? null;
  const nextId = thread.suivant ?? null;
  const dossierChip = FOLDER_LABEL[thread.dossier] ?? "Réception";
  const dossierLabel = FOLDER_LABEL[dossierActif] ?? "Réception";

  function toggleDetails(id: string) {
    setDetails((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function allerFil(id: string) {
    router.push(urlFilMail(id, { ...paramsActuels, dossier: dossierActif }, basePath));
  }

  function urlFichier(p: PieceJointeView): string {
    return `/api/v1/fichiers/${encodeURIComponent(p.id)}/contenu`;
  }

  async function telechargerUn(p: PieceJointeView, opts?: { silencieux?: boolean }) {
    try {
      setDownloadProgress((prev) => ({ ...prev, [p.id]: 0 }));
      const res = await fetch(urlFichier(p));
      if (!res.ok) throw new Error("echec");
      const contentLength = res.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      const chunks: BlobPart[] = [];
      let received = 0;
      if (total > 0 && res.body) {
        const reader = res.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.length;
            const pct = Math.min(100, Math.round((received / total) * 100));
            setDownloadProgress((prev) => ({ ...prev, [p.id]: pct }));
          }
        }
      } else {
        const blob = await res.blob();
        chunks.push(blob);
        setDownloadProgress((prev) => ({ ...prev, [p.id]: 100 }));
      }
      const blob = new Blob(chunks);
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = p.nom;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      setDownloadProgress((prev) => {
        const n = { ...prev };
        delete n[p.id];
        return n;
      });
      setDownloadDone((prev) => new Set(prev).add(p.id));
      if (!opts?.silencieux) {
        setToast({
          text: `✓ ${p.nom} téléchargé`,
          actionLabel: "OUVRIR",
          onAction: () => window.open(`${urlFichier(p)}?inline=1`, "_blank"),
        });
      }
    } catch {
      setDownloadProgress((prev) => {
        const n = { ...prev };
        delete n[p.id];
        return n;
      });
      setToast({ text: "Téléchargement impossible." });
    }
  }

  async function enregistrerCloudUn(p: PieceJointeView, opts?: { silencieux?: boolean }) {
    setCloudLoading((prev) => new Set(prev).add(p.id));
    try {
      const res = await fetch(`/api/v1/fichiers/${encodeURIComponent(p.id)}/cloud`, { method: "POST" });
      if (!res.ok) throw new Error("echec");
      setCloudLoading((prev) => {
        const n = new Set(prev);
        n.delete(p.id);
        return n;
      });
      setCloudDone((prev) => new Set(prev).add(p.id));
      if (!opts?.silencieux) {
        setToast({
          text: `☁️ Enregistré dans le Drive`,
          actionLabel: "OUVRIR DANS LE DRIVE",
          onAction: () => window.open(urlFichier(p), "_blank"),
        });
      }
    } catch {
      setCloudLoading((prev) => {
        const n = new Set(prev);
        n.delete(p.id);
        return n;
      });
      setToast({ text: "Enregistrement dans le Drive / Cloud impossible." });
    }
  }

  async function toutTelechargerAppareil(pieces: PieceJointeView[]) {
    setToutTelechargerProgress(0);
    let count = 0;
    for (const p of pieces) {
      // eslint-disable-next-line no-await-in-loop
      await telechargerUn(p, { silencieux: true });
      count++;
      setToutTelechargerProgress(Math.round((count / pieces.length) * 100));
    }
    setToutTelechargerProgress(null);
    setModalToutTelecharger(null);
    setToast({
      text: `✓ ${pieces.length} fichiers téléchargés`,
      actionLabel: "OUVRIR",
      onAction: () => {
        const first = pieces[0];
        if (first) window.open(`${urlFichier(first)}?inline=1`, "_blank");
      },
    });
  }

  async function toutEnregistrerCloud(pieces: PieceJointeView[]) {
    for (const p of pieces) {
      // eslint-disable-next-line no-await-in-loop
      await enregistrerCloudUn(p, { silencieux: true });
    }
    setModalToutTelecharger(null);
    setToast({
      text: `☁️ ${pieces.length} fichiers enregistrés dans le Drive`,
      actionLabel: "OUVRIR DANS LE DRIVE",
      onAction: () => {
        const first = pieces[0];
        if (first) window.open(urlFichier(first), "_blank");
      },
    });
  }

  return (
    <div className="mailPage mailThreadPage">
      <div className="mailPageBody">
        <MailRail
          counters={counters}
          dossierActif={libelleActif()}
          libelleActif={selection.libelle ?? null}
          mode="thread"
          userId={userId}
          basePath={basePath}
        />

        <main className="mailContent mailThreadContent" aria-label={`Message : ${thread.objet}`}>
          <EnTetePilote
            title={thread.objet}
            subtitle={`${thread.correspondant_nom} · ${dossierChip}`}
            backHref={retourCorrespondant}
            backParent={dossierLabel}
          />
          <div style={{ flex: "none", padding: "0 16px", overflowX: "auto" }}>
            <div className="mailToolbar" role="toolbar" aria-label="Actions du message">
              {thread.dossier === "corbeille" ? (
                <>
                  <button type="button" className="mailIconBtn" aria-label="Restaurer" title="Restaurer" onClick={() => void restaurer()}>
                    <IconArchive size={19} />
                  </button>
                  <button type="button" className="mailIconBtn" aria-label="Supprimer définitivement" title="Supprimer définitivement" onClick={() => void supprimerDefinitif()}>
                    <IconTrash size={19} />
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="mailIconBtn" aria-label="Archiver" title="Archiver" onClick={() => void archiver()}>
                    <IconArchive size={19} />
                  </button>
                  <button type="button" className="mailIconBtn" aria-label="Supprimer" title="Supprimer" onClick={() => void corbeille()}>
                    <IconTrash size={19} />
                  </button>
                </>
              )}
              <button type="button" className="mailIconBtn" aria-label="Marquer comme non lu" title="Marquer comme non lu" onClick={() => void marquerNonLu()}>
                <IconMail size={19} />
              </button>
              <span className="mailToolbarSep" aria-hidden="true" />
              <div className="mailMenuWrap">
                <button
                  type="button"
                  className="mailIconBtn"
                  aria-label="Libellés"
                  title="Libellés"
                  aria-haspopup="menu"
                  aria-expanded={menuLibelles}
                  onClick={() => setMenuLibelles((v) => !v)}
                >
                  <IconLabel size={19} />
                </button>
                {menuLibelles ? (
                  <div className="mailMenu" role="menu">
                    <p className="mailMenuHint">Attribués automatiquement selon le correspondant.</p>
                    {thread.libelles.map((l) => (
                      <span key={l} className="mailMenuItemStatic">
                        <IconLabel size={14} /> {libelleMailLabel(l, basePath)}
                      </span>
                    ))}
                    <Link href={urlListeMail({ libelle: "encadres" }, "", basePath)} className="mailMenuItem" role="menuitem" onClick={() => setMenuLibelles(false)}>
                      Voir les messages « {libelleMailLabel("encadres", basePath)} »
                    </Link>
                    <Link href={urlListeMail({ libelle: "administration" }, "", basePath)} className="mailMenuItem" role="menuitem" onClick={() => setMenuLibelles(false)}>
                      Voir les messages « Administration »
                    </Link>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className={`mailIconBtn ${thread.suivis ? "mailIconBtnOn" : ""}`}
                aria-label={thread.suivis ? "Ne plus suivre" : "Suivre"}
                aria-pressed={thread.suivis}
                title={thread.suivis ? "Ne plus suivre" : "Suivre"}
                onClick={() => void toggleSuivi()}
              >
                <IconStar size={19} filled={thread.suivis} />
              </button>
              <span className="mailToolbarSpacer" aria-hidden="true" />
              {thread.position ? (
                <span className="mailToolbarPos">
                  {thread.position.index} sur {thread.position.total}
                </span>
              ) : null}
              <button
                type="button"
                className="mailIconBtn"
                aria-label="Message précédent"
                title="Message précédent"
                disabled={!prevId}
                onClick={() => prevId && allerFil(prevId)}
              >
                <IconBack size={19} />
              </button>
              <button
                type="button"
                className="mailIconBtn"
                aria-label="Message suivant"
                title="Message suivant"
                disabled={!nextId}
                onClick={() => nextId && allerFil(nextId)}
              >
                <IconChevronRight size={19} />
              </button>
            </div>
          </div>

          {menuLibelles ? (
            <button
              type="button"
              className="mailMenuBackdrop"
              aria-label="Fermer le menu"
              tabIndex={-1}
              onClick={() => {
                setMenuLibelles(false);
              }}
            />
          ) : null}

          <div className="mailThreadScroll">
            <div className="mailThreadInner">
              {thread.objet.length > 40 ? (
                <h2 className="mailSubjectFull">{thread.objet}</h2>
              ) : null}

              <div className="mailMeta">
                <Link href={urlListeMail({ dossier: thread.dossier }, "", basePath)} className="mailFolderChip">
                  {dossierChip}
                </Link>
                {thread.niveau_label ? <span className="mailLevelTag">{thread.niveau_label}</span> : null}
                <span className="mailMsgCount">
                  {thread.nombre_messages} message{thread.nombre_messages > 1 ? "s" : ""}
                </span>
                {thread.encadrement_id && side === "encadrant" ? (
                  <Link href={`/enseignant/encadres/${encodeURIComponent(thread.encadrement_id)}`} className="mailContextLink">
                    Espace d&apos;encadrement
                  </Link>
                ) : null}
                <span className="mailMetaSpacer" aria-hidden="true" />
                <button
                  type="button"
                  className={`mailStarBtn ${thread.suivis ? "mailStarBtnOn" : ""}`}
                  aria-label={thread.suivis ? "Ne plus suivre" : "Suivre"}
                  aria-pressed={thread.suivis}
                  onClick={() => void toggleSuivi()}
                >
                  <IconStar size={22} filled={thread.suivis} />
                </button>
              </div>

              <div className="mailMsgList">
                {messagesAffiches.map((m) => {
                  const nomAffiche = m.de.moi ? "Moi" : m.de.nom;
                  const initiales = m.de.moi ? initialeDe(teacherName) : initialeDe(m.de.nom);
                  const detailsOuverts = details.has(m.id);
                  const ccTxt = m.cc.length ? ` · Cc : ${nomsParticipants(m.cc)}` : "";
                  const resumeDest = m.de.moi
                    ? `à ${nomsParticipants(m.a) || "moi"}${ccTxt}`
                    : `à moi${ccTxt}`;
                  return (
                    <article key={m.id} className="mailCard">
                      <header className="mailCardHead">
                        <span className="mailAvatar" aria-hidden="true">
                          {initiales}
                        </span>
                        <div className="mailCardWho">
                          <strong>{nomAffiche}</strong>
                          <button
                            type="button"
                            className="mailDestBtn"
                            aria-expanded={detailsOuverts}
                            onClick={() => toggleDetails(m.id)}
                          >
                            {resumeDest} <span aria-hidden="true">▾</span>
                          </button>
                        </div>
                        <span className="mailCardTime">{m.heure_label}</span>
                      </header>

                      <div className="mailCardScroll">
                      {detailsOuverts ? (
                        <dl className="mailDestDetails">
                          <div>
                            <dt>De</dt>
                            <dd>{m.de.moi ? `${teacherName} (moi)` : m.de.nom}</dd>
                          </div>
                          <div>
                            <dt>À</dt>
                            <dd>{nomsParticipants(m.a) || "Moi"}</dd>
                          </div>
                          {m.cc.length ? (
                            <div>
                              <dt>Cc</dt>
                              <dd>{nomsParticipants(m.cc)}</dd>
                            </div>
                          ) : null}
                          {m.cci.length ? (
                            <div>
                              <dt>Cci</dt>
                              <dd>{nomsParticipants(m.cci)}</dd>
                            </div>
                          ) : null}
                        </dl>
                      ) : null}

                      <div
                        className="mailMsgBody"
                        dangerouslySetInnerHTML={{
                          __html: retirerImagesJointes(
                            sanitizeHtml(m.corps_html),
                            m.pieces_jointes.map((p) => p.id),
                          ),
                        }}
                      />

                      {m.pieces_jointes.length > 0 ? (
                        <>
                          {m.pieces_jointes.length >= 2 ? (
                            <div className="mailAttachAllWrap">
                              <button
                                type="button"
                                className="mailAttachAllBtn"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (toutTelechargerProgress === null) setModalToutTelecharger(m.id);
                                }}
                              >
                                {toutTelechargerProgress !== null ? (
                                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="9" fill="none" stroke="#e5e7eb" strokeWidth="1.8" />
                                    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="56.55" strokeDashoffset={String(56.55 * (1 - toutTelechargerProgress / 100))} transform="rotate(-90 12 12)" />
                                  </svg>
                                ) : (
                                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="7 10 12 15 17 10" />
                                    <line x1="12" y1="15" x2="12" y2="3" />
                                  </svg>
                                )}
                                <span>{toutTelechargerProgress !== null ? `Téléchargement... ${toutTelechargerProgress}%` : "Tout télécharger"}</span>
                              </button>
                              {modalToutTelecharger === m.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="mailAttachModalBackdrop"
                                    aria-label="Fermer"
                                    onClick={() => setModalToutTelecharger(null)}
                                  />
                                  <div className="mailAttachModal" role="dialog" aria-modal="true">
                                    <div className="mailAttachModalHead">
                                      <span className="mailAttachModalTitle">
                                        Tout télécharger ({m.pieces_jointes.length} fichier{m.pieces_jointes.length > 1 ? "s" : ""})
                                      </span>
                                      <button
                                        type="button"
                                        className="mailAttachModalClose"
                                        aria-label="Fermer"
                                        onClick={() => setModalToutTelecharger(null)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                    <button
                                      type="button"
                                      className="mailAttachModalOption"
                                      onClick={() => void toutTelechargerAppareil(m.pieces_jointes)}
                                    >
                                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                        <polyline points="7 10 12 15 17 10" />
                                        <line x1="12" y1="15" x2="12" y2="3" />
                                      </svg>
                                      <span>Télécharger sur l'appareil</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="mailAttachModalOption"
                                      onClick={() => void toutEnregistrerCloud(m.pieces_jointes)}
                                    >
                                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                                        <polyline points="12 12 12 17" />
                                        <polyline points="9.5 14.5 12 12 14.5 14.5" />
                                      </svg>
                                      <span>Enregistrer dans le Drive / Cloud</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="mailAttachModalCancel"
                                      onClick={() => setModalToutTelecharger(null)}
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                          <div className="mailAttachGrid">
                            {m.pieces_jointes.map((p: PieceJointeView) => {
                              const image = estImage(p.nom);
                              const apercu = image || estPdf(p.nom) || estTexte(p.nom);
                              const url = `/api/v1/fichiers/${encodeURIComponent(p.id)}/contenu`;
                              return (
                                <a
                                  key={p.id}
                                  className="mailAttachCard"
                                  href={apercu ? `${url}?inline=1` : url}
                                  {...(apercu
                                    ? { target: "_blank", rel: "noopener noreferrer" }
                                    : { download: p.nom })}
                                  onClick={(e) => {
                                    const t = e.target as HTMLElement;
                                    if (t.closest("button")) {
                                      e.preventDefault();
                                      e.stopPropagation();
                                    }
                                  }}
                                >
                                  {image ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      className="mailAttachImg"
                                      src={`${url}?inline=1`}
                                      alt={`Aperçu de ${p.nom}`}
                                    />
                                  ) : (
                                    <ApercuPieceJointe nom={p.nom} url={url} />
                                  )}
                                  <span className="mailAttachMeta">
                                    <span className="mailAttachName" title={p.nom}>
                                      {p.nom}
                                    </span>
                                    <span className="mailAttachSub">
                                      <span className="mailAttachSize">
                                        {tailleFr(p.taille)}
                                        {versionFr(p.version)}
                                      </span>
                                      <span className="mailAttachBtns">
                                        {downloadProgress[p.id] !== undefined ? (
                                          <span className="mailAttachIconBtn" aria-label={`Téléchargement ${downloadProgress[p.id]}%`}>
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                              <circle cx="12" cy="12" r="9" fill="none" stroke="#e5e7eb" strokeWidth="1.8" />
                                              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="56.55" strokeDashoffset={String(56.55 * (1 - downloadProgress[p.id] / 100))} transform="rotate(-90 12 12)" />
                                            </svg>
                                          </span>
                                        ) : downloadDone.has(p.id) ? (
                                          <span className="mailAttachIconBtn" aria-label="Téléchargé">
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                              <polyline points="20 6 9 17 4 12" />
                                            </svg>
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            className="mailAttachIconBtn"
                                            aria-label="Télécharger sur l'appareil"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              void telechargerUn(p);
                                            }}
                                          >
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                              <polyline points="7 10 12 15 17 10" />
                                              <line x1="12" y1="15" x2="12" y2="3" />
                                            </svg>
                                          </button>
                                        )}
                                        {cloudLoading.has(p.id) ? (
                                          <span className="mailAttachIconBtn" aria-label="Enregistrement...">
                                            <span className="mailAttachSpinner" />
                                          </span>
                                        ) : cloudDone.has(p.id) ? (
                                          <span className="mailAttachIconBtn" aria-label="Enregistré dans le Drive">
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                                              <polyline points="9 13 11 15 15 11" />
                                            </svg>
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            className="mailAttachIconBtn"
                                            aria-label="Enregistrer dans le Drive / Cloud"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              void enregistrerCloudUn(p);
                                            }}
                                          >
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                                              <polyline points="12 12 12 17" />
                                              <polyline points="9.5 14.5 12 12 14.5 14.5" />
                                            </svg>
                                          </button>
                                        )}
                                      </span>
                                    </span>
                                  </span>
                                </a>
                              );
                            })}
                          </div>
                        </>
                      ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mailReplyRow mailDesktopOnly">
                <button type="button" className="mailReplyBtn" onClick={() => router.push(lienReponse("repondre"))}>
                  <IconReply size={17} />
                  <span>Répondre</span>
                </button>
                <button type="button" className="mailReplyBtn" onClick={() => router.push(lienReponse("repondre_a_tous"))}>
                  <IconReplyAll size={17} />
                  <span>Répondre à tous</span>
                </button>
                <button type="button" className="mailReplyBtn" onClick={() => router.push(lienReponse("transferer"))}>
                  <IconForward size={17} />
                  <span>Transférer</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mailReplyBar mailMobileOnly">
            <button type="button" className="mailReplyBarBtn" onClick={() => router.push(lienReponse("repondre"))}>
              <IconReply size={17} />
              <span>Répondre</span>
            </button>
            <button type="button" className="mailReplyBarBtn" onClick={() => router.push(lienReponse("repondre_a_tous"))}>
              <IconReplyAll size={17} />
              <span>Répondre à tous</span>
            </button>
            <button type="button" className="mailReplyBarBtn" onClick={() => router.push(lienReponse("transferer"))}>
              <IconForward size={17} />
              <span>Transférer</span>
            </button>
          </div>
        </main>
      </div>

      <div className="mailFoot">
        <MailFooter basePath={basePath} />
      </div>
      <MailToastHost />
      {toast ? (
        <div className="mailToastWrap">
          <div className="mailToastSimple" role="alert">
            <span>{toast.text}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
              {toast.actionLabel && toast.onAction ? (
                <button
                  type="button"
                  className="mailToastActionBtn"
                  onClick={() => {
                    toast.onAction?.();
                    setToast(null);
                  }}
                >
                  {toast.actionLabel}
                </button>
              ) : null}
              <button type="button" onClick={() => setToast(null)} aria-label="Fermer">
                ×
              </button>
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );

  function libelleActif(): MailDossierId {
    return selection.libelle ? "reception" : dossierActif;
  }
}
