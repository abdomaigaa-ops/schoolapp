"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { TableScroller } from "@/components/table-scroller";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { UiSelect } from "@/components/ui-select";
import type { SurveillanceView } from "@/features/doctorant/domain/capacites";
import styles from "../surveillances.module.css";

type Presence = "PRESENT" | "ABSENT";

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const normText = normalize(text);
  const normQuery = normalize(q);
  const index = normText.indexOf(normQuery);
  if (index < 0 || normText.length !== text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className={styles.highlight}>{text.slice(index, index + q.length)}</mark>
      {text.slice(index + q.length)}
    </>
  );
}

export function dateFr(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function dateCourte(iso: string): { jour: string; annee: string } {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return { jour: iso, annee: "" };
  return {
    jour: d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
    annee: d.toLocaleDateString("fr-FR", { year: "numeric" }),
  };
}

function tailleFr(taille: number): string {
  if (taille < 1024) return `${taille} o`;
  if (taille < 1024 * 1024) return `${Math.round(taille / 1024)} Ko`;
  return `${(taille / (1024 * 1024)).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

const codePropre = (ue: string) => ue.replace(/-/g, "");

const matiereCourte = (titre: string) => {
  const morceaux = titre.split(" et ");
  return morceaux.length > 1 ? morceaux[morceaux.length - 1].trim() : titre;
};

function typeExamen(intitule: string): string {
  return normalize(intitule).includes("controle continu") ? "Contrôle continu" : "Examen";
}

function SearchIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function SearchField({
  query,
  setQuery,
  placeholder,
  ariaLabel,
  inputRef,
}: {
  query: string;
  setQuery: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className={styles.searchWrap}>
      <span className={styles.searchIcon}>
        <SearchIcon />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoComplete="off"
        className={styles.searchInput}
      />
      {query ? (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            inputRef?.current?.focus();
          }}
          aria-label="Effacer la recherche"
          className={styles.searchClear}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}

/** Liste des surveillances — partagée entre l'Espace doctorant et l'Espace enseignant. */
export function SurveillancesListeView({
  basePath,
  titre,
  sousTitre,
  liste,
  texteVide,
}: {
  basePath: string;
  titre: string;
  sousTitre: string;
  liste: SurveillanceView[];
  texteVide: string;
}) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return liste;
    return liste.filter((s) =>
      [s.intitule, s.ue, s.ueTitre, s.salle, s.date, dateFr(s.date), s.surveillants.join(" ")].some((value) =>
        normalize(value).includes(q),
      ),
    );
  }, [liste, query]);

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery("");
      return;
    }
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 30);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  return (
    <>
      <header className={styles.head}>
        <div className={styles.headRow}>
          <div className={styles.headText}>
            <h1 className={styles.title}>{titre}</h1>
            <p className={styles.sub}>{sousTitre}</p>
          </div>
          <button
            type="button"
            onClick={toggleSearch}
            aria-label={searchOpen ? "Fermer la recherche" : "Rechercher une surveillance"}
            aria-expanded={searchOpen}
            className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleActive : ""}`}
          >
            <SearchIcon size={18} />
          </button>
          <div className={styles.searchDesktop}>
            <SearchField
              query={query}
              setQuery={setQuery}
              placeholder="Matière, date ou salle"
              ariaLabel="Rechercher une surveillance par matière, date ou salle"
            />
          </div>
        </div>
        {searchOpen ? (
          <div className={styles.searchMobile}>
            <SearchField
              inputRef={searchInputRef}
              query={query}
              setQuery={setQuery}
              placeholder="Matière, date ou salle"
              ariaLabel="Rechercher une surveillance par matière, date ou salle"
            />
            <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={styles.searchClose}>
              ×
            </button>
          </div>
        ) : null}
      </header>

      {liste.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>{texteVide}</p>
        </div>
      ) : (
        <div className={`${styles.tableWrap} ${styles.listWrap}`}>
          <TableScroller
            cols={["18%", "24%", "12%", "15%", "20%", "11%"]}
            className="flex-1 min-h-0 border-y"
            ariaLabel="Surveillances"
            tableClassName="notes-table"
            head={
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Matière</th>
                <th scope="col">Date</th>
                <th scope="col">Type</th>
                <th scope="col">Horaire</th>
                <th scope="col"><span className="sr-only">Ouvrir</span></th>
              </tr>
            }
          >
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className={styles.emptyRow}>
                  Aucune surveillance ne correspond à cette recherche.
                </td>
              </tr>
            ) : filtered.map((s) => {
              const d = dateCourte(s.date);
              return (
                <tr key={s.id} className={styles.listRow}>
                  <td className={styles.cellCode}>{codePropre(s.ue)}</td>
                  <td className={styles.cellMatiere}>{matiereCourte(s.ueTitre)}</td>
                  <td>
                    <span className={styles.dateMain}>{d.jour}</span>
                    <span className={styles.dateYear}>{d.annee}</span>
                  </td>
                  <td className={styles.cellType} title={s.intitule}>{typeExamen(s.intitule)}</td>
                  <td>
                    <span className={styles.timeMain}>{s.debut}–{s.fin}</span>
                    <span className={styles.meta}>{s.salle}</span>
                  </td>
                  <td className={styles.cellAction}>
                    <Link
                      href={`${basePath}/${encodeURIComponent(s.id)}`}
                      className={styles.openArrow}
                      aria-label={`Ouvrir la surveillance ${s.intitule}`}
                      title={`Ouvrir : ${s.intitule}`}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="9 6 15 12 9 18" />
                      </svg>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </TableScroller>
        </div>
      )}
    </>
  );
}

