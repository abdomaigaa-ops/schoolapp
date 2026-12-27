import { getCalendrierActif, todayFrom, type CalendrierPedagogique } from "./calendrier";
import { dateOfSlot, minutesOf } from "./teacher-schedule";

/**
 * Prochain cours d'un emploi du temps, calculé avec le calendrier actif
 * (issu de la configuration en base). Un cours déjà terminé ou annulé n'est
 * jamais renvoyé. Renvoie null s'il n'y a plus de cours à venir.
 */
export type CreneauCours = {
  week: number;
  day: number;
  start: string;
  end: string;
  cancelled?: boolean;
};

export function prochainCours<T extends CreneauCours>(
  creneaux: T[],
  calendrier: CalendrierPedagogique = getCalendrierActif(),
): T | null {
  const reference = todayFrom(calendrier);
  const referenceJour = new Date(
    reference.getFullYear(),
    reference.getMonth(),
    reference.getDate(),
  ).getTime();
  const referenceMinutes = reference.getHours() * 60 + reference.getMinutes();

  const aVenir = creneaux.filter((creneau) => {
    if (creneau.cancelled) return false;
    const date = dateOfSlot(creneau.week, creneau.day, calendrier);
    const debutJour = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    if (debutJour > referenceJour) return true;
    if (debutJour === referenceJour) return minutesOf(creneau.end) > referenceMinutes;
    return false;
  });

  if (aVenir.length === 0) return null;
  aVenir.sort((a, b) => {
    const da = dateOfSlot(a.week, a.day, calendrier).getTime();
    const db = dateOfSlot(b.week, b.day, calendrier).getTime();
    if (da !== db) return da - db;
    return minutesOf(a.start) - minutesOf(b.start);
  });
  return aVenir[0];
}
