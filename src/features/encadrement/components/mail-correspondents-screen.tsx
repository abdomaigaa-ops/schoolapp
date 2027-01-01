"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
  pagination = null,
  brouillons,
  counters,
  userId,
  initialSearch = "",
  basePath = "/enseignant/messages",
}: {
  dossier: MailDossierId;
  libelle: MailLibelleId | null;
  correspondants: MailCorrespondantView[];
  pagination?: { total: number; suivant: string | null } | null;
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
  const [liste, setListe] = useState(correspondants);
  const [suivant, setSuivant] = useState<string | null>(pagination?.suivant ?? null);
  const [totalCorrespondants, setTotalCorrespondants] = useState(
    pagination?.total ?? correspondants.length,
  );
  const [chargementSuite, setChargementSuite] = useState(false);
  const [erreurSuite, setErreurSuite] = useState<string | null>(null);

  useEffect(() => {
    setListe(correspondants);
    setSuivant(pagination?.suivant ?? null);
    setTotalCorrespondants(pagination?.total ?? correspondants.length);
  }, [correspondants, pagination]);

  const estBrouillons = dossier === "brouillons" && !libelle;
  const titre = libelle ? libelleMailLabel(libelle, basePath) : DOSSIER_LABEL[dossier];

  const totalNonLus = useMemo(
    () => liste.reduce((acc, c) => acc + c.non_lus, 0),
    [liste],
  );

  // La recherche initiale (URL) est déjà appliquée côté serveur : ne pas la
  // refiltrer localement, sinon les correspondances trouvées dans le corps
  // des messages seraient masquées.
  const qServeur = initialSearch.trim().toLowerCase();
  const correspondantsFiltres = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const filtrerTexte = needle.length > 0 && needle !== qServeur;
    return liste
      .filter((c) => (type === "tous" ? true : c.type === type))
      .filter((c) => {
        if (!filtrerTexte) return true;
        return `${c.nom} ${c.dernier_objet} ${c.apercu}`.toLowerCase().includes(needle);
      });
  }, [liste, type, search, qServeur]);

  async function chargerSuiteCorrespondants() {
    if (!suivant || chargementSuite) return;
    setChargementSuite(true);
    setErreurSuite(null);
    const res = await api.correspondants({
      dossier,
      libelle: libelle ?? undefined,
      q: initialSearch.trim() || undefined,
      curseur: suivant,
    });
    setChargementSuite(false);
    if (!res.ok) {
      setErreurSuite(res.message || "Impossible de charger la suite des correspondants.");
      return;
    }
    setListe((prev) => {
      const vus = new Set(prev.map((c) => c.id));
      return [...prev, ...res.data.donnees.filter((c) => !vus.has(c.id))];
    });
    setSuivant(res.data.pagination.suivant);
    setTotalCorrespondants(res.data.pagination.total);
  }

  const brouillonsFiltres = useMemo(() => {
    if (!brouillons) return [];
    const needle = search.trim().toLowerCase();
    if (!needle) return brouillons;
    return brouillons.filter((b) => `${b.objet} ${b.apercu} ${b.correspondant_nom}`.toLowerCase().includes(needle));
  }, [brouillons, search]);

  const sousTitre = estBrouillons
    ? pluriel(brouillons?.length ?? 0, "brouillon", "brouillons")
    : totalNonLus > 0
      ? `${pluriel(totalCorrespondants, "correspondant", "correspondants")} · ${totalNonLus} non lu${totalNonLus > 1 ? "s" : ""}`
      : pluriel(totalCorrespondants, "correspondant", "correspondants");

  const retourMessagerie = `${basePath}/${dossier}${libelle ? `?libelle=${libelle}` : ""}`;

  async function viderCorbeille() {
    if (!window.confirm("Vider la corbeille ?")) return;
    setViderEnCours(true);
    try {
      const r = await api.fils({ dossier: "corbeille", limite: 500 });
      if (r.ok) {
        const ids = [...new Set(r.data.donnees.map((t) => t.id))];
        for (const id of ids) {
          try {
            await api.actionFil(id, "supprimer");
          } catch {
            /* ignore */
          }
        }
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
            {!estBrouillons && suivant ? (
              <div className="mailListMore">
                <button
                  type="button"
                  className="mailReplyBtn"
                  disabled={chargementSuite}
                  onClick={() => void chargerSuiteCorrespondants()}
                >
                  {chargementSuite ? "Chargement…" : "Afficher plus de correspondants"}
                </button>
              </div>
            ) : null}
            {erreurSuite ? (
              <p className="mailFieldError" role="alert">
                {erreurSuite}
              </p>
            ) : null}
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
