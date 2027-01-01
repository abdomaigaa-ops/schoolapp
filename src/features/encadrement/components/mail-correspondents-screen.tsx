"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { IconBack, IconCompose, IconMail, IconSearch, IconTrash } from "./icons";
import { UiSelect } from "@/components/ui-select";
import { MailRail } from "./mail-folder-nav";
import { MailToastHost } from "./mail-toast-host";
import { MailFooter } from "./ui";
import type {
  MailCorrespondantView,
  MailCounters,
  MailDossierId,
  MailLibelleId,
  MailRowView,
} from "../domain/mail";
import { libelleMailLabel, urlCorrespondantMail } from "../domain/mail";
import { api } from "../api/client";

const DOSSIER_LABEL: Record<MailDossierId, string> = {
  reception: "Réception",
  suivis: "Suivis",
  envoyes: "Envoyés",
  brouillons: "Brouillons",
  archives: "Archives",
  corbeille: "Corbeille",
};

type TypeFiltre = "tous" | "administration" | "encadres";

function pluriel(n: number, singulier: string, plurielMot: string): string {
  return `${n} ${n > 1 ? plurielMot : singulier}`;
}

export function MailCorrespondentsScreen({
  dossier,
  libelle,
  correspondants,
  brouillons,
  counters,
  userId,
  initialSearch = "",
  basePath = "/enseignant/messages",
}: {
  dossier: MailDossierId;
  libelle: MailLibelleId | null;
  correspondants: MailCorrespondantView[];
  brouillons: MailRowView[] | null;
  counters: MailCounters;
  userId: string;
  initialSearch?: string;
  basePath?: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [type, setType] = useState<TypeFiltre>("tous");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [viderEnCours, setViderEnCours] = useState(false);
  const [viderErreur, setViderErreur] = useState<string | null>(null);

  const estBrouillons = dossier === "brouillons" && !libelle;
  const titre = libelle ? libelleMailLabel(libelle, basePath) : DOSSIER_LABEL[dossier];

  const totalNonLus = useMemo(
    () => correspondants.reduce((acc, c) => acc + c.non_lus, 0),
    [correspondants],
  );

  const correspondantsFiltres = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return correspondants
      .filter((c) => (type === "tous" ? true : c.type === type))
      .filter((c) => {
        if (!needle) return true;
        return `${c.nom} ${c.dernier_objet} ${c.apercu}`.toLowerCase().includes(needle);
      });
  }, [correspondants, type, search]);

  const brouillonsFiltres = useMemo(() => {
    if (!brouillons) return [];
    const needle = search.trim().toLowerCase();
    if (!needle) return brouillons;
    return brouillons.filter((b) => `${b.objet} ${b.apercu} ${b.correspondant_nom}`.toLowerCase().includes(needle));
  }, [brouillons, search]);

  const sousTitre = estBrouillons
    ? pluriel(brouillons?.length ?? 0, "brouillon", "brouillons")
    : totalNonLus > 0
      ? `${pluriel(correspondants.length, "correspondant", "correspondants")} · ${totalNonLus} non lu${totalNonLus > 1 ? "s" : ""}`
      : pluriel(correspondants.length, "correspondant", "correspondants");

  const retourMessagerie = `${basePath}/${dossier}${libelle ? `?libelle=${libelle}` : ""}`;

  async function viderCorbeille() {
    if (!window.confirm("Vider la corbeille ?")) return;
    setViderEnCours(true);
    setViderErreur(null);
    try {
      const r = await api.fils({ dossier: "corbeille", limite: 500 });
      if (!r.ok) {
        setViderErreur(r.message || "Impossible de charger la corbeille.");
        return;
      }
      const ids = [...new Set(r.data.donnees.map((t) => t.id))];
      let echecs = 0;
      for (const id of ids) {
        try {
          const res = await api.actionFil(id, "supprimer");
          if (!res.ok) echecs++;
        } catch {
          echecs++;
        }
      }
      if (echecs > 0) {
        setViderErreur(
          echecs === 1
            ? "1 conversation n'a pas pu être supprimée."
            : `${echecs} conversations n'ont pas pu être supprimées.`,
        );
      }
    } finally {
      setViderEnCours(false);
      router.refresh();
    }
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
            title={titre}
            subtitle={sousTitre}
            backHref={libelle ? `${basePath}/reception?libelle=${libelle}` : basePath}
            backParent={libelle ? libelleMailLabel(libelle, basePath) : "Messagerie"}
            right={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={`mailHeaderSearchBtn mailMobileOnly ${mobileSearchOpen ? "is-open" : ""}`}
                  onClick={() => setMobileSearchOpen((v) => !v)}
                  aria-label={mobileSearchOpen ? "Fermer la recherche" : "Rechercher dans ce dossier"}
                  aria-expanded={mobileSearchOpen}
                >
                  <IconSearch size={20} />
                </button>
                <div className="mailHeaderTools mailDesktopOnly">
                  {!estBrouillons ? (
                    <UiSelect
                      className="mailFilterSelect"
                      value={type}
                      onChange={(next) => setType(next as TypeFiltre)}
                      ariaLabel="Filtrer les correspondants"
                      options={[
                        { value: "tous", label: "Tous" },
                        { value: "administration", label: "Administration" },
                        { value: "encadres", label: libelleMailLabel("encadres", basePath) },
                      ]}
                    />
                  ) : null}
                  <div className="mailSearchPill mailSearchDesktop" role="search">
                    <IconSearch size={19} />
                    <input
                      type="search"
                      className="mailSearchInput"
                      placeholder="Rechercher"
                      aria-label="Rechercher dans ce dossier"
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
                placeholder="Rechercher dans ce dossier"
                aria-label="Rechercher dans ce dossier"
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
                <span className="mailCorbeilleInfo">Corbeille</span>
                <button
                  type="button"
                  className="mailReplyBtn"
                  disabled={viderEnCours}
                  onClick={() => void viderCorbeille()}
                >
                  <IconTrash size={17} />
                  <span>Vider la corbeille</span>
                </button>
              </div>
            ) : null}
            {viderErreur ? (
              <p className="mailFieldError" role="alert">
                {viderErreur}
              </p>
            ) : null}
            {estBrouillons ? (
              brouillonsFiltres.length === 0 ? (
                <div className="mailEmpty">
                  <IconMail size={32} />
                  <p>{search.trim() ? "Aucun brouillon ne correspond à votre recherche." : "Aucun brouillon."}</p>
                </div>
              ) : (
                <ul className="mailRows">
                  {brouillonsFiltres.map((b) => (
                    <li key={b.id} className="mailRowV2 mailRowRead">
                      <Link
                        href={`${basePath}/nouveau?brouillon=${encodeURIComponent(b.id)}`}
                        className="mailRowLinkArea"
                      >
                        <span className="mailAvatar" aria-hidden="true">
                          {b.expediteur.initiales || "BR"}
                        </span>
                        <span className="mailRowBody">
                          <span className="mailRowLine">
                            <span className="mailRowName">Brouillon</span>
                            <span className="mailRowDate">{b.date_label}</span>
                          </span>
                          <span className="mailRowSubject">{b.objet}</span>
                          <span className="mailRowPreviewLine">
                            <span className="mailRowPreview">{b.apercu}</span>
                            <span className="mailDraftTag">Brouillon</span>
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )
            ) : correspondantsFiltres.length === 0 ? (
              <div className="mailEmpty">
                <IconMail size={32} />
                <p>{search.trim() ? "Aucun correspondant ne correspond à votre recherche." : "Aucun message dans ce dossier."}</p>
              </div>
            ) : (
              <ul className="mailRows">
                {correspondantsFiltres.map((c) => {
                  const nonLu = c.non_lus > 0;
                  return (
                    <li key={c.id} className={`mailRowV2 ${nonLu ? "mailRowUnread" : "mailRowRead"}`}>
                      <Link
                        href={urlCorrespondantMail(dossier, c.id, { libelle }, basePath)}
                        className="mailRowLinkArea"
                      >
                        <span className="mailAvatar mailAvatarLg" aria-hidden="true">
                          {c.initiales}
                        </span>
                        <span className="mailRowBody">
                          <span className="mailRowLine">
                            <span className="mailRowName">
                              {c.nom}
                              {c.niveau_label ? <span className="mailLevelTag">{c.niveau_label}</span> : null}
                            </span>
                            <span className="mailRowDate">{c.date_label}</span>
                          </span>
                          <span className="mailRowSubject">{c.dernier_objet}</span>
                          <span className="mailRowPreviewLine">
                            <span className="mailRowPreview">{c.apercu}</span>
                            {c.non_lus > 0 ? (
                              <span className="mailUnreadPill" aria-label={`${c.non_lus} message${c.non_lus > 1 ? "s" : ""} non lu${c.non_lus > 1 ? "s" : ""}`}>
                                {c.non_lus > 99 ? "99+" : c.non_lus}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Link href={`${basePath}/nouveau`} className="mailFab mailFabInContent" aria-label="Nouveau message">
            <IconCompose size={20} />
            <span>Nouveau message</span>
          </Link>
        </main>
      </div>

      <div className="mailFoot">
        <MailFooter basePath={basePath} />
      </div>
      <MailToastHost />
      <span className="mailSrOnly">{retourMessagerie}</span>
    </div>
  );
}
