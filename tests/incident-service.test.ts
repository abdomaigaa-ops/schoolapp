import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  fichierFindUnique: vi.fn(),
  periodeFindFirst: vi.fn(),
  getSurveillances: vi.fn(),
  signalerIncidentCentral: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    fichierMessage: { findUnique: m.fichierFindUnique },
    periodeSurveillance: { findFirst: m.periodeFindFirst },
  },
}));
vi.mock("@/features/doctorant/server/central-client", () => {
  const client = {
    getSurveillances: m.getSurveillances,
    signalerIncident: m.signalerIncidentCentral,
  };
  return { getCentralClient: () => client, getLocalCentralClient: () => client };
});

import { estDoctorant, signalerIncident } from "@/features/doctorant/server/moi";
import { ErreurApi } from "@/features/encadrement/server/http";

const etudiant = { id: "s1", level: "Doctorat 1", studentNumber: "D1" } as never;
const surveillance = {
  id: "surv_31",
  intitule: "Examen",
  ue: "INF-303-1",
  ueTitre: "Programmation",
  date: "2027-01-12",
  debut: "08:00",
  fin: "10:00",
  salle: "A1",
  effectif: 30,
  surveillants: [],
  consignes: "",
};

async function erreurDe(promesse: Promise<unknown>): Promise<ErreurApi> {
  try {
    await promesse;
  } catch (error) {
    expect(error).toBeInstanceOf(ErreurApi);
    return error as ErreurApi;
  }
  throw new Error("ErreurApi attendue");
}

describe("signalerIncident — validation avant l'appel central", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getSurveillances.mockResolvedValue([surveillance]);
    // Période de surveillance activée par le central (condition de visibilité C8).
    m.periodeFindFirst.mockResolvedValue({
      id: "per-1",
      libelle: "Examens",
      du: "2026-12-01",
      au: "2027-02-28",
      active: true,
    });
  });

  it("refuse une surveillance qui n'est pas dans les affectations du doctorant (403)", async () => {
    m.getSurveillances.mockResolvedValueOnce([]);
    const err = await erreurDe(signalerIncident(etudiant, "surv_99", "incident", null));
    expect(err.status).toBe(403);
    expect(m.signalerIncidentCentral).not.toHaveBeenCalled();
  });

  it("refuse une pièce jointe introuvable (422)", async () => {
    m.fichierFindUnique.mockResolvedValueOnce(null);
    const err = await erreurDe(signalerIncident(etudiant, "surv_31", "incident", "f_inconnu"));
    expect(err.status).toBe(422);
    expect(err.message).toContain("introuvable");
  });

  it("refuse un fichier de plus de 10 Mo (422)", async () => {
    m.fichierFindUnique.mockResolvedValueOnce({ id: "f1", taille: 10 * 1024 * 1024 + 1, type: "application/pdf" });
    const err = await erreurDe(signalerIncident(etudiant, "surv_31", "incident", "f1"));
    expect(err.status).toBe(422);
    expect(err.message).toContain("trop volumineuse");
  });

  it("refuse un type de pièce jointe non autorisé (422)", async () => {
    m.fichierFindUnique.mockResolvedValueOnce({ id: "f1", taille: 1000, type: "application/x-msdownload" });
    const err = await erreurDe(signalerIncident(etudiant, "surv_31", "incident", "f1"));
    expect(err.status).toBe(422);
    expect(err.message).toContain("non autorisé");
  });

  it("accepte un PDF valide et le transmet au système central", async () => {
    m.fichierFindUnique.mockResolvedValueOnce({ id: "f1", taille: 1000, type: "application/pdf" });
    m.signalerIncidentCentral.mockResolvedValueOnce({ id: "inc_1", texte: "incident", statut: "ouvert" });
    const res = await signalerIncident(etudiant, "surv_31", "incident", "f1");
    expect(m.signalerIncidentCentral).toHaveBeenCalledWith("surv_31", "incident", "f1", "s1");
    expect(res).toEqual({ id: "inc_1", texte: "incident", statut: "ouvert" });
  });

  it("sans pièce jointe : pas de lecture de fichier", async () => {
    m.signalerIncidentCentral.mockResolvedValueOnce({ id: "inc_2", texte: "", statut: "ouvert" });
    await signalerIncident(etudiant, "surv_31", "", null);
    expect(m.fichierFindUnique).not.toHaveBeenCalled();
    expect(m.signalerIncidentCentral).toHaveBeenCalledWith("surv_31", "", null, "s1");
  });
});

describe("estDoctorant", () => {
  it("reconnaît un niveau doctorat, refuse licence et master", () => {
    expect(estDoctorant({ level: "Doctorat 1" })).toBe(true);
    expect(estDoctorant({ level: "Doctorat" })).toBe(true);
    expect(estDoctorant({ level: "Licence 3" })).toBe(false);
    expect(estDoctorant({ level: "Master 2" })).toBe(false);
  });
});
