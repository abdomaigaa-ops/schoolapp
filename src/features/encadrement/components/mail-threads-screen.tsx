"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  IconBack,
  IconBuilding,
  IconCompose,
  IconMail,
  IconPaperclip,
  IconSearch,
  IconStar,
  IconTrash,
} from "./icons";
import { MailRail } from "./mail-folder-nav";
import { MailToastHost } from "./mail-toast-host";
import { MailFooter } from "./ui";
import { api } from "../api/client";
import type {
  MailCounters,
  MailDossierId,
  MailLibelleId,
  MailMessageLigneView,
  MailMessagesResponse,
} from "../domain/mail";
import { libelleMailLabel, urlFilMail } from "../domain/mail";

const DOSSIER_LABEL: Record<MailDossierId, string> = {
  reception: "Réception",
  suivis: "Suivis",
  envoyes: "Envoyés",
  brouillons: "Brouillons",
  archives: "Archives",
  corbeille: "Corbeille",
};

function pluriel(n: number, singulier: string, plurielMot: string): string {
  return `${n} ${n > 1 ? plurielMot : singulier}`;
}

export function MailThreadsScreen({
  dossier,
  libelle,
  correspondant,
  initialList,
  counters,
  userId,
  initialSearch = "",
  basePath = "/enseignant/messages",
}: {
  dossier: MailDossierId;
  libelle: MailLibelleId | null;
  correspondant: {
    id: string;
    nom: string;
    initiales: string;
    type: "encadre" | "administration";
    niveau_label: string | null;
  };
  initialList: MailMessagesResponse;
  counters: MailCounters;
  userId: string;
  initialSearch?: string;
  basePath?: string;
}) {
  const [list, setList] = useState(initialList);
  const [search, setSearch] = useState(initialSearch);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const router = useRouter();
  const [tousAffiches, setTousAffiches] = useState(false);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [actionEnCours, setActionEnCours] = useState(false);
  const LIMITE_LISTE = 5;

  useEffect(() => {
    setList(initialList);
  }, [initialList]);

  const messagesFiltres = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return list.donnees;
    return list.donnees.filter((m) =>
      `${m.objet} ${m.apercu} ${m.expediteur.nom}`.toLowerCase().includes(needle),
    );
  }, [list.donnees, search]);

  const rechercheActive = search.trim().length > 0;
  const messagesVisibles =
    rechercheActive || tousAffiches ? messagesFiltres : messagesFiltres.slice(0, LIMITE_LISTE);
  const autresMasques = messagesFiltres.length - messagesVisibles.length;

  const totalNonLus = list.donnees.filter((m) => m.non_lu).length;
  const sousTitre =
    totalNonLus > 0
      ? `${pluriel(list.donnees.length, "message", "messages")} · ${totalNonLus} non lu${totalNonLus > 1 ? "s" : ""}`
      : pluriel(list.donnees.length, "message", "messages");

  const titreDossier = libelle ? libelleMailLabel(libelle, basePath) : DOSSIER_LABEL[dossier];
  const retourDossier = `${basePath}/${libelle ? "reception" : dossier}${libelle ? `?libelle=${libelle}` : ""}`;
  const nouveauLien = `${basePath}/nouveau?correspondant=${encodeURIComponent(correspondant.id)}`;

  function lienMessage(t: MailMessageLigneView): string {
    const base = urlFilMail(t.fil_id, { dossier, libelle }, basePath);
    return `${base}${base.includes("?") ? "&" : "?"}message=${encodeURIComponent(t.id)}`;
  }

  async function toggleSuivi(filId: string, messageId: string, suivi: boolean) {
    try {
      const res = await api.actionFil(filId, suivi ? "non_suivi" : "suivi");
      if (res.ok) {
        setList((prev) => ({
          ...prev,
          donnees: prev.donnees.map((t) => (t.id === messageId ? { ...t, suivis: !suivi } : t)),
        }));
      }
    } catch {
      setToast("Impossible de modifier le suivi.");
    }
  }

  async function rafraichirListe() {
    router.refresh();
  }

  async function supprimerFilDefinitif(filId: string): Promise<boolean> {
    try {
      const res = await api.actionFil(filId, "supprimer");
      if (!res.ok) {
        setToast(res.message || "Suppression impossible.");
        return false;
      }
      return true;
    } catch {
      setToast("Suppression impossible.");
      return false;
    }
  }

  async function supprimerSelection() {
    const ids = [
      ...new Set(list.donnees.filter((t) => selection.has(t.id)).map((t) => t.fil_id)),
    ];
    if (ids.length === 0) return;
    if (!window.confirm(`Supprimer définitivement ${ids.length} conversation(s) ?`)) return;
    setActionEnCours(true);
    let echecs = 0;
    for (const id of ids) {
      if (!(await supprimerFilDefinitif(id))) echecs++;
    }
    setActionEnCours(false);
    setSelection(new Set());
    if (echecs > 0) {
      setToast(
        echecs === 1
          ? "1 conversation n'a pas pu être supprimée."
          : `${echecs} conversations n'ont pas pu être supprimées.`,
      );
    }
    await rafraichirListe();
    router.refresh();
  }

  async function viderCorbeille() {
    const ids = [...new Set(list.donnees.map((t) => t.fil_id))];
    if (ids.length === 0) return;
    if (!window.confirm(`Vider la corbeille (${ids.length} conversation(s)) ?`)) return;
    setActionEnCours(true);
    let echecs = 0;
    for (const id of ids) {
      if (!(await supprimerFilDefinitif(id))) echecs++;
    }
    setActionEnCours(false);
    setSelection(new Set());
    if (echecs > 0) {
      setToast(
        echecs === 1
          ? "1 conversation n'a pas pu être supprimée."
          : `${echecs} conversations n'ont pas pu être supprimées.`,
      );
    }
    await rafraichirListe();
    router.refresh();
  }

  function avatar(t: MailMessageLigneView) {
    if (t.correspondant_type === "administration" && !t.de_moi) {
      return (
        <span className="mailAvatar mailAvatarLg" aria-hidden="true">
          <IconBuilding size={22} />
        </span>
      );
    }
    return (
      <span className={`mailAvatar mailAvatarLg ${t.de_moi ? "mailAvatarMine" : ""}`} aria-hidden="true">
        {t.expediteur.initiales || t.correspondant_initiales}
      </span>
    );
  }

  return (
    <div className="mailPage">
      <div className="mailPageBody">
        <MailRail
          counters={counters}
          dossierActif={libelle ? "reception" : dossier}
          libelleActif={libelle}
          mode="list"
          userId={userId}
          basePath={basePath}
        />

        <main className="mailContent">
          <EnTetePilote
            title={correspondant.nom}
            subtitle={sousTitre}
            backHref={retourDossier}
            backParent={titreDossier}
            right={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={`mailHeaderSearchBtn mailMobileOnly ${mobileSearchOpen ? "is-open" : ""}`}
                  onClick={() => setMobileSearchOpen((v) => !v)}
                  aria-label={mobileSearchOpen ? "Fermer la recherche" : "Rechercher dans les messages"}
                  aria-expanded={mobileSearchOpen}
                >
                  <IconSearch size={20} />
                </button>
                <div className="mailHeaderTools mailDesktopOnly">
                  <div className="mailSearchPill mailSearchDesktop" role="search">
                    <IconSearch size={16} />
                    <input
                      type="search"
                      className="mailSearchInput"
                      placeholder="Rechercher dans les messages"
                      aria-label="Rechercher dans les messages"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            }
          />
          {mobileSearchOpen ? (
            <div className="mailSearchPill mailSearchMobileRow" role="search">
              <IconSearch size={19} />
              <input
                type="search"
                className="mailSearchInput"
                placeholder="Rechercher dans les messages"
                aria-label="Rechercher dans les messages"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="mailSearchCloseBtn"
                aria-label="Fermer la recherche"
                onClick={() => {
                  setMobileSearchOpen(false);
                  setSearch("");
                }}
              >
                ×
              </button>
            </div>
          ) : null}

          <div className="mailListSurface">
            {dossier === "corbeille" ? (
              <div className="mailCorbeilleBar">
                <label className="mailCorbeilleSelectAll">
                  <input
                    type="checkbox"
                    checked={
                      list.donnees.length > 0 &&
                      list.donnees.every((t) => selection.has(t.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) setSelection(new Set(list.donnees.map((t) => t.id)));
                      else setSelection(new Set());
                    }}
                  />
                  <span>Tout sélectionner</span>
                </label>
                <div className="mailCorbeilleActions">
                  <button
                    type="button"
                    className="mailReplyBtn"
                    disabled={selection.size === 0 || actionEnCours}
                    onClick={() => void supprimerSelection()}
                  >
                    Supprimer la sélection ({selection.size})
                  </button>
                  <button
                    type="button"
                    className="mailReplyBtn"
                    disabled={actionEnCours || list.donnees.length === 0}
                    onClick={() => void viderCorbeille()}
                  >
                    Vider la corbeille
                  </button>
                </div>
              </div>
            ) : null}
            {messagesFiltres.length === 0 ? (
              <div className="mailEmpty">
                <IconMail size={32} />
                <p>{search.trim() ? "Aucun message ne correspond à votre recherche." : "Aucun message avec ce correspondant."}</p>
              </div>
            ) : (
              <ul className="mailRows">
                {messagesVisibles.map((t) => {
                  const nonLu = t.non_lu;
                  return (
                    <li key={t.id} className={`mailRowV2 mailThreadRow ${nonLu ? "mailRowUnread" : "mailRowRead"}`}>
                      {dossier === "corbeille" ? (
                        <label className="mailRowCheck">
                          <input
                            type="checkbox"
                            aria-label={`Sélectionner ${t.objet}`}
                            checked={selection.has(t.id)}
                            onChange={(e) => {
                              setSelection((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(t.id);
                                else next.delete(t.id);
                                return next;
                              });
                            }}
                          />
                        </label>
                      ) : null}
                      <Link href={lienMessage(t)} className="mailRowLinkArea">
                        {avatar(t)}
                        <span className="mailRowBody">
                          <span className="mailRowLine">
                            <span className="mailRowName mailThreadSubjectName">{t.objet}</span>
                            <span className="mailRowDate">{t.date_label}</span>
                          </span>
                          <span className="mailRowPreviewLine">
                            <span className="mailRowPreview">
                              {t.de_moi ? "Vous : " : ""}
                              {t.apercu}
                            </span>
                            {nonLu ? (
                              <span className="mailUnreadPill" aria-label="Message non lu">
                                •
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </Link>
                      <div className="mailThreadRowActions">
                        {dossier === "corbeille" ? (
                          <button
                            type="button"
                            className="mailRowStar"
                            aria-label="Supprimer définitivement"
                            title="Supprimer définitivement"
                            disabled={actionEnCours}
                            onClick={() => {
                              if (!window.confirm("Supprimer définitivement ce message ?")) return;
                              void (async () => {
                                setActionEnCours(true);
                                await supprimerFilDefinitif(t.fil_id);
                                setActionEnCours(false);
                                await rafraichirListe();
                                router.refresh();
                              })();
                            }}
                          >
                            <IconTrash size={19} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={`mailRowStar ${t.suivis ? "mailRowStarOn" : ""}`}
                          aria-label={t.suivis ? "Ne plus suivre" : "Suivre"}
                          aria-pressed={t.suivis}
                          onClick={() => void toggleSuivi(t.fil_id, t.id, t.suivis)}
                        >
                          <IconStar size={19} filled={t.suivis} />
                        </button>
                        {t.piece_jointe ? (
                          <span className="mailRowClip" aria-label="Pièce jointe">
                            <IconPaperclip size={17} />
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {!rechercheActive && messagesFiltres.length > LIMITE_LISTE ? (
              <div className="mailListMore">
                <button
                  type="button"
                  className="mailReplyBtn"
                  aria-expanded={tousAffiches}
                  onClick={() => setTousAffiches((v) => !v)}
                >
                  {tousAffiches
                    ? "Afficher moins de messages"
                    : `Voir les ${autresMasques} autre${autresMasques > 1 ? "s" : ""} message${autresMasques > 1 ? "s" : ""}`}
                </button>
              </div>
            ) : null}
          </div>

          <Link href={nouveauLien} className="mailFab mailFabInContent" aria-label="Nouveau message">
            <IconCompose size={20} />
            <span>Nouveau message</span>
          </Link>
        </main>
      </div>

      <div className="mailFoot">
        <MailFooter basePath={basePath} />
      </div>
      <MailToastHost />
      {toast ? (
        <div className="mailToastWrap">
          <div className="mailToastSimple" role="alert">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} aria-label="Fermer">
              ×
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
