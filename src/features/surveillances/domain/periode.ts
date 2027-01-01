/**
 * Visibilité « Surveillances » : une période de surveillance doit être
 * activée par le central ET la personne doit y avoir au moins une
 * surveillance. Une période absente ou inactive masque la fonction.
 */

export type PeriodeSurveillanceView = {
  id: string;
  libelle: string;
  du: string;
  au: string;
  active: boolean;
};

export function filtrerSurveillancesPeriode<T extends { date: string }>(
  liste: T[],
  periode: PeriodeSurveillanceView | null,
): T[] {
  if (!periode || !periode.active) return [];
  const du = periode.du.slice(0, 10);
  const au = periode.au.slice(0, 10);
  return liste.filter((s) => {
    const d = s.date.slice(0, 10);
    return d >= du && d <= au;
  });
}

export function periodeActive(
  periode: PeriodeSurveillanceView | null,
): periode is PeriodeSurveillanceView {
  return Boolean(periode && periode.active);
}
