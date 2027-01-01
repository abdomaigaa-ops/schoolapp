"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EDT_DAYS,
  jourParDefaut,
  longDayDate,
  longDayDateCapitalized,
  mondayOfWeek,
  roleLabel,
  semaineParDefaut,
  shortDayName,
  weeklyRangeLabel,
  weekOptionLabel,
} from "@/lib/teacher-schedule";
import {
  dateDepuisIso,
  dateHeureDansFuseau,
  getCalendrierActif,
  MESSAGE_CALENDRIER_NON_CONFIGURE,
} from "@/lib/calendrier";
import { getFuseauActif, setFuseauActif } from "@/lib/fuseau";
import type { SemainePedagogiqueView } from "@/lib/semaines"
import {
  CRENEAU_HEIGHT,
  HOURS_COLUMN_WIDTH,
  PAUSE_HEIGHT,
  addDays,
  isoDayOfDate,
  isoWeekKey,
  layoutGrille,
  parseIsoDate,
  toIsoDate,
  type GrilleResponse,
  type SeanceResponse,
  type SemaineResponse,
} from "@/lib/horaires-grid";
import styles from "@/app/enseignant/emploi-du-temps/teacher-edt.module.css";
import { UiSelect } from "@/components/ui-select";
import { BoutonRetour } from "@/components/bouton-retour";
import { EnTetePilote } from "@/components/en-tete-pilote";
import {
  EDT_ERROR_MESSAGES,
  classifyEdtStatus,
  type EdtErrorKind,
} from "@/lib/emploi-du-temps-errors";

class EdtLoadError extends Error {
  kind: EdtErrorKind;
  constructor(kind: EdtErrorKind) {
    super(kind);
    this.name = "EdtLoadError";
    this.kind = kind;
  }
}

/** Date ISO du jour réel dans le fuseau configuré, sinon la date fournie par le serveur, sinon l'horloge locale. */
function isoAujourdhui(fuseau: string | null, repli: string | null): string {
  if (fuseau) {
    const dh = dateHeureDansFuseau(new Date(), fuseau);
    if (dh) return dh.date;
  }
  return repli ?? toIsoDate(new Date());
}

function isGrilleResponse(value: unknown): value is GrilleResponse {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<GrilleResponse>;
  return Array.isArray(v.elements) && Array.isArray(v.jours);
}


function IconCancel() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" />
    </svg>
  );
}

function IconSwap() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h14l-3-3M20 16H6l3 3" />
    </svg>
  );
}

function IconReport() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.6-6.3M21 4v5h-5" />
    </svg>
  );
}

function IconMakeup() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

type SlotTime = { debut: string; fin: string; ordre: number };

function timeOfSeance(seance: SeanceResponse, byId: Map<string, { debut: string; fin: string; ordre: number; type: string }>): SlotTime {
  if (seance.horaire) return { ...seance.horaire, ordre: 999 };
  const item = byId.get(seance.creneau_id);
  if (item && item.type === "creneau") return { debut: item.debut, fin: item.fin, ordre: item.ordre };
  return { debut: "", fin: "", ordre: 999 };
}

function codePropre(code: string): string {
  return code.replace(/-/g, "");
}

function originText(origine: SeanceResponse["origine"]): string | null {
  if (origine === "enseignant") return "À la demande de l'enseignant";
  if (origine === "administration") return "Décision de l'administration";
  return null;
}

function typeLabelEtudiant(kind: string): string {
  const k = kind.trim().toUpperCase();
  if (k === "CM") return "Cours magistral";
  if (k === "TD") return "Travaux dirigés";
  if (k === "TP") return "Travaux pratiques";
  return kind;
}

function seanceTitle(seance: SeanceResponse, time: SlotTime): string {
  const parts = [`${time.debut}–${time.fin}`, codePropre(seance.matiere_code), seance.matiere_nom];
  if (seance.statut === "annulee") parts.push("Annulée");
  if (seance.statut === "salle_changee" && seance.ancienne_salle) {
    parts.push(`Salle changée : ${seance.ancienne_salle} → ${seance.salle}`);
  }
  if (seance.statut === "reportee") parts.push("Reportée");
  if (seance.motif) parts.push(seance.motif);
  const origin = originText(seance.origine);
  if (origin) parts.push(origin);
  if (seance.rattrapage?.prevu) parts.push("Séance à rattraper");
  return parts.join(" · ");
}

