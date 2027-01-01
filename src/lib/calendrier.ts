/**
 * Calendrier pédagogique : semestre, nombre de semaines, semaine courante et
 * journée de référence. Module client-safe ; les écrans le reçoivent depuis
 * la configuration en base (marque `extra.calendrier`) via `BrandProvider`
 * et les pages serveur.
 *
 * Aucune valeur n'est écrite en dur : si la configuration centrale ne fournit
 * pas un calendrier complet et valide, le calendrier actif est null et les
 * écrans affichent « Calendrier non configuré ».
 */

import { fuseauValide } from "./fuseau";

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

/** Libellé affiché quand le calendrier n'est pas fourni par le central. */
export const MESSAGE_CALENDRIER_NON_CONFIGURE = "Calendrier non configuré";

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

/**
 * Lit un calendrier central. Validation stricte : les quatre champs sont
 * obligatoires et cohérents. Retourne null si le calendrier est absent ou
 * incomplet (aucune valeur de repli).
 */
export function parseCalendrier(raw: unknown): CalendrierPedagogique | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const semestreDebut = dateIsoValide(r.semestreDebut);
  const dateReference = dateIsoValide(r.dateReference);
  const nombreRaw = typeof r.nombreSemaines === "number" ? r.nombreSemaines : Number(r.nombreSemaines);
  const semaineRaw = typeof r.semaineCourante === "number" ? r.semaineCourante : Number(r.semaineCourante);
  if (!semestreDebut || !dateReference) return null;
  // Semaines pédagogiques à partir de 1, sans plafond arbitraire.
  if (!Number.isInteger(nombreRaw) || nombreRaw < 1) return null;
  if (!Number.isInteger(semaineRaw) || semaineRaw < 1 || semaineRaw > nombreRaw) return null;
  return { semestreDebut, nombreSemaines: nombreRaw, semaineCourante: semaineRaw, dateReference };
}

/** Calendrier porté par la marque (configuration en base ou central). */
export function calendrierDepuisMarque(brand: {
  extra?: Record<string, unknown>;
}): CalendrierPedagogique | null {
  return parseCalendrier(brand.extra?.calendrier);
}

let actif: CalendrierPedagogique | null = null;

/** Pose le calendrier actif pour le rendu courant (serveur et client). */
export function setCalendrierActif(calendrier: CalendrierPedagogique | null): void {
  actif = calendrier;
}

/** Calendrier actif, ou null s'il n'est pas configuré. */
export function getCalendrierActif(): CalendrierPedagogique | null {
  return actif;
}

/**
 * Journée de référence du calendrier. Sans calendrier configuré, la date
 * du jour est utilisée (donnée d'horloge, pas une date pédagogique).
 */
export function todayFrom(calendrier: CalendrierPedagogique | null): Date {
  return calendrier ? dateDepuisIso(calendrier.dateReference) : new Date();
}

export type DateHeureFuseau = { date: string; minutes: number };

/**
 * Date ISO et minutes depuis minuit d'un instant, dans le fuseau configuré
 * (fourni par le central), quel que soit le fuseau du serveur. Retourne null
 * si le fuseau est absent ou invalide : aucun fuseau n'est codé en dur.
 */
export function dateHeureDansFuseau(
  instant: Date,
  fuseau: string | null | undefined,
): DateHeureFuseau | null {
  if (!fuseauValide(fuseau)) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: fuseau,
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
