/**
 * Calendrier pédagogique : semestre, nombre de semaines, semaine courante et
 * journée de référence. Module client-safe ; les écrans le reçoivent depuis
 * la configuration en base (marque `extra.calendrier`) via `BrandProvider`
 * et les pages serveur. Les valeurs par défaut ne servent qu'au repli si la
 * configuration est absente (tests, base vide).
 */

export type CalendrierPedagogique = {
  /** Date ISO du lundi de la semaine 1 (« 2026-09-28 »). */
  semestreDebut: string;
  /** Nombre de semaines pédagogiques du semestre. */
  nombreSemaines: number;
  /** Semaine ouverte par défaut. */
  semaineCourante: number;
  /** Journée de référence ISO (« 2026-12-17 »). */
  dateReference: string;
};

export const CALENDRIER_DEFAUT: CalendrierPedagogique = {
  semestreDebut: "2026-09-28",
  nombreSemaines: 14,
  semaineCourante: 12,
  dateReference: "2026-12-17",
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function dateIsoValide(value: unknown): string | null {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return null;
  const d = dateDepuisIso(value);
  return Number.isNaN(d.getTime()) ? null : value;
}

/** Interprète une date ISO (« YYYY-MM-DD ») à midi, sans décalage de fuseau. */
export function dateDepuisIso(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function parseCalendrier(raw: unknown): CalendrierPedagogique {
  if (!raw || typeof raw !== "object") return CALENDRIER_DEFAUT;
  const r = raw as Record<string, unknown>;
  const semestreDebut = dateIsoValide(r.semestreDebut) ?? CALENDRIER_DEFAUT.semestreDebut;
  const dateReference = dateIsoValide(r.dateReference) ?? CALENDRIER_DEFAUT.dateReference;
  const nombreRaw = typeof r.nombreSemaines === "number" ? r.nombreSemaines : Number(r.nombreSemaines);
  const nombreSemaines =
    Number.isInteger(nombreRaw) && nombreRaw >= 1 && nombreRaw <= 60
      ? nombreRaw
      : CALENDRIER_DEFAUT.nombreSemaines;
  const semaineRaw = typeof r.semaineCourante === "number" ? r.semaineCourante : Number(r.semaineCourante);
  const semaineCourante =
    Number.isInteger(semaineRaw) && semaineRaw >= 1 && semaineRaw <= nombreSemaines
      ? semaineRaw
      : CALENDRIER_DEFAUT.semaineCourante;
  return { semestreDebut, nombreSemaines, semaineCourante, dateReference };
}

/** Calendrier porté par la marque (configuration en base ou central). */
export function calendrierDepuisMarque(brand: { extra?: Record<string, unknown> }): CalendrierPedagogique {
  return parseCalendrier(brand.extra?.calendrier);
}

let actif: CalendrierPedagogique = CALENDRIER_DEFAUT;

/** Pose le calendrier actif pour le rendu courant (serveur et client). */
export function setCalendrierActif(calendrier: CalendrierPedagogique): void {
  actif = calendrier;
}

/** Calendrier actif (issu de la configuration en base dès qu'elle est lue). */
export function getCalendrierActif(): CalendrierPedagogique {
  return actif;
}

/** Journée de référence du calendrier actif. */
export function todayFrom(calendrier: CalendrierPedagogique): Date {
  return dateDepuisIso(calendrier.dateReference);
}

/** Fuseau de référence de l'établissement (Niger, UTC+1 toute l'année). */
export const FUSEAU_NIGER = "Africa/Niamey";

export type DateHeureNiger = { date: string; minutes: number };

/**
 * Date ISO et minutes depuis minuit d'un instant, dans le fuseau du Niger
 * (Africa/Niamey), quel que soit le fuseau du serveur (UTC ou autre).
 */
export function dateHeureAuNiger(instant: Date = new Date()): DateHeureNiger {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: FUSEAU_NIGER,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const valeur = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${valeur("year")}-${pad(valeur("month"))}-${pad(valeur("day"))}`,
    minutes: valeur("hour") * 60 + valeur("minute"),
  };
}
