import { describe, expect, it } from "vitest";
import {
  capacitesDoctorant,
  capacitesEnseignant,
  menuDoctorant,
  peut,
  type AffectationView,
  type SurveillanceView,
} from "@/features/doctorant/domain/capacites";

const tp: AffectationView = {
  id: "aff_204",
  ue: "INF-303-1",
  ueTitre: "Programmation et structures de données",
  type: "TP",
  groupes: ["1"],
  responsable: { id: "ens_17", nom: "Pr Issoufou Amadou" },
  du: "2026-09-14",
  au: "2027-01-30",
  statut: "active",
};
const td: AffectationView = { ...tp, id: "aff_205", ue: "MAT-301-1", ueTitre: "Analyse réelle", type: "TD", groupes: ["A"] };
const surv: SurveillanceView = {
  id: "surv_31",
  intitule: "Examen",
  ue: "INF-303-1",
  ueTitre: "Programmation",
  date: "2027-01-12",
  debut: "08:00",
  fin: "10:00",
  salle: "A201",
  effectif: 120,
  surveillants: ["Pr X"],
  consignes: "",
};
const labels = (caps: ReturnType<typeof capacitesDoctorant>) => menuDoctorant(caps).map((m) => m.label);

describe("capacités et menus par capacité (Espace doctorant)", () => {
  it("enseignant titulaire : notes.enregistrer et notes.soumettre", () => {
    const caps = capacitesEnseignant();
    expect(peut(caps, "notes.enregistrer")).toBe(true);
    expect(peut(caps, "notes.soumettre")).toBe(true);
    expect(peut(caps, "encadrement.lire")).toBe(true);
  });

  it("doctorant avec TP + surveillance : menu complet, notes TP seulement", () => {
    const caps = capacitesDoctorant([tp], [surv]);
    expect(peut(caps, "notes.enregistrer", { ue: "INF-303-1", type: "TP", groupe: "1" })).toBe(true);
    expect(peut(caps, "notes.enregistrer", { ue: "INF-303-1", type: "TD" })).toBe(false);
    expect(peut(caps, "notes.enregistrer", { groupe: "2" })).toBe(false);
    expect(peut(caps, "notes.soumettre")).toBe(false);
    expect(peut(caps, "encadrement.lire")).toBe(false);
    expect(peut(caps, "encadrement.ecrire")).toBe(false);
    expect(peut(caps, "ma_these.acceder")).toBe(true);
    expect(peut(caps, "examens.surveiller", {}, { portee: "surveillance" })).toBe(true);
    expect(labels(caps)).toEqual([
      "Tableau de bord",
      "Ma thèse",
      "Mes affectations",
      "Emploi du temps",
      "Notes et évaluations",
      "Supports de cours",
      "Surveillances",
      "Messagerie",
      "Annonces & avis",
      "Mon profil",
    ]);
  });

  it("doctorant TD seulement : pas de Notes ni d'évaluation TP", () => {
    const caps = capacitesDoctorant([td], []);
    expect(peut(caps, "notes.enregistrer", { type: "TP" })).toBe(false);
    expect(peut(caps, "notes.enregistrer", { type: "TD" })).toBe(false);
    expect(peut(caps, "seances.voir")).toBe(true);
    expect(peut(caps, "examens.surveiller", {}, { portee: "surveillance" })).toBe(false);
    const m = labels(caps);
    expect(m).toContain("Mes affectations");
    expect(m).toContain("Emploi du temps");
    expect(m).toContain("Supports de cours");
    expect(m).not.toContain("Notes et évaluations");
    expect(m).not.toContain("Surveillances");
  });

  it("doctorant sans affectation : menu réduit, sans emploi du temps", () => {
    const caps = capacitesDoctorant([], []);
    expect(labels(caps)).toEqual(["Tableau de bord", "Ma thèse", "Messagerie", "Annonces & avis", "Mon profil"]);
    expect(labels(caps)).not.toContain("Emploi du temps");
    expect(peut(caps, "seances.voir")).toBe(false);
    expect(peut(caps, "supports.deposer")).toBe(false);
  });

  it("une affectation terminée ou révoquée ne donne plus de capacité", () => {
    const caps = capacitesDoctorant([{ ...tp, statut: "terminee" }], []);
    expect(peut(caps, "seances.voir")).toBe(false);
    expect(peut(caps, "notes.enregistrer", { type: "TP" })).toBe(false);
    expect(labels(caps)).toEqual(["Tableau de bord", "Ma thèse", "Messagerie", "Annonces & avis", "Mon profil"]);
  });
});
