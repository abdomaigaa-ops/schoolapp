"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { TableScroller } from "@/components/table-scroller";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { UiSelect } from "@/components/ui-select";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { api } from "../api/client";
import { formatReunionCourte } from "../domain/format";
import {
  NIVEAUX,
  libelleNonLus,
  niveauAnneeCourt,
  statutConnu,
  type EncadreCardView,
  type EncadrementDetailView,
  type EncadrementListResponse,
} from "../domain/types";
import {
  EmptyState,
  ErrorState,
  OfflineBanner,
  StatusChip,
  TeacherFooter,
  Toast,
} from "./ui";
import { IconBack, IconSearch } from "./icons";

const BASE_PATH = "/enseignant/encadres";
const TAILLE_PAGE = 20;

type FiltreNiveau = "tous" | "licence" | "master" | "doctorat";

function normaliserFiltre(v: string): FiltreNiveau {
  return v === "licence" || v === "master" || v === "doctorat" ? v : "tous";
}

function construireQs(niveau: FiltreNiveau, query: string): string {
  const p = new URLSearchParams();
  if (niveau !== "tous") p.set("niveau", niveau);
  if (query) p.set("q", query);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function EncadresView({
  initialList,
  initialSelected,
  initialNiveau,
  initialQ,
  mode,
  toastInvitation = null,
}: {
  initialList: EncadrementListResponse;
  initialSelected: EncadrementDetailView | null;
  initialNiveau: string;
  initialQ: string;
  mode: "list" | "detail";
  toastInvitation?: string | null;
}) {
  const router = useRouter();
  const [niveau, setNiveau] = useState<FiltreNiveau>(normaliserFiltre(initialNiveau));
  const [qInput, setQInput] = useState(initialQ);
  const [query, setQuery] = useState(initialQ.trim());
  const [items, setItems] = useState<EncadreCardView[]>(initialList.donnees);
  const [total, setTotal] = useState(initialList.pagination.total);
  const [page, setPage] = useState(initialList.pagination.page);
  const [hasMore, setHasMore] = useState(initialList.pagination.suivant !== null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(toastInvitation);
  const [searchOpen, setSearchOpen] = useState(false);

  // Toast 6 s + nettoyage du paramètre ?toast de l'URL.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!toastInvitation) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("toast")) {
      url.searchParams.delete("toast");
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, [toastInvitation]);

  // Recherche temporisée (300 ms).
  useEffect(() => {
    const timer = setTimeout(() => setQuery(qInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [qInput]);

  const chargerListe = useCallback(
    async (pageDemandee: number, remplacer: boolean, filtreNiveau: FiltreNiveau, texte: string) => {
      setListError(null);
      if (remplacer) setLoadingList(true);
      else setLoadingMore(true);
      const res = await api.encadrements({
        niveau: filtreNiveau,
        q: texte || undefined,
        page: pageDemandee,
        taille: TAILLE_PAGE,
      });
      if (remplacer) setLoadingList(false);
      else setLoadingMore(false);
      if (!res.ok) {
        setListError(res.message);
        return;
      }
      const data = res.data;
      if (remplacer) {
        setItems(data.donnees);
      } else {
        setItems((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...data.donnees.filter((x) => !seen.has(x.id))];
        });
      }
      setTotal(data.pagination.total);
      setPage(data.pagination.page);
      setHasMore(data.pagination.suivant !== null);
    },
    [],
  );

  // Recharge la liste quand le niveau ou la recherche changent (après le premier rendu).
  const premierRendu = useRef(true);
  useEffect(() => {
    if (mode !== "list") return;
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    void chargerListe(1, true, niveau, query);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `${BASE_PATH}${construireQs(niveau, query)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [niveau, query]);

  // Tous les écrans : la liste ouvre la page de détail de l'encadré.
  const ouvrir = useCallback(
    (id: string) => {
      router.push(`${BASE_PATH}/${encodeURIComponent(id)}${construireQs(niveau, query)}`);
    },
    [niveau, query, router],
  );

  const qsCourant = construireQs(niveau, query);

  function toggleSearch() {
    if (searchOpen) {
      setSearchOpen(false);
      setQInput("");
    } else {
      setSearchOpen(true);
    }
  }

  return (
    <section className={`page ${styles.root}`}>
      <OfflineBanner />
      <div className={`${styles.s1Layout} ${mode === "detail" ? styles.s1LayoutDetail : ""}`}>
        {/* ---- Écran liste (maître) ---- */}
        <div className={styles.s1ListPane}>
          <EnTetePilote
            title="Mes encadrés"
            subtitle={`${total} encadré${total > 1 ? "s" : ""}`}
            backHref="/enseignant"
            backParent="Tableau de bord"
            right={
              <div className="flex items-center gap-1.5">
                <div className="hidden items-center md:flex">
                  <input
                    type="text"
                    value={qInput}
                    onChange={(event) => setQInput(event.target.value)}
                    placeholder="Nom ou matricule"
                    aria-label="Rechercher un encadré par nom ou matricule"
                    className="lg-input !h-9 !w-[180px] !text-[16px]"
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  onClick={toggleSearch}
                  aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un encadré"}
                  aria-expanded={searchOpen}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10 md:hidden"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </button>
                <UiSelect
                  variant="pill"
                  className="!min-h-9"
                  value={niveau}
                  onChange={(v) => setNiveau(normaliserFiltre(v))}
                  ariaLabel="Filtrer par niveau"
                  options={[
                    { value: "tous", label: "Tous les niveaux" },
                    ...NIVEAUX.map((n) => ({ value: n.id, label: n.libelle })),
                  ]}
                />
              </div>
            }
          />
          {searchOpen && (
            <div className="flex items-center gap-2 px-4 py-1 md:hidden">
              <input
                type="text"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Nom ou matricule"
                aria-label="Rechercher un encadré par nom ou matricule"
                className="lg-input !h-9 !text-[16px]"
                autoComplete="off"
                autoFocus
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setQInput("");
                }}
                aria-label="Fermer la recherche"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10"
              >
                ×
              </button>
            </div>
          )}

          <div className={styles.s1ListBody}>
            {loadingList ? (
              <div aria-label="Chargement des encadrés" aria-busy="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className={styles.s1SkeletonRow} aria-hidden="true">
                    <span className={styles.skeleton} style={{ width: "28%", height: 12 }} />
                    <span className={styles.skeleton} style={{ width: "20%", height: 12 }} />
                    <span className={styles.skeleton} style={{ width: "18%", height: 12 }} />
                    <span className={styles.skeleton} style={{ width: "18%", height: 20, borderRadius: 999 }} />
                  </div>
                ))}
              </div>
            ) : listError ? (
              <div className={styles.s1ListState}>
                <ErrorState
                  message={listError}
                  onRetry={() => void chargerListe(1, true, niveau, query)}
                />
              </div>
            ) : items.length === 0 ? (
              <div className={styles.s1ListState}>
                <EmptyState title="Aucun encadré pour le moment.">
                  {niveau === "tous" && !query
                    ? "Les affectations sont gérées par l'administration."
                    : "Aucun résultat pour cette recherche ou ce filtre."}
                </EmptyState>
              </div>
            ) : (
              <>
                <TableScroller
                  cols={["30%", "24%", "20%", "26%"]}
                  className={styles.s1Table}
                  ariaLabel="Liste des encadrés"
                  tableClassName="notes-table"
                  tableStyle={{ width: "100%", tableLayout: "fixed" }}
                  head={
                    <tr>
                      <th scope="col">Matricule</th>
                      <th scope="col">Nom</th>
                      <th scope="col">Prénom</th>
                      <th scope="col">Niveau</th>
                    </tr>
                  }
                >
                  {items.map((item) => (
                    <tr key={item.id} className={styles.s1Row} onClick={() => ouvrir(item.id)}>
                      <td className={styles.s1CellMatricule}>{item.encadre.matricule}</td>
                      <td className={styles.s1CellNom}>
                        <button
                          type="button"
                          className={styles.s1RowBtn}
                          aria-label={`${item.encadre.prenom} ${item.encadre.nom}${
                            item.non_lus > 0 ? `, ${libelleNonLus(item.non_lus)}` : ""
                          }`}
                          title={`${item.encadre.prenom} ${item.encadre.nom}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            ouvrir(item.id);
                          }}
                        >
                          <span className={styles.s1RowName}>{item.encadre.nom}</span>
                          {item.non_lus > 0 && <span className={styles.s1UnreadDot} aria-hidden="true" />}
                        </button>
                      </td>
                      <td className={styles.s1CellPrenom}>{item.encadre.prenom}</td>
                      <td className={styles.s1CellNiveau}>
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          {niveauAnneeCourt(item.niveau, item.annee)}
                          <span className="inline-flex items-center rounded-full bg-[#e8eef7] px-2 py-0.5 text-[11px] font-semibold text-[#1c3552]">
                            {item.mon_role === "co_encadrant" ? "Co-encadrant" : "Directeur"}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </TableScroller>
                {hasMore && (
                  <div className={styles.s1LoadMore}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      disabled={loadingMore}
                      onClick={() => void chargerListe(page + 1, false, niveau, query)}
                    >
                      {loadingMore ? "Chargement…" : "Afficher plus"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ---- Écran détail (espace d'encadrement) ---- */}
        <div className={styles.s1DetailPane}>
          {mode === "detail" && initialSelected ? (
            <EspaceEncadrement
              detail={initialSelected}
              backHref={`${BASE_PATH}${qsCourant}`}
              onToast={setToast}
            />
          ) : (
            <div className={styles.s1DetailEmpty}>Sélectionnez un encadré.</div>
          )}
        </div>
      </div>

      <TeacherFooter />

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </section>
  );
}

function EspaceEncadrement({
  detail,
  backHref,
  onToast,
}: {
  detail: EncadrementDetailView;
  backHref: string;
  onToast: (message: string) => void;
}) {
  const nomComplet = `${detail.encadre.prenom} ${detail.encadre.nom}`;

  return (
    <div className={styles.s2Panel}>
      <EnTetePilote
        title={nomComplet}
        subtitle={`${detail.encadre.matricule} · ${niveauAnneeCourt(detail.niveau, detail.annee)}`}
        backHref={backHref}
        backParent="Mes encadrés"
      />

      <div className={styles.s2Scroll}>
        <div className={styles.s2Grid}>
          <div>
            <dl className={styles.keyValueList}>
              <div className={styles.keyValueRow}>
                <dt className={styles.keyValueLabel}>Niveau</dt>
                <dd className={styles.keyValueValue}>
                  {niveauAnneeCourt(detail.niveau, detail.annee)}
                </dd>
              </div>
              <div className={styles.keyValueRow}>
                <dt className={styles.keyValueLabel}>Mon rôle</dt>
                <dd className={styles.keyValueValue}>
                  {detail.mon_role === "co_encadrant" ? "Co-encadrant" : "Directeur"}
                </dd>
              </div>
              {detail.faculte && (
                <div className={styles.keyValueRow}>
                  <dt className={styles.keyValueLabel}>Faculté</dt>
                  <dd className={styles.keyValueValue}>{detail.faculte}</dd>
                </div>
              )}
              {detail.departement && (
                <div className={styles.keyValueRow}>
                  <dt className={styles.keyValueLabel}>Département</dt>
                  <dd className={styles.keyValueValue}>{detail.departement}</dd>
                </div>
              )}
              <div className={styles.keyValueRow}>
                <dt className={styles.keyValueLabel}>{detail.libelle_sujet}</dt>
                <dd className={styles.keyValueValue}>{detail.sujet}</dd>
              </div>
              {detail.co_encadrants.length > 0 && (
                <div className={styles.keyValueRow}>
                  <dt className={styles.keyValueLabel}>
                    {detail.co_encadrants.length > 1 ? "Co-encadrants" : "Co-encadrant"}
                  </dt>
                  <dd className={styles.keyValueValue}>
                    {detail.co_encadrants.map((c) => c.nom).join(", ")}
                  </dd>
                </div>
              )}
              <div className={styles.keyValueRow}>
                <dt className={styles.keyValueLabel}>Statut</dt>
                <dd className={styles.keyValueValue}>
                  <StatusChip tone={statutConnu(detail.statut) ? "default" : "neutral"}>
                    {detail.statut_label}
                  </StatusChip>
                </dd>
              </div>

            </dl>
          </div>

        </div>
      </div>

      <div className={styles.actionBar}>
        <Link
          href={`/enseignant/encadres/${encodeURIComponent(detail.id)}/jalons`}
          className={styles.btnPrimary}
        >
          Voir les jalons
        </Link>
      </div>
    </div>
  );
}

export function EncadrementJalonsView({
  detail,
  backHref,
}: {
  detail: EncadrementDetailView;
  backHref: string;
}) {
  const router = useRouter();
  const nomComplet = `${detail.encadre.prenom} ${detail.encadre.nom}`;
  const [reponseEnCours, setReponseEnCours] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const ouvrirConversation = () => {
    router.push(`/enseignant/messages/reception?encadrement=${encodeURIComponent(detail.id)}`);
  };

  const repondreInvitation = async (reunionId: string, reponse: "confirmee" | "refusee") => {
    setReponseEnCours(reunionId);
    const res = await api.repondreInvitation(reunionId, reponse);
    setReponseEnCours(null);
    if (res.ok) {
      setToast(reponse === "confirmee" ? "Réunion acceptée : elle apparaît dans votre emploi du temps." : "Invitation refusée.");
      router.refresh();
    } else {
      setToast(res.message);
    }
  };

  return (
    <div className={styles.s2Panel}>
      <EnTetePilote
        title={nomComplet}
        subtitle={`${detail.encadre.matricule} · ${niveauAnneeCourt(detail.niveau, detail.annee)}`}
        backHref={backHref}
        backParent="Mes encadrés"
        right={
          <Link
            href={`/enseignant/encadres/${encodeURIComponent(detail.id)}/reunions/nouvelle`}
            className={styles.s2HeaderAction}
          >
            Planifier une réunion
          </Link>
        }
      />

      <div className={styles.s2Scroll}>
        <div className={styles.s2Grid}>
          <div>
            <dl className={styles.keyValueList}>
              <div className={styles.keyValueRow}>
                <dt className={styles.keyValueLabel}>Prochaine réunion</dt>
                <dd className={styles.keyValueValue}>
                  {detail.prochaine_reunion_label ? (
                    <>
                      {detail.prochaine_reunion_label}
                      {detail.prochaine_reunion_statut === "proposee" && (
                        <span
                          style={{
                            display: "block",
                            marginTop: 2,
                            fontSize: 13,
                            fontWeight: 500,
                            color: "var(--texte-secondaire)",
                          }}
                        >
                          En attente de confirmation
                        </span>
                      )}
                    </>
                  ) : (
                    <span style={{ fontWeight: 500, color: "var(--texte-secondaire)" }}>
                      Aucune réunion planifiée
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {detail.invitations.length > 0 && (
            <section aria-labelledby={`invitations-${detail.id}`}>
              <h2 id={`invitations-${detail.id}`} className={styles.sectionTitle}>
                Invitations reçues
              </h2>
              <ul className={styles.jalonsList}>
                {detail.invitations.map((inv) => (
                  <li key={inv.id} className={styles.jalonRow}>
                    <span className={styles.jalonIntitule}>
                      {formatReunionCourte(inv.date)} · {inv.debut}–{inv.fin} · {inv.libelle}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={reponseEnCours === inv.id}
                        onClick={() => void repondreInvitation(inv.id, "confirmee")}
                      >
                        Accepter
                      </button>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        disabled={reponseEnCours === inv.id}
                        onClick={() => void repondreInvitation(inv.id, "refusee")}
                      >
                        Refuser
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby={`jalons-${detail.id}`}>
            <h2 id={`jalons-${detail.id}`} className={styles.sectionTitle}>
              Prochains jalons
            </h2>
            {detail.jalons.length === 0 ? (
              <p className={styles.subtitle}>Aucun jalon planifié.</p>
            ) : (
              <ul className={styles.jalonsList}>
                {detail.jalons.map((j) => (
                  <li key={j.id} className={styles.jalonRow}>
                    <span className={`${styles.jalonIntitule} ${j.fait ? styles.jalonFait : ""}`}>
                      {j.intitule}
                    </span>
                    <span className={styles.jalonDate}>{j.echeance_label}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className={styles.actionBar}>
        <Link
          href={`/enseignant/encadres/${encodeURIComponent(detail.id)}/documents`}
          className={styles.btnSecondary}
        >
          Documents
        </Link>
        <button type="button" className={styles.btnSecondary} onClick={ouvrirConversation}>
          Messages
        </button>
      </div>
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

