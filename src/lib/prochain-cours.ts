import {
  dateHeureDansFuseau,
  getCalendrierActif,
  type CalendrierPedagogique,
} from "./calendrier";
import { getFuseauActif } from "./fuseau";
import { dateOfSlot, minutesOf } from "./teacher-schedule";

/**
 * Prochain cours, calculé avec le calendrier actif (issu de la configuration
 * centrale) et l'heure dans le fuseau configuré (issu de la grille horaire
 * reçue). Sans calendrier ou sans fuseau configuré, aucun prochain cours
 * n'est calculé (null) : aucune date ni heure n'est inventée.
 * Un cours déjà terminé ou annulé n'est jamais renvoyé.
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
 * Référence de comparaison : l'instant fourni converti dans le fuseau
 * configuré, sinon la date de référence du calendrier à midi.
 * Retourne null si le calendrier (ou le fuseau pour un instant fourni) manque.
 */
export function referenceCours(
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
  maintenant?: Date,
  fuseau: string | null = getFuseauActif(),
): ReferenceCours | null {
  if (maintenant) return dateHeureDansFuseau(maintenant, fuseau);
  if (!calendrier) return null;
  return { date: calendrier.dateReference, minutes: 12 * 60 };
}

function dateIsoCreneau(
  creneau: CreneauCours,
  calendrier: CalendrierPedagogique | null,
): string {
  const date = dateOfSlot(creneau.week, creneau.day, calendrier);
  return date ? isoDate(date) : "";
}

export function prochainCours<T extends CreneauCours>(
  creneaux: T[],
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
  maintenant?: Date,
  fuseau: string | null = getFuseauActif(),
): T | null {
  const reference = referenceCours(calendrier, maintenant, fuseau);
  if (!reference) return null;

  const aVenir = creneaux.filter((creneau) => {
    if (creneau.cancelled) return false;
    const date = dateIsoCreneau(creneau, calendrier);
    if (!date) return false;
    if (date > reference.date) return true;
    if (date === reference.date) return minutesOf(creneau.end) > reference.minutes;
    return false;
  });

  if (aVenir.length === 0) return null;
  aVenir.sort((a, b) => {
    const da = dateIsoCreneau(a, calendrier);
    const db = dateIsoCreneau(b, calendrier);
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
 * de la date de référence et de l'heure dans le fuseau configuré. Renvoie la
 * séance avec sa date ISO, ou null si le calendrier manque ou si la liste ne
 * contient aucune séance valide.
 */
export function prochaineSeanceHebdomadaire<T extends CreneauHebdomadaire>(
  seances: T[],
  calendrier: CalendrierPedagogique | null = getCalendrierActif(),
  maintenant?: Date,
  fuseau: string | null = getFuseauActif(),
): (T & { date: string }) | null {
  const reference = referenceCours(calendrier, maintenant, fuseau);
  if (!reference) return null;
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