/** En-tête commun aux trois écrans d'une surveillance (consignes, appel, incident). */
function SurveillanceHead({
  backHref,
  backLabel,
  title,
  subtitle,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle: string;
}) {
  return (
    <EnTetePilote
      title={title}
      subtitle={subtitle}
      backHref={backHref}
      backParent={backLabel}
    />
  );
}

/** Écran 1 : consignes de la surveillance, à part entière. */
export function SurveillanceConsignesView({
  basePath,
  surv,
}: {
  basePath: string;
  surv: SurveillanceView;
}) {
  const subtitle = `${surv.ue} · ${dateFr(surv.date)} · ${surv.debut}–${surv.fin} · ${surv.salle}`;
  const infos: [string, string][] = [
    ["Date", dateFr(surv.date)],
    ["Horaire", `${surv.debut} – ${surv.fin}`],
    ["Salle", surv.salle],
    ["Effectif attendu", `${surv.effectif} étudiant${surv.effectif > 1 ? "s" : ""}`],
    ["Surveillants", surv.surveillants.join(", ")],
  ];

  return (
    <>
      <SurveillanceHead
        backHref={basePath}
        backLabel="Surveillances"
        title={surv.intitule}
        subtitle={subtitle}
      />

      <div className={styles.scrollZone}>
        <div className={styles.consignesWrap}>
          <section className={styles.card} aria-label="Informations de la séance">
            <h2 className={styles.cardTitle}>Consignes &amp; séance</h2>
            <dl className={styles.infoList}>
              {infos.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={styles.card} aria-label="Consignes">
            <h2 className={styles.cardTitle}>Consignes</h2>
            <p className={styles.consigneText}>{surv.consignes}</p>
          </section>
        </div>
      </div>

      <div className={styles.actions}>
        <Link
          href={`${basePath}/${encodeURIComponent(surv.id)}/appel`}
          className={`${styles.btn} ${styles.btnPrimary}`}
        >
          Faire l&apos;appel
        </Link>
      </div>
    </>
  );
}

function SubmitPresenceButton({ disabled = false }: { disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={disabled || pending} className={`${styles.btn} ${styles.btnPrimary}`}>
      {pending ? "Enregistrement…" : "Enregistrer la présence"}
    </button>
  );
}

/** Écran 2 : feuille de présence (faire l'appel). */
export function SurveillancePresenceView({
  basePath,
  surv,
  enregistre,
  etudiants,
  ok,
  erreur,
  presenceAction,
}: {
  basePath: string;
  surv: SurveillanceView;
  enregistre: Record<string, Presence>;
  etudiants: { id: string; matricule: string; nom: string; prenom: string }[];
  ok: boolean;
  erreur: string;
  presenceAction: (formData: FormData) => void | Promise<void>;
}) {
  const [statuses, setStatuses] = useState<Record<string, Presence>>(() => {
    const initial: Record<string, Presence> = {};
    for (const e of etudiants) initial[e.id] = enregistre[e.id] ?? "PRESENT";
    return initial;
  });
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const presentCount = etudiants.filter((e) => (statuses[e.id] ?? "PRESENT") === "PRESENT").length;
  const absentCount = etudiants.length - presentCount;

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return etudiants;
    return etudiants.filter((e) =>
      [e.matricule, e.nom, e.prenom].some((value) => normalize(value).includes(q)),
    );
  }, [etudiants, query]);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const presentCount = etudiants.filter((e) => (statuses[e.id] ?? "PRESENT") === "PRESENT").length;
  const absentCount = etudiants.length - presentCount;

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return etudiants;
    return etudiants.filter((e) =>
      [e.matricule, e.nom, e.prenom].some((value) => normalize(value).includes(q)),
    );
  }, [etudiants, query]);

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery("");
      return;
    }
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 30);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  const markAllPresent = () => {
    const next: Record<string, Presence> = {};
    for (const e of etudiants) next[e.id] = "PRESENT";
    setStatuses(next);
  };

  const baseDetail = `${basePath}/${encodeURIComponent(surv.id)}`;
  const subtitle = `${surv.ue} · ${dateFr(surv.date)} · ${surv.debut}–${surv.fin} · ${surv.salle}`;

  return (
    <form action={presenceAction} className="flex min-h-0 flex-1 flex-col">
      <header className={styles.head}>
        <div className={styles.headRow}>
          <div className={styles.headText}>
            <Link href={baseDetail} className={styles.backLink}>
              ← Consignes
            </Link>
            <h1 className={styles.title}>{surv.intitule}</h1>
            <p className={styles.sub}>{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={toggleSearch}
            aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un étudiant"}
            aria-expanded={searchOpen}
            className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleActive : ""}`}
          >
            <SearchIcon size={18} />
          </button>
          <div className={styles.searchDesktop}>
            <SearchField
              query={query}
              setQuery={setQuery}
              placeholder="Nom ou matricule"
              ariaLabel="Rechercher un étudiant par matricule, nom ou prénom"
            />
          </div>
        </div>
        {searchOpen ? (
          <div className={styles.searchMobile}>
            <SearchField
              inputRef={searchInputRef}
              query={query}
              setQuery={setQuery}
              placeholder="Nom ou matricule"
              ariaLabel="Rechercher un étudiant par matricule, nom ou prénom"
            />
            <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={styles.searchClose}>
              ×
            </button>
          </div>
        ) : null}
      </header>

      <div className={styles.stats} aria-live="polite">
        <div className={styles.statCounts}>
          <span className={styles.statPresent}>{presentCount} présents</span>
          <span className={styles.statAbsent}>{absentCount} absents</span>
        </div>
        <div className={styles.statButtons}>
          <Link href={baseDetail} className={styles.miniBtn}>
            Consignes
          </Link>
          <Link href={`${baseDetail}/incident`} className={styles.miniBtn}>
            Incident
          </Link>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <TableScroller
                      cols={["22%", "29%", "25%", "24%"]}
          className="flex-1 min-h-0 border-y"
          ariaLabel="Feuille de présence"
          tableClassName="notes-table"
          head={
            <tr>
              <th scope="col">Matricule</th>
              <th scope="col">Nom</th>
              <th scope="col">Prénom</th>
              <th scope="col">Présence</th>
            </tr>
          }
        >
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={4} className={styles.emptyRow}>
                Aucun étudiant ne correspond à cette recherche.
              </td>
            </tr>
          ) : filtered.map((e) => {
            const d = dateCourte(s.date);
            return (
              <tr key={e.id}>
                <td className={styles.cellMatricule}>
                  <Highlight text={e.matricule} query={query} />
                </td>
                <td className={styles.cellNom}>
                  <Highlight text={e.nom} query={query} />
                </td>
                <td className={styles.cellPrenom}>
                  <Highlight text={e.prenom} query={query} />
                </td>
                <td className={styles.cellPresence}>
                  <span className={styles.presenceWrap}>
                    <UiSelect
                      name={`presence_${e.id}`}
                      value={value}
                      onChange={(next) =>
                        setStatuses((previous) => ({
                          ...previous,
                          [e.id]: next === "ABSENT" ? "ABSENT" : "PRESENT",
                        }))
                      }
                      ariaLabel={`Présence de ${e.prenom} ${e.nom}`}
                      className={absent ? styles.presenceSelectAbsent : ""}
                      options={[
                        { value: "PRESENT", label: "Présent" },
                        { value: "ABSENT", label: "Absent" },
                      ]}
                    />
                  </span>
                </td>
              </tr>
            );
          })}
        </TableScroller>
      </div>

      {erreur ? (
        <div className={`${styles.result} ${styles.resultError}`} role="alert">
          <span>{erreur}</span>
        </div>
      ) : ok ? (
        <div className={styles.result} role="status">
          <span>Feuille de présence enregistrée.</span>
        </div>
      ) : null}

      <div className={styles.actions}>
        <SubmitPresenceButton disabled={ok} />
        <button type="button" onClick={markAllPresent} disabled={ok} className={`${styles.btn} ${styles.btnOutline}`}>
          Tout marquer présent
        </button>
      </div>
    </form>
  );
}

function SubmitIncidentButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={`${styles.btn} ${styles.btnPrimary}`}
    >
      {pending ? "Envoi…" : "Signaler l'incident"}
    </button>
  );
}

type AttachState =
  | { kind: "idle" }
  | { kind: "uploading"; nom: string; taille: number; pct: number }
  | { kind: "ready"; id: string; nom: string; taille: number }
  | { kind: "error"; message: string };

/** Écran 3 : signalement d'un incident, à part entière (description + pièce jointe). */
export function SurveillanceIncidentView({
  basePath,
  surv,
  incidents,
  ok,
  erreur,
  incidentAction,
}: {
  basePath: string;
  surv: SurveillanceView;
  ok: boolean;
  erreur: string;
  incidentAction: (formData: FormData) => void | Promise<void>;
}) {
  const [attach, setAttach] = useState<AttachState>({ kind: "idle" });
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const baseDetail = `${basePath}/${encodeURIComponent(surv.id)}`;
  const subtitle = `${surv.ue} · ${dateFr(surv.date)} · ${surv.debut}–${surv.fin} · ${surv.salle}`;

  useEffect(() => {
    return () => {
      xhrRef.current?.abort();
    };
  }, []);

  function upload(fichier: File) {
    xhrRef.current?.abort();
    setAttach({ kind: "uploading", nom: fichier.name, taille: fichier.size, pct: 0 });

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", `/api/v1/surveillances/${encodeURIComponent(surv.id)}/incident-piece`);
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as {
          id?: string;
          nom?: string;
          taille?: number;
          erreur?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.id) {
          setAttach({
            kind: "ready",
            id: data.id,
            nom: data.nom ?? fichier.name,
            taille: data.taille ?? fichier.size,
          });
        } else {
          setAttach({
            kind: "error",
            message: data.erreur?.message ?? "Téléversement impossible.",
          });
        }
      } catch {
        setAttach({ kind: "error", message: "Téléversement impossible." });
      }
    };
    xhr.onerror = () => {
      setAttach({ kind: "error", message: "Connexion interrompue. Réessayez." });
    };
    const body = new FormData();
    body.append("fichier", fichier);
    xhr.send(body);
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const fichier = event.target.files?.[0];
    event.target.value = "";
    if (fichier) upload(fichier);
  }

  const uploading = attach.kind === "uploading";
  const pieceId = attach.kind === "ready" ? attach.id : "";

  return (
    <form action={incidentAction} className="flex min-h-0 flex-1 flex-col">
      <SurveillanceHead
        backHref={`${baseDetail}/appel`}
        backLabel="Appel"
        title="Signaler un incident"
        subtitle={subtitle}
      />

      <div className={styles.scrollZone}>
        <div className={styles.consignesWrap}>
          <div className={styles.card}>
            <label htmlFor="incident-texte" className={styles.fieldLabelFirst}>
              Description de l&apos;incident
            </label>
            <textarea
              id="incident-texte"
              name="texte"
              rows={4}
              required
              placeholder="Décrivez ce qui s'est passé pendant la surveillance."
              className={styles.fieldTextarea}
            />

            <p className={styles.attachLabel}>Pièce jointe (PDF ou image, 10 Mo max — facultatif)</p>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              className={styles.attachInput}
              onChange={onPick}
              tabIndex={-1}
              aria-hidden="true"
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className={styles.attachInput}
              onChange={onPick}
              tabIndex={-1}
              aria-hidden="true"
            />
            <input type="hidden" name="piece_jointe_id" value={pieceId} />

            <div className={styles.attachBtns}>
              <button
                type="button"
                className={styles.attachBtn}
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
                <span>Importer un fichier</span>
              </button>
              <button
                type="button"
                className={styles.attachBtn}
                onClick={() => cameraRef.current?.click()}
                disabled={uploading}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
                <span>Prendre une photo</span>
              </button>
            </div>

            {attach.kind === "uploading" ? (
              <div className={styles.attachCard}>
                <div className={styles.attachMeta}>
                  <span className={styles.attachName} title={attach.nom}>{attach.nom}</span>
                  <span className={styles.attachSub}>{tailleFr(attach.taille)}</span>
                </div>
                <div className={styles.attachProgressRow}>
                  <div
                    className={styles.attachProgress}
                    role="progressbar"
                    aria-label="Progression de l'envoi"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={attach.pct}
                  >
                    <span className={styles.attachProgressBar} style={{ width: `${attach.pct}%` }} />
                  </div>
                  <span className={styles.attachProgressPct}>{attach.pct} %</span>
                </div>
              </div>
            ) : null}

            {attach.kind === "ready" ? (
              <div className={styles.attachCard}>
                <div className={styles.attachMeta}>
                  <span className={styles.attachName} title={attach.nom}>{attach.nom}</span>
                  <span className={styles.attachSub}>{tailleFr(attach.taille)} · prêt</span>
                </div>
                <button
                  type="button"
                  className={styles.attachBtnRemove}
                  aria-label="Retirer la pièce jointe"
                  onClick={() => setAttach({ kind: "idle" })}
                >
                  ×
                </button>
              </div>
            ) : null}

            {attach.kind === "error" ? (
              <p className={styles.attachError} role="alert">{attach.message}</p>
            ) : null}
          </div>

          {ok ? (
            <div className={styles.result} role="status">
              <span>Incident signalé à l&apos;administration.</span>
            </div>
          ) : null}
          {erreur ? (
            <div className={`${styles.result} ${styles.resultError}`} role="alert">
              <span>{erreur}</span>
            </div>
          ) : null}

          {incidents.length > 0 ? (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Incidents signalés</h2>
              <ul className={styles.incidentList} aria-label="Incidents signalés">
                {incidents.length === 0 ? null : incidents.map((i) => (
                  <li key={i.id} className={styles.incidentItem}>
                    {i.texte}
                    {i.pieceJointeId ? (
                      <a
                        href={`/api/v1/fichiers/${encodeURIComponent(i.pieceJointeId)}/contenu`}
                        className={styles.incidentLink}
                      >
                        Pièce jointe
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      <div className={styles.actions}>
        <SubmitIncidentButton disabled={uploading} />
        <Link href={`${baseDetail}/appel`} className={`${styles.btn} ${styles.btnOutline}`}>
          Annuler
        </Link>
      </div>
    </form>
  );
}