function RoomChangeLine({ oldRoom, room, className }: { oldRoom: string; room: string; className: string }) {
  return (
    <span className={className}>
      <s className={styles.oldRoom}>{oldRoom}</s>
      <span aria-hidden="true" className={styles.roomArrow}>
        →
      </span>
      <span className={styles.newRoom}>{room}</span>
    </span>
  );
}

export function EmploiDuTempsView({
  variant,
  apiBase,
  baseHref,
  footerText,
  loginHref,
  backHref,
  backParent,
  semaines,
  aujourdhui,
  initialWeek,
  initialGrille,
  initialSeances,
}: {
  variant: "enseignant" | "etudiant";
  apiBase: string;
  baseHref: string;
  footerText: string;
  loginHref: string;
  backHref?: string;
  backParent?: string;
  /** Semaines reçues du central (affichées seulement). Vide : repli calendrier. */
  semaines?: SemainePedagogiqueView[];
  /** Date du jour réelle (ISO) calculée côté serveur dans le fuseau configuré. */
  aujourdhui?: string;
  /** Semaine et données préchargées côté serveur : affichage immédiat, sans attente. */
  initialWeek?: number;
  initialGrille?: GrilleResponse | null;
  initialSeances?: SeanceResponse[] | null;
}) {
  const calendrier = getCalendrierActif();
  // B4 : la liste des semaines vient du central. On n'affiche que les
  // semaines reçues comme affichées ; le numéro est celui reçu (1 à N).
  // Semaines : liste reçue du central en priorité. Sans liste reçue, seules
  // les semaines d'un calendrier central configuré sont proposées ; sinon
  // aucune semaine n'est inventée (« Calendrier non configuré »).
  const weeks = useMemo(
    () =>
      semaines && semaines.length > 0
        ? semaines.map((s) => ({
            value: s.numero,
            label: `Semaine ${s.numero} · ${weeklyRangeLabel(s.dateDebut, s.dateFin)}`,
            displayLabel: `Semaine ${s.numero}`,
            dateDebut: s.dateDebut,
          }))
        : calendrier
          ? Array.from({ length: calendrier.nombreSemaines }, (_, i) => {
              const value = i + 1;
              return { value, label: weekOptionLabel(value, calendrier), displayLabel: `Semaine ${value}` };
            })
          : [],
    [semaines, calendrier],
  );
  const mondayFor = useCallback(
    (numero: number): Date | null => {
      const recue = semaines?.find((s) => s.numero === numero);
      if (recue) return dateDepuisIso(recue.dateDebut);
      const option = weeks.find((w) => w.value === numero);
      if (option && "dateDebut" in option && option.dateDebut) return dateDepuisIso(option.dateDebut as string);
      return mondayOfWeek(numero, calendrier);
    },
    [semaines, weeks, calendrier],
  );
  const [todayIso, setTodayIso] = useState<string>(() => isoAujourdhui(null, aujourdhui ?? null));
  const today = useMemo(() => dateDepuisIso(todayIso), [todayIso]);
  const currentWeek = useMemo(
    () => semaineParDefaut(semaines, today, calendrier),
    [semaines, calendrier, today],
  );
  const [week, setWeek] = useState(initialWeek ?? currentWeek);
  const sameDayDate = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const [selectedDay, setSelectedDay] = useState<number>(() => jourParDefaut(mondayFor(week), today));

  const [grille, setGrille] = useState<GrilleResponse | null>(initialGrille ?? null);
  const [seances, setSeances] = useState<SeanceResponse[]>(initialSeances ?? []);
  const [loading, setLoading] = useState(!initialGrille);
  const [error, setError] = useState<EdtErrorKind | null>(null);

  const grilleRef = useRef<GrilleResponse | null>(initialGrille ?? null);
  const etagRef = useRef<string | null>(null);
  const gridWeekRef = useRef<string | null>(
    initialGrille ? isoWeekKey(mondayFor(initialWeek ?? currentWeek) ?? new Date()) : null,
  );
  const requestIdRef = useRef(0);

  const loadData = useCallback(async (targetWeek: number, options?: { silent?: boolean; forceGrid?: boolean }) => {
    const silent = Boolean(options?.silent);
    const monday = mondayFor(targetWeek);
    if (!monday) {
      setLoading(false);
      return;
    }
    const date = toIsoDate(monday);
    const semaine = isoWeekKey(monday);
    const requestId = ++requestIdRef.current;

    if (!silent) setLoading(true);

    try {
      const headers: Record<string, string> = {};
      if (!options?.forceGrid && gridWeekRef.current === semaine && etagRef.current) {
        headers["If-None-Match"] = etagRef.current;
      }
      let gridResponse: Response;
      let weekResponse: Response;
      try {
        [gridResponse, weekResponse] = await Promise.all([
          fetch(`/api/v1/horaires/grille?date=${date}`, { headers, cache: "no-store" }),
          fetch(`${apiBase}?semaine=${semaine}`, { cache: "no-store" }),
        ]);
      } catch {
        throw new EdtLoadError("network");
      }
      if (requestId !== requestIdRef.current) return;

      const gridClass = classifyEdtStatus(gridResponse.status);
      const weekClass = classifyEdtStatus(weekResponse.status);
      if (gridClass === "session" || weekClass === "session") {
        setLoading(false);
        setError("session");
        if (typeof window !== "undefined") window.location.assign(loginHref);
        return;
      }

      let nextGrille = grilleRef.current;
      if (gridClass === "ok") {
        let parsed: unknown;
        try {
          parsed = await gridResponse.json();
        } catch {
          throw new EdtLoadError("invalid");
        }
        if (!isGrilleResponse(parsed)) throw new EdtLoadError("invalid");
        nextGrille = parsed;
        // Fuseau horaire fourni par la grille reçue du central (jamais en dur).
        setFuseauActif(parsed.fuseau);
        const etag = gridResponse.headers.get("ETag");
        if (etag) etagRef.current = etag;
        gridWeekRef.current = semaine;
        grilleRef.current = nextGrille;
      } else if (gridClass !== "not-modified") {
        throw new EdtLoadError(gridClass);
      }
      if (!nextGrille) throw new EdtLoadError("invalid");
      if (weekClass === "no-grid") throw new EdtLoadError("no-grid");
      if (weekClass !== "ok") throw new EdtLoadError(weekClass === "not-modified" ? "invalid" : weekClass);

      let weekData: SemaineResponse;
      try {
        weekData = (await weekResponse.json()) as SemaineResponse;
      } catch {
        throw new EdtLoadError("invalid");
      }
      if (!weekData || (weekData.seances !== undefined && !Array.isArray(weekData.seances))) {
        throw new EdtLoadError("invalid");
      }
      if (requestId !== requestIdRef.current) return;

      setGrille(nextGrille);
      setSeances(weekData.seances ?? []);
      setError(null);
      setLoading(false);
    } catch (caught) {
      if (requestId !== requestIdRef.current) return;
      setLoading(false);
      setError(caught instanceof EdtLoadError ? caught.kind : "invalid");
    }
  }, [apiBase, loginHref, mondayFor]);

  useEffect(() => {
    void loadData(week, { silent: grilleRef.current !== null });
  }, [week, loadData]);

  // Si la date du jour change (minuit), la semaine par défaut suit.
  useEffect(() => {
    setWeek((prev) => (prev === currentWeek ? prev : currentWeek));
  }, [currentWeek]);

  useEffect(() => {
    const lundi = mondayFor(week);
    if (!lundi) {
      setSelectedDay(1);
      return;
    }
    const jour = EDT_DAYS.find((d) => sameDayDate(addDays(lundi, d.day - 1), today));
    setSelectedDay(jour?.day ?? 1);
  }, [week, mondayFor, today]);

  // Date du jour réelle dans le fuseau de la grille ; rafraîchie chaque minute.
  useEffect(() => {
    const maj = () => {
      const next = isoAujourdhui(getFuseauActif(), aujourdhui ?? null);
      setTodayIso((prev) => (prev === next ? prev : next));
    };
    maj();
    const id = window.setInterval(maj, 60_000);
    return () => window.clearInterval(id);
  }, [grille?.fuseau, aujourdhui]);

  useEffect(() => {
    const revalidate = () => void loadData(week, { silent: true });
    window.addEventListener("focus", revalidate);
    const id = window.setInterval(revalidate, 5 * 60 * 1000);
    return () => {
      window.removeEventListener("focus", revalidate);
      window.clearInterval(id);
    };
  }, [week, loadData]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;
    const source = new EventSource("/api/v1/horaires/evenements");
    source.addEventListener("grille.mise_a_jour", () => {
      etagRef.current = null;
      void loadData(week, { silent: true, forceGrid: true });
    });
    return () => source.close();
  }, [week, loadData]);

  const errorMessage = error ? EDT_ERROR_MESSAGES[error] : null;
  const handleErrorAction = () => {
    if (error === "session") {
      if (typeof window !== "undefined") window.location.assign(loginHref);
      return;
    }
    void loadData(week, { forceGrid: true });
  };
  const errorActionLabel = error === "session" ? "Se reconnecter" : "Réessayer";

  const layout = useMemo(() => (grille ? layoutGrille(grille.elements) : null), [grille]);

  const monday = useMemo(() => mondayFor(week), [week, mondayFor]);
  const sectionLabel = (day: number): string => {
    if (!monday) return "";
    const date = addDays(monday, day - 1);
    if (sameDayDate(date, today)) return `Aujourd'hui · ${longDayDate(date)}`;
    const demain = new Date(today);
    demain.setDate(demain.getDate() + 1);
    if (sameDayDate(date, demain)) return `Demain · ${longDayDate(date)}`;
    return longDayDateCapitalized(date);
  };

  const mobileSeances = useMemo(() => {
    if (!layout) return [];
    return seances
      .filter((seance) => isoDayOfDate(seance.date) === selectedDay)
      .slice()
      .sort((a, b) => timeOfSeance(a, layout.byId).ordre - timeOfSeance(b, layout.byId).ordre || a.matiere_code.localeCompare(b.matiere_code));
  }, [seances, layout, selectedDay]);

  const onSelectDay = (day: number) => {
    setSelectedDay(day);
    const scroller = document.querySelector<HTMLElement>(`.${styles.listScroll}`);
    scroller?.scrollTo({ top: 0 });
  };

  const jours = grille?.jours ?? [];
  const columnsTemplate = `${HOURS_COLUMN_WIDTH}px repeat(${Math.max(jours.length, 1)}, minmax(0, 1fr))`;
  const renderGrid = () => {
    if (!monday) {
      return (
        <div className={styles.gridError}>
          <p>{MESSAGE_CALENDRIER_NON_CONFIGURE}.</p>
        </div>
      );
    }
    if (!grille || !layout) return null;
    if (grille.elements.length === 0) {
      return (
        <div className={styles.gridError}>
          <p>La grille horaire reçue est vide.</p>
          <button type="button" className={styles.retryBtn} onClick={() => void loadData(week, { forceGrid: true })}>
            Réessayer
          </button>
        </div>
      );
    }
    const creneaux = layout.creneaux;
    const horsGrille = seances.filter((seance) => !layout.byId.has(seance.creneau_id) || layout.byId.get(seance.creneau_id)?.type !== "creneau");
    const dayColumns = jours.map((day) => ({
      day,
      date: addDays(monday, day - 1),
    }));

    return (
      <div className={styles.gridTable}>
        <div className={styles.gridHeadRow} style={{ gridTemplateColumns: columnsTemplate }}>
          <span className={styles.gridHeadTime}>Horaire</span>
          {dayColumns.map(({ day, date }) => (
            <span key={day} className={styles.gridHeadDay}>
              {shortDayName(day)} {date.getDate()}
            </span>
          ))}
        </div>

        <div className={styles.gridBody} style={{ height: layout.totalHeight }}>
          {layout.pauses.map((pause) => (
            <span
              key={pause.id}
              className={styles.pauseBand}
              style={{ top: pause.top, height: PAUSE_HEIGHT }}
              aria-hidden="true"
            />
          ))}

          <div className={styles.gridHoursCol} style={{ width: HOURS_COLUMN_WIDTH }} aria-hidden="true">
            {creneaux.map((creneau) => (
              <div key={creneau.id} className={styles.gridHourCell} style={{ top: creneau.top, height: creneau.height }}>
                <span className={styles.gridHourStart}>{creneau.debut}</span>
                <span className={styles.gridHourEnd}>{creneau.fin}</span>
              </div>
            ))}
          </div>

          {dayColumns.map(({ day }, colIndex) => {
            const daySeances = seances.filter((seance) => isoDayOfDate(seance.date) === day);
            return (
              <div
                key={day}
                className={styles.gridDayCol}
                style={{ left: `calc(${HOURS_COLUMN_WIDTH}px + (100% - ${HOURS_COLUMN_WIDTH}px) * ${colIndex} / ${Math.max(dayColumns.length, 1)})`, width: `calc((100% - ${HOURS_COLUMN_WIDTH}px) / ${Math.max(dayColumns.length, 1)})` }}
              >
                {daySeances.map((seance) => {
                  const item = layout.byId.get(seance.creneau_id);
                  if (!item || item.type !== "creneau") return null;
                  const codeLine = `${codePropre(seance.matiere_code)} · ${seance.type}`;
                  const stateClass =
                    seance.statut === "annulee"
                      ? styles.gridBlockCancelled
                      : seance.statut === "salle_changee"
                        ? styles.gridBlockRoomChanged
                        : seance.statut === "reportee"
                          ? styles.gridBlockRoomChanged
                          : "";
                  return (
                    <Link
                      key={seance.id}
                      href={seance.lien ?? `${baseHref}/${seance.id}`}
                      className={`${styles.gridBlock} ${stateClass}`}
                      style={{ top: item.top + 3, height: item.height - 6 }}
                      title={seanceTitle(seance, timeOfSeance(seance, layout.byId))}
                    >
                      {seance.statut === "annulee" ? (
                        <>
                          <span className={styles.gridBlockCode}>{codeLine}</span>
                          <span className={`${styles.gridBlockTitle} ${styles.struck}`}>{seance.matiere_nom}</span>
                          <span className={`${styles.gridState} ${styles.gridStateRed}`}>
                            <IconCancel /> Annulée
                          </span>
                          {seance.rattrapage?.prevu ? (
                            <span className={styles.gridMakeup}>
                              <IconMakeup /> Séance à rattraper
                            </span>
                          ) : null}
                          {originText(seance.origine) ? (
                            <span className={styles.gridChangeOrigin}>{originText(seance.origine)}</span>
                          ) : null}
                        </>
                      ) : seance.statut === "salle_changee" && seance.ancienne_salle ? (
                        <>
                          <span className={styles.gridBlockCode}>{codeLine}</span>
                          <span className={styles.gridBlockTitle}>{seance.matiere_nom}</span>
                          <RoomChangeLine oldRoom={seance.ancienne_salle} room={seance.salle} className={styles.gridBlockRoomLine} />
                          <span className={`${styles.gridState} ${styles.gridStateAmber}`}>
                            <IconSwap /> Salle changée
                          </span>
                          {seance.motif ? <span className={styles.gridChangeOrigin}>{seance.motif}</span> : null}
                        </>
                      ) : seance.statut === "reportee" ? (
                        <>
                          <span className={styles.gridBlockCode}>{codeLine}</span>
                          <span className={styles.gridBlockTitle}>{seance.matiere_nom}</span>
                          <span className={styles.gridBlockRoom}>{seance.salle}</span>
                          <span className={`${styles.gridState} ${styles.gridStateAmber}`}>
                            <IconReport /> Reportée
                          </span>
                          {seance.motif ? <span className={styles.gridChangeOrigin}>{seance.motif}</span> : null}
                        </>
                      ) : (
                        <>
                          <span className={styles.gridBlockCode}>{codeLine}</span>
                          <span className={styles.gridBlockTitle}>{seance.matiere_nom}</span>
                          <span className={styles.gridBlockRoom}>
                            {seance.salle}
                            {(seance.type === "TD" || seance.type === "TP") && seance.groupe ? ` · Gr. ${seance.groupe}` : ""}
                          </span>
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}

          {layout.pauses.map((pause) => (
            <span
              key={`label-${pause.id}`}
              className={styles.pauseLabel}
              style={{ top: pause.top + PAUSE_HEIGHT / 2 }}
              aria-hidden="true"
            >
              <span className={styles.pauseLabelText}>{pause.libelle.trim() || "Pause"}</span>
            </span>
          ))}

          {layout.items.map((item) => (
            <span key={`h-${item.id}`} className={styles.gridHLine} style={{ top: item.top }} aria-hidden="true" />
          ))}
          <span className={styles.gridHLine} style={{ top: layout.totalHeight - 1 }} aria-hidden="true" />

          {dayColumns.map(({ day }, colIndex) => (
            <span
              key={`v-${day}`}
              className={styles.gridVLine}
              style={{ left: `calc(${HOURS_COLUMN_WIDTH}px + (100% - ${HOURS_COLUMN_WIDTH}px) * ${colIndex} / ${Math.max(dayColumns.length, 1)})` }}
              aria-hidden="true"
            />
          ))}

          {horsGrille.length > 0 ? (
            <div className={styles.horsGrille} style={{ top: layout.totalHeight }}>
              <span className={styles.horsGrilleTitle}>Hors grille</span>
              {horsGrille.map((seance) => (
                <Link key={seance.id} href={seance.lien ?? `${baseHref}/${seance.id}`} className={styles.horsGrilleItem}>
                  {seance.horaire ? `${seance.horaire.debut}–${seance.horaire.fin} · ` : ""}
                  {codePropre(seance.matiere_code)} {seance.matiere_nom}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <section className={`page ${styles.pageWrap}`}>
      <EnTetePilote
        title="Emploi du temps"
        subtitle={grille?.changement_au ? `Les horaires changent à partir du ${formatFrDate(grille.changement_au)}.` : undefined}
        backHref={backHref}
        backParent={backParent}
        right={
          <div className={styles.weekSelectWrap}>
            <UiSelect
              variant="pill"
              id="edt-semaine"
              value={String(week)}
              onChange={(v) => setWeek(Number(v))}
              ariaLabel="Choisir la semaine"
              options={weeks.map((item) => ({ value: String(item.value), label: item.label, displayLabel: item.displayLabel }))}
              className="!min-h-0 !h-8"
            />
          </div>
        }
      />

      {weeks.length === 0 ? (
        <p className={styles.emptyWeek}>{MESSAGE_CALENDRIER_NON_CONFIGURE}.</p>
      ) : null}

      <div className={styles.dayTabs} role="tablist" aria-label="Jours de la semaine">
          {monday ? EDT_DAYS.map((day) => {
            const date = addDays(monday, day.day - 1);
            const active = selectedDay === day.day;
            return (
              <button
                key={day.day}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectDay(day.day)}
                className={styles.dayTab}
              >
                <span className={styles.dayTabName}>{day.court}</span>
                <span className={styles.dayTabNum}>{date.getDate()}</span>
              </button>
            );
          }) : null}
        </div>

      <div className={styles.listScroll}>
        {loading && !grille ? null : error && !grille ? (
          <div className={styles.gridError}>
            <p>{errorMessage}</p>
            <button type="button" className={styles.retryBtn} onClick={handleErrorAction}>
              {errorActionLabel}
            </button>
          </div>
        ) : mobileSeances.length === 0 ? (
          <p className={styles.emptyWeek}>
            {seances.length === 0 ? "Aucune séance cette semaine." : "Aucune séance ce jour."}
          </p>
        ) : (
          <>
            <section id={`edt-jour-${selectedDay}`} aria-label={sectionLabel(selectedDay)}>
              <h2 className={styles.daySectionTitle}>{sectionLabel(selectedDay)}</h2>
              <ul className={styles.sessionList}>
                {mobileSeances.map((seance) => {
                  const time = layout ? timeOfSeance(seance, layout.byId) : { debut: seance.horaire?.debut ?? "", fin: seance.horaire?.fin ?? "", ordre: 0 };
                  const metaParts = [time.fin, seance.salle];
                  if (seance.type.toUpperCase() !== "CM" && seance.groupe) metaParts.push(`Gr. ${seance.groupe}`);
                  return (
                    <li key={seance.id} className={styles.sessionItem}>
                      <Link
                        href={seance.lien ?? `${baseHref}/${seance.id}`}
                        className={`${styles.sessionLink} ${styles.sessionLinkAligned} ${seance.statut === "annulee" ? styles.sessionLinkCancelled : ""}`}
                        title={seanceTitle(seance, time)}
                      >
                        <span className={styles.sessionTime}>{time.debut}</span>
                        <span className={styles.sessionMain}>
                          <span className={styles.sessionCode}>{codePropre(seance.matiere_code)}</span>
                          <span className={`${styles.sessionTitle} ${seance.statut === "annulee" ? styles.struck : ""}`}>
                            {seance.matiere_nom}
                          </span>
                          {seance.statut === "salle_changee" && seance.ancienne_salle ? (
                            <RoomChangeLine oldRoom={seance.ancienne_salle} room={seance.salle} className={styles.sessionRoomLine} />
                          ) : (
                            <span className={styles.sessionMeta}>{metaParts.filter(Boolean).join(" · ")}</span>
                          )}
                          {seance.statut !== "normale" ? (
                            <span className={styles.sessionStateLine}>
                              {originText(seance.origine) ? <span className={styles.sessionOrigin}>{originText(seance.origine)}</span> : null}
                              {seance.rattrapage?.prevu ? (
                                <span className={styles.sessionMakeup}>
                                  <IconMakeup /> Séance à rattraper
                                </span>
                              ) : null}
                            </span>
                          ) : null}
                        </span>
                        {seance.statut === "annulee" ? (
                          <span className={`${styles.sessionBadge} ${styles.sessionBadgeCancel}`}>
                            <IconCancel /> Annulée
                          </span>
                        ) : seance.statut === "salle_changee" ? (
                          <span className={`${styles.sessionBadge} ${styles.sessionBadgeAmber}`}>
                            <IconSwap /> Salle changée
                          </span>
                        ) : seance.statut === "reportee" ? (
                          <span className={`${styles.sessionBadge} ${styles.sessionBadgeAmber}`}>
                            <IconReport /> Reportée
                          </span>
                        ) : (
                          <span className={styles.sessionTypeLabel}>
                            {variant === "enseignant" ? roleLabel(seance.type) : typeLabelEtudiant(seance.type)}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
            <p className={styles.hint}>Touchez une séance pour ses détails.</p>
          </>
        )}
      </div>

      <div className={styles.gridWrap} aria-label="Grille de la semaine">
        {error && grille ? (
          <div className={styles.gridErrorBar} role="alert">
            <span>{errorMessage}</span>
            <button type="button" className={styles.retryBtn} onClick={handleErrorAction}>
              {errorActionLabel}
            </button>
          </div>
        ) : null}
        {loading && !grille ? null : error && !grille ? (
          <div className={styles.gridError}>
            <p>{errorMessage}</p>
            <button type="button" className={styles.retryBtn} onClick={handleErrorAction}>
              {errorActionLabel}
            </button>
          </div>
        ) : (
          renderGrid()
        )}
      </div>

      <footer className={styles.footer}>
        <p>{footerText}</p>
      </footer>
    </section>
  );
}

function formatFrDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}
