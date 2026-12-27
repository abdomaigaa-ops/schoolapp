import {
  dateHeureAuNiger,
  getCalendrierActif,
  type CalendrierPedagogique,
} from "./calendrier";
import { dateOfSlot, minutesOf } from "./teacher-schedule";

/**
 * Prochain cours, calculé avec le calendrier actif (issu de la configuration
 * en base) et l'heure du Niger (Africa/Niamey), même si le serveur est en UTC.
 * Un cours déjà terminé ou annulé n'est jamais renvoyé.
 * Renvoie null s'il n'y a plus de cours à venir.
 */
export type CreneauCours = {
  week: number;
  day: number;
  start: string;
  end: string;
  cancelled?: boolean;
};

export type ReferenceCours = { date: string; minutes: number };

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function ajouterJoursIso(dateIso: string, jours: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const t = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  t.setUTCDate(t.getUTCDate() + jours);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

function jourSemaineIso(dateIso: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  const jour = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
  return jour === 0 ? 7 : jour;
}

/**
 * Référence de comparaison : l'instant fourni converti en heure du Niger,
 * sinon la date de référence du calendrier à midi (heure du Niger).
 */
export function referenceCours(
  calendrier: CalendrierPedagogique = getCalendrierActif(),
  maintenant?: Date,
): ReferenceCours {
  if (maintenant) return dateHeureAuNiger(maintenant);
  return { date: calendrier.dateReference, minutes: 12 * 60 };
}

export function prochainCours<T extends CreneauCours>(
  creneaux: T[],
  calendrier: CalendrierPedagogique = getCalendrierActif(),
  maintenant?: Date,
): T | null {
  const reference = referenceCours(calendrier, maintenant);

  const aVenir = creneaux.filter((creneau) => {
    if (creneau.cancelled) return false;
    const date = isoDate(dateOfSlot(creneau.week, creneau.day, calendrier));
    if (date > reference.date) return true;
    if (date === reference.date) return minutesOf(creneau.end) > reference.minutes;
    return false;
  });

  if (aVenir.length === 0) return null;
  aVenir.sort((a, b) => {
    const da = isoDate(dateOfSlot(a.week, a.day, calendrier));
    const db = isoDate(dateOfSlot(b.week, b.day, calendrier));
    if (da !== db) return da.localeCompare(db);
    return minutesOf(a.start) - minutesOf(b.start);
  });
  return aVenir[0];
}

export type CreneauHebdomadaire = {
  jour: string;
  debut: string;
  fin: string;
};

const JOURS_SEMAINE: Record<string, number> = {
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
  dimanche: 7,
};

/**
 * Prochaine occurrence d'une séance hebdomadaire (séances doctorant), à partir
 * de la date de référence et de l'heure du Niger. Renvoie la séance avec sa
 * date ISO, ou null si la liste ne contient aucune séance valide.
 */
export function prochaineSeanceHebdomadaire<T extends CreneauHebdomadaire>(
  seances: T[],
  calendrier: CalendrierPedagogique = getCalendrierActif(),
  maintenant?: Date,
): (T & { date: string }) | null {
  const reference = referenceCours(calendrier, maintenant);
  const jourReference = jourSemaineIso(reference.date);
  const candidates: (T & { date: string })[] = [];
  for (const seance of seances) {
    const cible = JOURS_SEMAINE[seance.jour.trim().toLowerCase()];
    if (!cible) continue;
    let delta = (cible - jourReference + 7) % 7;
    if (delta === 0 && minutesOf(seance.fin) <= reference.minutes) delta = 7;
    candidates.push({ ...seance, date: ajouterJoursIso(reference.date, delta) });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return minutesOf(a.debut) - minutesOf(b.debut);
  });
  return candidates[0];
}
