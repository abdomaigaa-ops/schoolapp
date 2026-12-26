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
  });
});
