import { describe, expect, it } from "vitest";
import {
  CAPACITES_ENCADREMENT_DEFAUT,
  capacitesDoctorant,
  capacitesEncadrement,
  capacitesEnseignant,
  menuDoctorant,
  peut,
} from "@/features/doctorant/domain/capacites";
import { typeFichierDocument } from "@/features/encadrement/server/documents-service";
import { reunionConfirmeePourEnseignant, roleEncadrement } from "@/features/encadrement/server/encadrement-service";

describe("capacités d'encadrement par rôle (co-encadrant = enseignant normal)", () => {
  it("le directeur valide un document ; le co-encadrant non par défaut", () => {
    const dir = capacitesEncadrement("directeur");
    const co = capacitesEncadrement("co_encadrant");
    expect(peut(dir, "encadrement.lire", { role: "directeur" })).toBe(true);
    expect(peut(dir, "encadrement.valider_document", { role: "directeur" })).toBe(true);
    expect(peut(co, "encadrement.valider_document", { role: "co_encadrant" })).toBe(false);
    expect(peut(co, "encadrement.lire", { role: "co_encadrant" })).toBe(true);
    expect(peut(co, "encadrement.planifier_reunion", { role: "co_encadrant" })).toBe(true);
    expect(peut(co, "these.deposer_version", { role: "co_encadrant" })).toBe(true);
    expect(peut(co, "encadrement.commenter_document", { role: "co_encadrant" })).toBe(true);
    expect(peut(capacitesEncadrement("co_encadrant"), "encadrement.valider_document", { role: "directeur" })).toBe(false);
  });

  it("les valeurs du co-encadrant sont configurables", () => {
    expect(CAPACITES_ENCADREMENT_DEFAUT.co_encadrant.validerDocument).toBe(false);
    const coValideur = capacitesEncadrement("co_encadrant", { validerDocument: true });
    expect(peut(coValideur, "encadrement.valider_document", { role: "co_encadrant" })).toBe(true);
  });

  it("les 6 profils ont capacités, menu et cartes cohérents", () => {
    const titulaire = capacitesEnseignant();
    expect(peut(titulaire, "notes.soumettre")).toBe(true);
    expect(peut(titulaire, "notes.enregistrer")).toBe(true);
    expect(peut(titulaire, "encadrement.valider_document")).toBe(false);
    const dir = capacitesEnseignant("directeur");
    expect(peut(dir, "encadrement.valider_document", { role: "directeur" })).toBe(true);
    expect(peut(dir, "notes.soumettre")).toBe(true);
    expect(peut(dir, "ma_these.acceder")).toBe(false);
    const co = capacitesEnseignant("co_encadrant");
    expect(peut(co, "encadrement.lire", { role: "co_encadrant" })).toBe(true);
    expect(peut(co, "encadrement.valider_document", { role: "co_encadrant" })).toBe(false);
    expect(peut(co, "encadrement.planifier_reunion", { role: "co_encadrant" })).toBe(true);
    const surv = { id: "s", intitule: "E", ue: "UE", ueTitre: "T", date: "2027-01-01", debut: "08:00", fin: "10:00", salle: "A", effectif: 10, surveillants: [], consignes: "" };
    const doctTp = capacitesDoctorant(
      [{ id: "a", ue: "UE", ueTitre: "T", type: "TP", groupes: ["1"], responsable: { id: "e", nom: "N" }, du: "2026-09-01", au: "2027-01-30", statut: "active" }],
      [surv],
    );
    expect(peut(doctTp, "notes.enregistrer", { ue: "UE", type: "TP", groupe: "1" })).toBe(true);
    expect(peut(doctTp, "notes.soumettre")).toBe(false);
    expect(peut(doctTp, "encadrement.lire")).toBe(false);
    expect(peut(doctTp, "these.deposer_version")).toBe(true);
    expect(peut(doctTp, "encadrement.commenter_document")).toBe(false);
    expect(peut(doctTp, "encadrement.valider_document")).toBe(false);
    expect(menuDoctorant(doctTp).map((m) => m.label)).toContain("Notes et évaluations");
    const doctTd = capacitesDoctorant(
      [{ id: "b", ue: "UE", ueTitre: "T", type: "TD", groupes: ["A"], responsable: { id: "e", nom: "N" }, du: "2026-09-01", au: "2027-01-30", statut: "active" }],
      [],
    );
    expect(peut(doctTd, "notes.enregistrer", { type: "TP" })).toBe(false);
    expect(menuDoctorant(doctTd).map((m) => m.label)).not.toContain("Notes et évaluations");
    expect(menuDoctorant(doctTd).map((m) => m.label)).toContain("Emploi du temps");
    const doctRien = capacitesDoctorant([], []);
    expect(peut(doctRien, "seances.voir")).toBe(false);
    expect(peut(doctRien, "examens.surveiller", {}, { portee: "surveillance" })).toBe(false);
    expect(menuDoctorant(doctRien).map((m) => m.label)).toEqual(["Tableau de bord", "Ma thèse", "Messagerie", "Annonces & avis", "Mon profil"]);
  });
});

describe("rôle sur un encadrement (relation, pas type de compte)", () => {
  it("directeur, co-encadrant, autre enseignant", () => {
    const enc = { teacherId: "t1", membres: [{ teacherId: "t2" }] };
    expect(roleEncadrement("t1", enc)).toBe("directeur");
    expect(roleEncadrement("t2", enc)).toBe("co_encadrant");
    expect(roleEncadrement("t3", enc)).toBeNull();
    expect(roleEncadrement("t2", { teacherId: "t1", membres: [] })).toBeNull();
  });
});

describe("réunions : participants et confirmation", () => {
  const base = { teacherId: "dir", statut: "confirmee", participants: JSON.stringify(["co1", "co2"]), reponses: JSON.stringify({ co1: "confirmee", co2: "refusee" }) };
  it("le directeur voit la réunion confirmée dans son emploi du temps", () => {
    expect(reunionConfirmeePourEnseignant(base, "dir")).toBe(true);
  });
  it("un co-encadrant invité la voit seulement s'il l'a acceptée", () => {
    expect(reunionConfirmeePourEnseignant(base, "co1")).toBe(true);
    expect(reunionConfirmeePourEnseignant(base, "co2")).toBe(false);
    expect(reunionConfirmeePourEnseignant(base, "autre")).toBe(false);
  });
  it("une réunion non confirmée n'apparaît pas", () => {
    expect(reunionConfirmeePourEnseignant({ ...base, statut: "proposee" }, "dir")).toBe(false);
  });
});

describe("contrôle serveur des fichiers de documents (type réel + taille)", () => {
  const pdf = Buffer.from("%PDF-1.4 démo");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  it("accepte PDF, PNG, DOCX (ZIP OOXML)", () => {
    expect(typeFichierDocument("these.pdf", pdf)).toBe("PDF");
    expect(typeFichierDocument("figure.png", png)).toBe("PNG");
    expect(typeFichierDocument("chapitre.docx", zip)).toBe("DOCX");
  });
  it("refuse l'extension non autorisée et le faux type", () => {
    expect(typeFichierDocument("script.exe", zip)).toBeNull();
    expect(typeFichierDocument("faux.pdf", png)).toBeNull();
    expect(typeFichierDocument("faux.png", pdf)).toBeNull();
    expect(typeFichierDocument("archive.docx", Buffer.from("pas un zip"))).toBeNull();
  });
});
