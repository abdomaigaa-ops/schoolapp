import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import {
  recevoirEvenement,
  lireEntite,
  enqueuerSortant,
  marquerEnvoyeSortant,
  acquitterSortant,
  echecSortant,
  listerAReenvoyer,
  reinitialiserEnvoyeNonAcquittes,
} from "@/features/synchronisation/server/sync-service";

vi.mock("server-only", () => ({}));

const CLE = "cle-test-sync";

beforeEach(async () => {
  process.env.CENTRAL_API_KEY = CLE;
  await db.syncEvenementEntrant.deleteMany();
  await db.syncFileSortante.deleteMany();
});

describe("5.1 - API entrante authentifiée (base réelle)", () => {
  it("clé invalide refusée (401)", async () => {
    const { POST } = await import("@/app/api/v1/central/sync/route");
    const req = new Request("http://localhost/api/v1/central/sync", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer mauvaise" },
      body: JSON.stringify({
        idEvenement: "ev-1",
        entite: "note",
        idCentral: "n1",
        version: 1,
        date: "2026-12-01",
        operation: "creer",
        donnees: { valeur: 10 },
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("réception puis doublon : un seul enregistrement", async () => {
    const ev = {
      idEvenement: "ev-1",
      entite: "note",
      idCentral: "n1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 10 },
    };
    const r1 = await recevoirEvenement(ev);
    const r2 = await recevoirEvenement(ev);
    expect(r1.statut).toBe("applique");
    expect(r2.statut).toBe("doublon");
    const n = await db.syncEvenementEntrant.count({ where: { idCentral: "n1" } });
    expect(n).toBe(1);
  });

  it("envois simultanés : pas de doublon en base", async () => {
    const ev = {
      idEvenement: "ev-conc",
      entite: "note",
      idCentral: "nconc",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { valeur: 1 },
    };
    const [a, b] = await Promise.all([recevoirEvenement(ev), recevoirEvenement(ev)]);
    const statuts = [a.statut, b.statut].sort();
    expect(statuts).toEqual(["applique", "doublon"]);
    const n = await db.syncEvenementEntrant.count({ where: { idCentral: "nconc" } });
    expect(n).toBe(1);
  });

  it("désordre : version obsolète ignorée, valeur récente conservée", async () => {
    await recevoirEvenement({
      idEvenement: "ev-v1",
      entite: "note",
      idCentral: "n2",
      version: 1,
      date: "2026-12-01",
      operation: "mettre_a_jour",
      donnees: { valeur: 10 },
    });
    await recevoirEvenement({
      idEvenement: "ev-v2",
      entite: "note",
      idCentral: "n2",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour",
      donnees: { valeur: 14 },
    });
    const r = await recevoirEvenement({
      idEvenement: "ev-v1b",
      entite: "note",
      idCentral: "n2",
      version: 1,
      date: "2026-12-03",
      operation: "mettre_a_jour",
      donnees: { valeur: 99 },
    });
    expect(r.statut).toBe("obsolete");
    const entite = await lireEntite("note", "n2");
    expect(entite?.valeurs).toEqual({ valeur: 14 });
    expect(entite?.version).toBe(2);
  });

  it("annulation : marque annulé, mise à jour tardive obsolète", async () => {
    await recevoirEvenement({
      idEvenement: "ev-c1",
      entite: "note",
      idCentral: "n3",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: { valeur: 12 },
    });
    const ann = await recevoirEvenement({
      idEvenement: "ev-c2",
      entite: "note",
      idCentral: "n3",
      version: 2,
      date: "2026-12-02",
      operation: "annuler",
      donnees: { valeur: 12 },
      annule: true,
    });
    expect(ann.statut).toBe("annulation");
    const tardif = await recevoirEvenement({
      idEvenement: "ev-c3",
      entite: "note",
      idCentral: "n3",
      version: 1,
      date: "2026-12-03",
      operation: "mettre_a_jour",
      donnees: { valeur: 99 },
    });
    expect(tardif.statut).toBe("obsolete");
    const entite = await lireEntite("note", "n3");
    expect(entite?.annule).toBe(true);
  });

  it("clé valide : POST accepté", async () => {
    const { POST } = await import("@/app/api/v1/central/sync/route");
    const req = new Request("http://localhost/api/v1/central/sync", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${CLE}` },
      body: JSON.stringify({
        idEvenement: "ev-api",
        entite: "note",
        idCentral: "napi",
        version: 1,
        date: "2026-12-01",
        operation: "creer",
        donnees: { valeur: 7 },
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.statut).toBe("applique");
  });
});

describe("6.1 - file sortante persistante (base réelle)", () => {
  it("déduplication à l'enfilement", async () => {
    await enqueuerSortant({ cle: "k1", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    await enqueuerSortant({ cle: "k1", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    const n = await db.syncFileSortante.count({ where: { cle: "k1" } });
    expect(n).toBe(1);
  });

  it("coupure : statut envoyé puis reprise", async () => {
    await enqueuerSortant({ cle: "k2", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    await marquerEnvoyeSortant("k2");
    await reinitialiserEnvoyeNonAcquittes();
    const aRenvoyer = await listerAReenvoyer();
    expect(aRenvoyer.some((e) => e.cle === "k2")).toBe(true);
    expect(aRenvoyer.find((e) => e.cle === "k2")?.statut).toBe("en_attente");
  });

  it("reprise : accusé de réception retire de la file à renvoyer", async () => {
    await enqueuerSortant({ cle: "k3", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    await marquerEnvoyeSortant("k3");
    await acquitterSortant("k3", "2026-12-27T09:05:00Z");
    const aRenvoyer = await listerAReenvoyer();
    expect(aRenvoyer.some((e) => e.cle === "k3")).toBe(false);
  });

  it("envois simultanés : même clé, une seule ligne, tentatives incrémentées", async () => {
    await enqueuerSortant({ cle: "k4", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    await Promise.all([marquerEnvoyeSortant("k4"), marquerEnvoyeSortant("k4")]);
    const row = await db.syncFileSortante.findUnique({ where: { cle: "k4" } });
    expect(row?.tentatives).toBeGreaterThanOrEqual(2);
  });

  it("échec puis reprise conserve l'élément", async () => {
    await enqueuerSortant({ cle: "k5", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    await echecSortant("k5", "réseau");
    const aRenvoyer = await listerAReenvoyer();
    expect(aRenvoyer.some((e) => e.cle === "k5")).toBe(true);
  });

  it("redémarrage : éléments envoyés non acquittés repassent en attente", async () => {
    await enqueuerSortant({ cle: "k6", entite: "note", operation: "creer", donnees: { valeur: 5 }, creeLe: "2026-12-27T09:00:00Z" });
    await marquerEnvoyeSortant("k6");
    await reinitialiserEnvoyeNonAcquittes();
    const row = await db.syncFileSortante.findUnique({ where: { cle: "k6" } });
    expect(row?.statut).toBe("en_attente");
  });
});
