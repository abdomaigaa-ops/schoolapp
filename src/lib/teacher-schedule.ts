import {
  dateDepuisIso,
  getCalendrierActif,
  todayFrom,
  type CalendrierPedagogique,
} from "./calendrier";

/**
 * Emploi du temps enseignant — calculs calendaires et libellés (sans accès
 * base, utilisable côté client et côté serveur).
 *
 * Aucune date n'est écrite en dur ici : le semestre, le nombre de semaines,
 * la semaine courante et la journée de référence viennent du calendrier
 * actif (`calendrier.ts`), alimenté par la configuration en base.
 */

export const EDT_DAYS: ReadonlyArray<{ day: number; court: string; long: string }> = [
  { day: 1, court: "Lun", long: "lundi" },
  { day: 2, court: "Mar", long: "mardi" },
  { day: 3, court: "Mer", long: "mercredi" },
  { day: 4, court: "Jeu", long: "jeudi" },
  { day: 5, court: "Ven", long: "vendredi" },
  { day: 6, court: "Sam", long: "samedi" },
];

export const EDT_GRID_DAYS = EDT_DAYS;
export const EDT_GRID_START_MINUTES = 8 * 60;
export const EDT_GRID_END_MINUTES = 19 * 60;

export type EdtSlotView = {
  id: string;
  week: number;
  day: number;
  start: string;
  end: string;
  kind: string;
  room: string;
  /** Libellé public affiché (« Tous les étudiants », « Groupe A »…). */
  publicLabel: string;
  group: string;
  course: { code: string; title: string };
  studentCount: number;
  conducted: boolean;
  cancelled: boolean;
  modified: boolean;
  oldRoom: string | null;
  oldDay: number | null;
  oldStart: string | null;
  oldEnd: string | null;
  changeOrigin: string | null;
  makeupInfo: string | null;
};

/** Nature du changement affiché sur une séance. */
export type EdtSlotChange = "none" | "cancelled" | "rescheduled" | "room" | "modified";

export function slotChange(slot: {
  cancelled: boolean;
  modified: boolean;
  oldRoom: string | null;
  oldDay: number | null;
  oldStart: string | null;
  oldEnd: string | null;
}): EdtSlotChange {
  if (slot.cancelled) return "cancelled";
  if (!slot.modified) return "none";
  if (slot.oldDay !== null || (slot.oldStart && slot.oldEnd)) return "rescheduled";
  if (slot.oldRoom) return "room";
  return "modified";
}

/** Libellé lisible de l'origine d'un changement. */
export function changeOriginLabel(origin: string | null | undefined): string | null {
  if (origin === "ADMINISTRATION") return "Décision de l'administration";
  if (origin === "ENSEIGNANT") return "À la demande de l'enseignant";
  return null;
}

/** Nom court d'un jour (1 = lundi … 6 = samedi). */
export function shortDayName(day: number): string {
  return EDT_DAYS.find((item) => item.day === day)?.court ?? "";
}

function addDays(base: Date, days: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + days);
  return result;
}

/** Lundi de la semaine 1 du calendrier actif ; null si non configuré. */
export function semesterStart(calendrier: CalendrierPedagogique | null = getCalendrierActif()): Date | null {
  return calendrier ? dateDepuisIso(calendrier.semestreDebut) : null;
}

/** Lundi de la semaine pédagogique (1 à N) ; null si calendrier non configuré. */
export function mondayOfWeek(
  week: number,
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): Date | null {
  const start = semesterStart(calendrier);
  return start ? addDays(start, (week - 1) * 7) : null;
}

/** Date (lundi = 1 … samedi = 6) d'une séance dans une semaine ; null si non configuré. */
export function dateOfSlot(
  week: number,
  day: number,
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): Date | null {
  const monday = mondayOfWeek(week, calendrier);
  return monday ? addDays(monday, day - 1) : null;
}

export type SemaineAffichee = { numero: number; dateDebut: string; dateFin: string };

/**
 * Semaine ouverte par défaut : celle qui contient aujourd'hui parmi les
 * semaines reçues du central, sinon la première reçue ; repli sur le
 * calendrier configuré (semaine courante), sinon 1.
 */
export function semaineParDefaut(
  semaines: ReadonlyArray<SemaineAffichee> | undefined,
  aujourdhui: Date,
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): number {
  if (semaines && semaines.length > 0) {
    const ref = aujourdhui.getTime();
    const trouvee = semaines.find((s) => {
      const d = dateDepuisIso(s.dateDebut).getTime();
      const f = dateDepuisIso(s.dateFin).getTime();
      return ref >= d && ref <= f + 86399000;
    });
    return trouvee?.numero ?? semaines[0].numero;
  }
  return calendrier?.semaineCourante ?? 1;
}

/** Lundi de la semaine : date reçue du central si présente, sinon calendrier local. */
export function lundiDeSemaine(
  semaine: number,
  semaines: ReadonlyArray<SemaineAffichee> | undefined,
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): Date | null {
  const recue = semaines?.find((s) => s.numero === semaine);
  if (recue) return dateDepuisIso(recue.dateDebut);
  return mondayOfWeek(semaine, calendrier);
}

/** Jour affiché par défaut (1 = lundi … 6 = samedi) : aujourd'hui si dans la semaine, sinon lundi. */
export function jourParDefaut(lundi: Date | null, aujourdhui: Date): number {
  if (!lundi) return 1;
  const jour = EDT_DAYS.find((d) => sameDay(addDays(lundi, d.day - 1), aujourdhui));
  return jour?.day ?? 1;
}

/** Numéro de semaine ISO 8601 d'une date (ex. 14 déc. 2026 → 51). */
export function isoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function monthShort(date: Date): string {
  return date.toLocaleDateString("fr-FR", { month: "short" });
}

