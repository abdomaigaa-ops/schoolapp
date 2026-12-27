import { describe, it, expect } from "vitest";
import {
  appliquerEvenement,
  appliquerModificationLocale,
  creerFile,
  enqueuer,
  marquerEnvoye,
  acquitter,
  marquerEchec,
  elementsAReenvoyer,
  reinitialiserEnAttente,
} from "../src/features/synchronisation/domain/synchronisation";

const maintenant = "2026-12-27T10:00:00Z";

describe("synchronisation - entrant", () => {
  it("crée une entité sans doublon", () => {
    const ev = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 12 },
      auteur: "central",
    };
    const r = appliquerEvenement(null, ev, maintenant);
    expect(r.statut).toBe("applique");
    expect(r.entite.idCentral).toBe("n1");
    expect(r.entite.valeurs).toEqual({ valeur: 12 });
    expect(r.entite.historique).toHaveLength(1);
  });

  it("doublon : même événement appliqué une seule fois", () => {
    const ev = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 12 },
    };
    const r1 = appliquerEvenement(null, ev, maintenant);
    const r2 = appliquerEvenement(r1.entite, ev, maintenant);
    expect(r2.statut).toBe("doublon");
    expect(r2.entite.historique).toHaveLength(r1.entite.historique.length);
  });

  it("ordre d'arrivée : version obsolète ignorée, valeur récente conservée", () => {
    const v1 = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "mettre_a_jour" as const,
      donnees: { valeur: 10 },
    };
    const v2 = {
      idEvenement: "e2",
      entite: "note",
      idCentral: "n1",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour" as const,
      donnees: { valeur: 14 },
    };
    const r1 = appliquerEvenement(null, v1, maintenant);
    const r2 = appliquerEvenement(r1.entite, v2, maintenant);
    // arrivée dans le désordre : v1 après v2
    const r3 = appliquerEvenement(r2.entite, { ...v1, idEvenement: "e1b" }, maintenant);
    expect(r3.statut).toBe("obsolete");
    expect(r3.entite.valeurs).toEqual({ valeur: 14 });
    expect(r3.entite.version).toBe(2);
  });

  it("annulation : marque annulé sans effacer l'historique", () => {
    const v1 = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 12 },
    };
    const ann = {
      idEvenement: "e2",
      entite: "note",
      idCentral: "n1",
      version: 2,
      date: "2026-12-02",
      operation: "annuler" as const,
      donnees: { valeur: 12 },
      annule: true,
    };
    const r1 = appliquerEvenement(null, v1, maintenant);
    const r2 = appliquerEvenement(r1.entite, ann, maintenant);
    expect(r2.statut).toBe("annulation");
    expect(r2.entite.annule).toBe(true);
    expect(r2.entite.historique.length).toBe(2);
    // une mise à jour obsolète ne ressuscite pas
    const tardif = {
      idEvenement: "e3",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-03",
      operation: "mettre_a_jour" as const,
      donnees: { valeur: 99 },
    };
    const r3 = appliquerEvenement(r2.entite, tardif, maintenant);
    expect(r3.statut).toBe("obsolete");
    expect(r3.entite.annule).toBe(true);
  });

  it("journal : qui, quand, ancienne et nouvelle valeur", () => {
    const v1 = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 10 },
      auteur: "alice",
    };
    const v2 = {
      idEvenement: "e2",
      entite: "note",
      idCentral: "n1",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour" as const,
      donnees: { valeur: 14 },
      auteur: "bob",
    };
    const r1 = appliquerEvenement(null, v1, maintenant);
    const r2 = appliquerEvenement(r1.entite, v2, maintenant);
    const derniere = r2.entite.historique[r2.entite.historique.length - 1];
    expect(derniere.auteur).toBe("bob");
    expect(derniere.dateReception).toBe(maintenant);
    expect(derniere.ancien).toEqual({ valeur: 10 });
    expect(derniere.nouveau).toEqual({ valeur: 14 });
  });
});

describe("synchronisation - conflit concurrent", () => {
  it("pas d'écrasement silencieux : conflit conservé", () => {
    const v1 = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 10 },
    };
    const r1 = appliquerEvenement(null, v1, maintenant);
    // modification locale qui incrémente la version
    const mod = appliquerModificationLocale(
      r1.entite,
      { valeur: 11 },
      1,
      maintenant,
      "web",
    );
    expect(mod.statut).toBe("applique");
    // événement central de même version mais valeur différente => conflit
    const evConflit = {
      idEvenement: "e2",
      entite: "note",
      idCentral: "n1",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour" as const,
      donnees: { valeur: 99 },
    };
    const r2 = appliquerEvenement(mod.entite, evConflit, maintenant);
    expect(r2.statut).toBe("conflit");
    expect(r2.entite.valeurs).toEqual({ valeur: 11 }); // local conservé
    expect(r2.conflit?.valeursLocale).toEqual({ valeur: 11 });
    expect(r2.conflit?.valeursEntrante).toEqual({ valeur: 99 });
  });

  it("modification locale avec version attendue fausse => conflit", () => {
    const v1 = {
      idEvenement: "e1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 10 },
    };
    const r1 = appliquerEvenement(null, v1, maintenant);
    const mod = appliquerModificationLocale(r1.entite, { valeur: 11 }, 999, maintenant, "web");
    expect(mod.statut).toBe("conflit");
  });
});

describe("synchronisation - file sortante", () => {
  it("déduplication à l'enfilement", () => {
    let f = creerFile();
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    expect(f.elements).toHaveLength(1);
  });

  it("coupure : l'élément reste en attente, puis reprise", () => {
    let f = creerFile();
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    f = marquerEnvoye(f, "k1");
    // coupure : pas d'acquittement
    f = reinitialiserEnAttente(f);
    const aRenvoyer = elementsAReenvoyer(f);
    expect(aRenvoyer).toHaveLength(1);
    expect(aRenvoyer[0].id).toBe("k1");
    expect(aRenvoyer[0].statut).toBe("en_attente");
  });

  it("reprise : accusé de réception retire de la file à renvoyer", () => {
    let f = creerFile();
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    f = marquerEnvoye(f, "k1");
    f = acquitter(f, "k1", "2026-12-27T09:05:00Z");
    expect(elementsAReenvoyer(f)).toHaveLength(0);
    expect(f.elements[0].statut).toBe("acquitte");
    expect(f.elements[0].acquitteLe).toBe("2026-12-27T09:05:00Z");
  });

  it("double envoi : même clé, pas de doublon dans la file", () => {
    let f = creerFile();
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    f = marquerEnvoye(f, "k1");
    f = marquerEnvoye(f, "k1");
    expect(f.elements).toHaveLength(1);
    expect(f.elements[0].tentatives).toBe(2);
  });

  it("échec puis reprise conserve l'élément", () => {
    let f = creerFile();
    f = enqueuer(f, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: { valeur: 5 },
      creeLe: "2026-12-27T09:00:00Z",
    });
    f = marquerEchec(f, "k1", "réseau");
    expect(f.elements[0].statut).toBe("echec");
    expect(elementsAReenvoyer(f)).toHaveLength(1);
  });
});
