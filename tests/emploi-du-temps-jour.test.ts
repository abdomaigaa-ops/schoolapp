import { describe, expect, it } from "vitest";
import {
  dateDepuisIso,
  dateHeureDansFuseau,
  setCalendrierActif,
  type CalendrierPedagogique,
} from "@/lib/calendrier";
import { jourParDefaut, lundiDeSemaine, semaineParDefaut } from "@/lib/teacher-schedule";

const CALENDRIER: CalendrierPedagogique = {
  semestreDebut: "2026-10-05",
  nombreSemaines: 16,
  semaineCourante: 11,
  dateReference: "2026-12-17",
};

// Semaines reçues du central (démo S3 : semaine 1 = 5 octobre 2026).
const SEMAINES = Array.from({ length: 16 }, (_, i) => {
  const debut = new Date(2026, 9, 5 + i * 7, 12);
  const fin = new Date(2026, 9, 11 + i * 7, 12);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { numero: i + 1, dateDebut: iso(debut), dateFin: iso(fin) };
});

describe("Emploi du temps — jour et semaine ouverts suivent la date réelle", () => {
  it("vendredi 1er janvier 2027 (Niger) : semaine 13, jour 5 ; pas le jeudi de la démo", () => {
    setCalendrierActif(CALENDRIER);
    const aujourdhui = dateDepuisIso(dateHeureDansFuseau(new Date("2027-01-01T10:00:00Z"), "Africa/Niamey")!.date);
    expect(aujourdhui.getDate()).toBe(1);
    expect(semaineParDefaut(SEMAINES, aujourdhui)).toBe(13);
    const lundi = lundiDeSemaine(13, SEMAINES);
    expect(lundi?.getDate()).toBe(28);
    expect(lundi?.getMonth()).toBe(11);
    expect(jourParDefaut(lundi, aujourdhui)).toBe(5);
    expect(jourParDefaut(lundi, dateDepuisIso("2027-01-01"))).not.toBe(4);
  });

  it("tout jour de la semaine en cours est sélectionné (jeudi 17 décembre → 4)", () => {
    setCalendrierActif(CALENDRIER);
    const aujourdhui = dateDepuisIso("2026-12-17");
    expect(semaineParDefaut(SEMAINES, aujourdhui)).toBe(11);
    expect(jourParDefaut(lundiDeSemaine(11, SEMAINES), aujourdhui)).toBe(4);
  });

  it("dimanche ou semaine affichée différente : repli sur lundi (1)", () => {
    setCalendrierActif(CALENDRIER);
    expect(jourParDefaut(lundiDeSemaine(11, SEMAINES), dateDepuisIso("2026-12-20"))).toBe(1);
    expect(jourParDefaut(lundiDeSemaine(11, SEMAINES), dateDepuisIso("2027-01-01"))).toBe(1);
  });

  it("sans semaine reçue : repli calendrier (semaine courante), sinon 1 ; sans lundi : jour 1", () => {
    setCalendrierActif(CALENDRIER);
    expect(semaineParDefaut(undefined, dateDepuisIso("2026-10-06"))).toBe(11);
    setCalendrierActif(null);
    expect(semaineParDefaut(undefined, dateDepuisIso("2026-10-06"))).toBe(1);
    expect(lundiDeSemaine(1, undefined)).toBeNull();
    expect(jourParDefaut(null, dateDepuisIso("2026-10-06"))).toBe(1);
  });
});