/** Plage de dates reçues du central : « 14 – 20 déc. » ou « 28 sept. – 4 oct. ». */
export function weeklyRangeLabel(dateDebutIso: string, dateFinIso: string): string {
  const start = dateDepuisIso(dateDebutIso);
  const end = dateDepuisIso(dateFinIso);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} ${monthShort(start)}`;
  }
  return `${start.getDate()} ${monthShort(start)} – ${end.getDate()} ${monthShort(end)}`;
}

/** Plage de la semaine : « 14 – 20 déc. » ou « 28 sept. – 4 oct. » ; vide si non configuré. */
export function weekRangeLabel(
  week: number,
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): string {
  const start = mondayOfWeek(week, calendrier);
  if (!start) return "";
  const end = addDays(start, 6);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} ${monthShort(start)}`;
  }
  return `${start.getDate()} ${monthShort(start)} – ${end.getDate()} ${monthShort(end)}`;
}

/** Libellé complet du sélecteur : « Semaine 51 · 14 – 20 déc. » ; vide si non configuré. */
export function weekOptionLabel(
  week: number,
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): string {
  const monday = mondayOfWeek(week, calendrier);
  if (!monday) return "";
  return `Semaine ${isoWeekNumber(monday)} · ${weekRangeLabel(week, calendrier)}`;
}

/** Jour et date complets : « jeudi 17 décembre ». */
export function longDayDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

/** Jour et date avec capitale : « Jeudi 17 décembre ». */
export function longDayDateCapitalized(date: Date): string {
  const label = longDayDate(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Date courte : « jeu. 17 déc. ». */
export function shortDayDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

/** Titre de section de la liste mobile : Aujourd'hui / Demain / date. */
export function daySectionLabel(
  week: number,
  day: number,
  today: Date = todayFrom(getCalendrierActif()),
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): string {
  const date = dateOfSlot(week, day, calendrier);
  if (!date) return "";
  if (sameDay(date, today)) return `Aujourd'hui · ${longDayDate(date)}`;
  const tomorrow = addDays(today, 1);
  if (sameDay(date, tomorrow)) return `Demain · ${longDayDate(date)}`;
  return longDayDateCapitalized(date);
}

export function isSlotToday(
  week: number,
  day: number,
  today: Date = todayFrom(getCalendrierActif()),
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): boolean {
  const date = dateOfSlot(week, day, calendrier);
  return date ? sameDay(date, today) : false;
}

/** Une séance est-elle strictement après aujourd'hui (délai de 24 h) ? */
export function isSlotFuture(
  week: number,
  day: number,
  today: Date = todayFrom(getCalendrierActif()),
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): boolean {
  const date = dateOfSlot(week, day, calendrier);
  if (!date) return false;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return d.getTime() > t.getTime();
}

export function roleLabel(kind: string): string {
  const k = kind.trim().toUpperCase();
  if (k === "CM") return "Cours magistral";
  if (k === "TD") return "Chargé de TD";
  if (k === "TP") return "Chargé de TP";
  return kind;
}

export function modaliteCourte(kind: string): string {
  return kind.trim().toUpperCase();
}

export type SessionStatus = "À effectuer" | "Programmée" | "Effectuée" | "Non effectuée";

export function sessionStatus(
  slot: { week: number; day: number; conducted: boolean },
  today: Date = todayFrom(getCalendrierActif()),
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
): SessionStatus {
  if (slot.conducted) return "Effectuée";
  const date = dateOfSlot(slot.week, slot.day, calendrier);
  if (!date) return "Programmée";
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (d.getTime() > t.getTime()) return "Programmée";
  if (d.getTime() === t.getTime()) return "À effectuer";
  return "Non effectuée";
}

/** Public affiché : « Tous les étudiants · 8 » ou « Groupe A · 8 étudiants ». */
export function audienceLabel(slot: { publicLabel: string; group: string; studentCount: number }): string {
  const label = (slot.publicLabel || slot.group || "").trim();
  const suffix = slot.studentCount > 1 ? "étudiants" : "étudiant";
  if (/^tous/i.test(label)) return `${label} · ${slot.studentCount}`;
  return `${label} · ${slot.studentCount} ${suffix}`;
}

/** Métadonnée sous le titre dans la liste : « 10:00 · Amphi A · Groupe A ». */
export function slotMetaLine(slot: EdtSlotView): string {
  const parts = [slot.end, slot.room];
  const kind = slot.kind.trim().toUpperCase();
  if (kind !== "CM") parts.push(slot.publicLabel || slot.group);
  return parts.filter(Boolean).join(" · ");
}

/** Contexte du sous-titre de détail : aujourd'hui, ou le groupe public. */
export function slotDetailContext(
  slot: EdtSlotView,
  today: Date = todayFrom(getCalendrierActif()),
): string {
  if (isSlotToday(slot.week, slot.day, today)) return "aujourd'hui";
  return slot.publicLabel || slot.group;
}

export function timeRange(start: string, end: string): string {
  return `${start} – ${end}`;
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function gridPosition(slot: { start: string; end: string }) {
  const total = EDT_GRID_END_MINUTES - EDT_GRID_START_MINUTES;
  const start = Math.min(Math.max(minutesOf(slot.start), EDT_GRID_START_MINUTES), EDT_GRID_END_MINUTES);
  const end = Math.min(Math.max(minutesOf(slot.end), EDT_GRID_START_MINUTES), EDT_GRID_END_MINUTES);
  const top = ((start - EDT_GRID_START_MINUTES) / total) * 100;
  const height = (Math.max(end - start, 45) / total) * 100;
  return { top: `${top}%`, height: `${height}%` };
}

export const EDT_GRID_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
