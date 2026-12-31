/**
 * Dates et heures en français, dans le fuseau configuré par le central
 * (`getFuseauActif`, issu de la grille horaire). Aucun fuseau n'est codé en
 * dur ; sans fuseau configuré, le fuseau local du moteur est utilisé.
 * Fonctions pures, utilisables côté serveur et côté client.
 */

import { getFuseauActif } from "@/lib/fuseau";

const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURTS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const MOIS_LONGS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
const MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

type DateParts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

function partsFormatter(): Intl.DateTimeFormat | null {
  if (typeof Intl === "undefined") return null;
  const fuseau = getFuseauActif();
  return new Intl.DateTimeFormat("en-GB", {
    ...(fuseau ? { timeZone: fuseau } : {}),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** Parties calendaires d'une Date dans le fuseau actif configuré. */
export function partsNiamey(date: Date): DateParts {
  const formatter = partsFormatter();
  if (formatter) {
    const parts = formatter.formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const year = get("year");
    const month = get("month");
    const day = get("day");
    const hour = get("hour") === 24 ? 0 : get("hour");
    return { year, month, day, hour, minute: get("minute"), weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
  }
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    weekday: date.getUTCDay(),
  };
}

function pad2(v: number): string {
  return String(v).padStart(2, "0");
}

/** Date du jour à Niamey au format « YYYY-MM-DD ». */
export function aujourdhuiIso(now: Date = new Date()): string {
  const p = partsNiamey(now);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Heure Niamey « HH:mm ». */
export function heureNiamey(date: Date): string {
  const p = partsNiamey(date);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** Construit un ISO 8601 avec décalage +01:00 à partir d'un jour et d'une heure. */
export function isoDepuisJourHeure(jour: string, heure: string): string {
  const h = /^\d{2}:\d{2}/.test(heure) ? heure.slice(0, 5) : "00:00";
  return `${jour}T${h}:00+01:00`;
}

type JourParts = { year: number; month: number; day: number; weekday: number };

function jourParts(isoJour: string): JourParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoJour);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

function jourDeDate(date: Date): string {
  const p = partsNiamey(date);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** « Mardi 22 décembre » (jour de semaine + jour + mois en toutes lettres). */
export function formatDateLongue(isoJour: string): string {
  const j = jourParts(isoJour);
  if (!j) return isoJour;
  const nom = JOURS_LONGS[j.weekday] ?? "";
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${j.day} ${MOIS_LONGS[j.month - 1] ?? ""}`;
}

/** « Mar. 22 déc. » */
export function formatDateCourte(isoJour: string): string {
  const j = jourParts(isoJour);
  if (!j) return isoJour;
  return `${JOURS_COURTS[j.weekday] ?? ""} ${j.day} ${MOIS_COURTS[j.month - 1] ?? ""}`;
}

/** « 22 déc. » */
export function formatJourMois(isoJour: string): string {
  const j = jourParts(isoJour);
  if (!j) return isoJour;
  return `${j.day} ${MOIS_COURTS[j.month - 1] ?? ""}`;
}

/** « Mar. 22 déc. · 10:00 » à partir d'un ISO avec décalage ou d'un jour + heure. */
export function formatReunionCourte(iso: string, heure?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const jour = jourDeDate(d);
  const h = heure ?? heureNiamey(d);
  return `${formatDateCourte(jour)} · ${h}`;
}

/** « 15 janv. » ; sans date précise, le libellé fourni (« Mars »). */
export function formatJalonDate(echeance: string | null, libelle?: string | null): string {
  if (libelle && libelle.trim()) return libelle.trim();
  if (!echeance) return "";
  const d = new Date(echeance);
  if (Number.isNaN(d.getTime())) return echeance;
  return formatJourMois(jourDeDate(d));
}

/** Date et heure complètes : « 19 déc. 2026 · 09:12 ». */
export function formatDateHeureComplete(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = partsNiamey(d);
  return `${p.day} ${MOIS_COURTS[p.month - 1] ?? ""} ${p.year} · ${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** Heure courte d'un message : « 09:12 ». */
export function formatHeureMessage(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return heureNiamey(d);
}

function ecartJours(iso: string, now: Date): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  const a = partsNiamey(d);
  const b = partsNiamey(now);
  const ta = Date.UTC(a.year, a.month - 1, a.day);
  const tb = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((ta - tb) / 86_400_000);
}

/** Heure d'une ligne de conversation : « 09:44 », « Hier », « Lun. », « 15 déc. ». */
export function conversationTimeLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = ecartJours(iso, now);
  if (diff === 0) return heureNiamey(d);
  if (diff === -1) return "Hier";
  if (diff > -7 && diff < 0) {
    const p = partsNiamey(d);
    return JOURS_COURTS[p.weekday] ?? "";
  }
  const p = partsNiamey(d);
  return `${p.day} ${MOIS_COURTS[p.month - 1] ?? ""}`;
}

/** Séparateur de date dans la conversation : « Aujourd'hui », « Hier », « Lundi 15 décembre ». */
export function daySeparatorLabel(iso: string, now: Date): string {
  const diff = ecartJours(iso, now);
  if (diff === 0) return "Aujourd'hui";
  if (diff === -1) return "Hier";
  const d = new Date(iso);
  const p = partsNiamey(d);
  const nom = JOURS_LONGS[p.weekday] ?? "";
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${p.day} ${MOIS_LONGS[p.month - 1] ?? ""}`;
}

/** « Aujourd'hui · 14:32 », « Hier · 18:20 », sinon « 05/12/2026 · 09:12 » (notifications). */
export function notificationDateLabel(iso: string, now: Date | null): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (!now) {
    const p = partsNiamey(d);
    return `${pad2(p.day)}/${pad2(p.month)}/${p.year} · ${pad2(p.hour)}:${pad2(p.minute)}`;
  }
  const p = partsNiamey(d);
  const time = `${pad2(p.hour)}:${pad2(p.minute)}`;
  const diff = ecartJours(iso, now);
  if (diff === 0) return `Aujourd'hui · ${time}`;
  if (diff === -1) return `Hier · ${time}`;
  return `${pad2(p.day)}/${pad2(p.month)}/${p.year} · ${time}`;
}

/** Jour ISO (1 = lundi … 7 = dimanche) d'une date « YYYY-MM-DD ». */
export function isoWeekday(isoJour: string): number {
  const j = jourParts(isoJour);
  if (!j) return 1;
  return j.weekday === 0 ? 7 : j.weekday;
}

/** Ajoute n jours à une date « YYYY-MM-DD ». */
export function ajouterJours(isoJour: string, n: number): string {
  const j = jourParts(isoJour);
  if (!j) return isoJour;
  const d = new Date(Date.UTC(j.year, j.month - 1, j.day + n));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
