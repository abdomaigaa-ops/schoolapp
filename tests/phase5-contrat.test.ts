import { beforeEach, describe, expect, it, vi } from "vitest";

const { recevoirEvenementMock } = vi.hoisted(() => ({
  recevoirEvenementMock: vi.fn(),
}));

vi.mock("@/features/synchronisation/server/sync-service", () => ({
  recevoirEvenement: recevoirEvenementMock,
}));

import { POST } from "@/app/api/v1/central/sync/route";
import {
  MESSAGE_REGLES_ABSENTES,
  resoudreRegles,
  validerReglesDepuisMarque,
  validerReglesNotation,
  reglesDepuisMarque,
} from "@/lib/modules";

const URL = "http://localhost/api/v1/central/sync";
const BASE_EVENT = {
  idEvenement: "event-contrat-1",
  entite: "formation",
  idCentral: "form-1",
  version: 1,
  date: "2026-12-01",
  operation: "creer",
  donnees: { code: "F1", libelle: "Formation 1" },
};

function evenement(entite: string, donnees: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { ...BASE_EVENT, entite, idCentral: `${entite}-1`, donnees, ...extra };
}

async function post(value: unknown) {
  const response = await POST(
    new Request(URL, {
      method: "POST",
      headers: {
        authorization: "Bearer contrat-test-key",
        "content-type": "application/json",
      },
      body: JSON.stringify(value),
    }),
  );
  return response;
}

beforeEach(() => {
  process.env.CENTRAL_API_KEY = "contrat-test-key";
  recevoirEvenementMock.mockReset();
  recevoirEvenementMock.mockImplementation(async (event: { idEvenement: string }) => ({
    statut: "applique",
    idEvenement: event.idEvenement,
  }));
});

describe("Phase 5 — contrat : champs manquants", () => {
  it.each([
    ["formation sans libelle", "formation", { code: "F1" }],
    ["formation avec code vide", "formation", { code: "  ", libelle: "F1" }],
    ["niveau sans versionProgrammeId", "niveau", { formationId: "f", code: "L1", libelle: "L1" }],
    ["niveauSemestre sans semestreId", "niveauSemestre", { niveauId: "n" }],
    ["semestre sans anneeId", "semestre", { code: "S1", libelle: "Semestre 1" }],
    ["ue sans semestreId", "ue", { code: "UE1", libelle: "UE 1" }],
    ["ecue sans ueId", "ecue", { code: "ECUE1", libelle: "ECUE 1" }],
    ["groupe sans type", "groupe", { niveauId: "n", versionProgrammeId: "vp", anneeId: "a", code: "TD1", libelle: "TD 1" }],
    ["inscriptionAnnuelle sans studentId", "inscriptionAnnuelle", { formationId: "f", niveauId: "n", anneeId: "a", statut: "Active" }],
    ["inscriptionAnnuelle sans statut", "inscriptionAnnuelle", { studentId: "s", formationId: "f", niveauId: "n", anneeId: "a" }],
    ["evaluation sans type", "evaluation", { responsableId: "t", code: "UE1", course: "Cours", group: "G1", evaluation: "Devoir", statut: "soumis", notes: [] }],
    ["etudiant sans identité", "etudiant", { firstName: "Awa", lastName: "Diallo", email: "awa@test.local" }],
    ["note sans liste de notes", "note", { teacherId: "t", code: "UE1", course: "Cours", group: "G1", evaluation: "Devoir", type: "CM", statut: "soumis" }],
  ])("refuse %s sans appeler le service", async (_label, entite, donnees) => {
    const response = await post(evenement(entite, donnees));

    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });
});

describe("Phase 5 — contrat : types faux et crédits non décimaux", () => {
  it.each([
    ["crédits texte sur une UE", "ue", { semestreId: "s", code: "UE1", libelle: "UE 1", credits: "2.5" }],
    ["crédits illisibles sur une UE", "ue", { semestreId: "s", code: "UE1", libelle: "UE 1", credits: "abc" }],
    ["coefficient booléen sur une ECUE", "ecue", { ueId: "u", code: "E1", libelle: "E", coefficient: true }],
    ["crédits texte sur une ECUE", "ecue", { ueId: "u", code: "E1", libelle: "E", credits: "0.5" }],
    ["ordre texte sur un niveau", "niveau", { formationId: "f", versionProgrammeId: "vp", code: "L1", libelle: "L1", ordre: "1" }],
    ["code numérique sur une formation", "formation", { code: 42, libelle: "Formation" }],
    ["type numérique sur un groupe", "groupe", { niveauId: "n", versionProgrammeId: "vp", anneeId: "a", code: "TD1", libelle: "TD 1", type: 42 }],
    ["date impossible sur une inscription", "inscriptionAnnuelle", { studentId: "s", formationId: "f", niveauId: "n", anneeId: "a", statut: "Active", dateDebut: "2026-02-30" }],
    ["statut d'inscription en minuscules", "inscriptionAnnuelle", { studentId: "s", formationId: "f", niveauId: "n", anneeId: "a", statut: "active" }],
    ["version texte sur une évaluation", "evaluation", { responsableId: "t", code: "UE1", course: "Cours", group: "G1", evaluation: "Devoir", type: "CM", statut: "soumis", notes: [], version: "2" }],
    ["note texte sur une note", "note", { teacherId: "t", code: "UE1", course: "Cours", group: "G1", evaluation: "Devoir", type: "CM", statut: "soumis", notes: [{ etudiantId: "s1", valeur: "12" }] }],
    ["email invalide sur un étudiant", "etudiant", { studentNumber: "MAT-1", firstName: "Awa", lastName: "Diallo", email: "pas-un-email" }],
    ["numéro de semaine nul", "semaine", { semestre: "S1", numero: 0, dateDebut: "2026-09-28", dateFin: "2026-10-04" }],
    ["date de fin avant le début sur une semaine", "semaine", { semestre: "S1", numero: 1, dateDebut: "2026-10-04", dateFin: "2026-09-28" }],
    ["champ texte numérique sur un étudiant", "etudiant", { studentNumber: "MAT-1", firstName: 123, lastName: "Diallo", email: "awa@test.local" }],
  ])("refuse %s", async (_label, entite, donnees) => {
    const response = await post(evenement(entite, donnees));

    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte les crédits décimaux et un coefficient null sans conversion", async () => {
    const ue = await post(evenement("ue", { semestreId: "s", code: "UE1", libelle: "UE 1", credits: 2.5, coefficient: 1.5 }));
    expect(ue.status).toBe(200);

    const ecue = await post(
      evenement("ecue", { ueId: "u", code: "E1", libelle: "E", credits: 0.5, coefficient: null }),
    );
    expect(ecue.status).toBe(200);

    expect(recevoirEvenementMock).toHaveBeenCalledTimes(2);
    expect(recevoirEvenementMock.mock.calls[0][0].donnees.credits).toBe(2.5);
    expect(recevoirEvenementMock.mock.calls[1][0].donnees.coefficient).toBeNull();
  });
});

function reglesCompletes(modif: Record<string, unknown> = {}) {
  return {
    schema: { poidsCc: 40, poidsTp: 20, poidsExamen: 40 },
    seuilValidation: 10,
    seuilCompensationSemestre: null,
    juryPeutRelever: true,
    meilleureSessionRattrapage: true,
    compensationModule: true,
    compensationSemestre: false,
    statutDefaillantActif: true,
    affichePonderations: false,
    ...modif,
  };
}

describe("Phase 5 — contrat : règles incomplètes ou invalides", () => {
  it.each([
    ["règles absentes", undefined],
    ["règles nulles", null],
    ["règles en tableau", []],
    ["schéma absent", { ...reglesCompletes(), schema: undefined }],
    ["poids examen absent", { ...reglesCompletes(), schema: { poidsCc: 40, poidsTp: 20 } }],
    ["poids texte", { ...reglesCompletes(), schema: { poidsCc: "40", poidsTp: 20, poidsExamen: 40 } }],
    ["poids négatif", { ...reglesCompletes(), schema: { poidsCc: -1, poidsTp: 20, poidsExamen: 40 } }],
    ["seuil absent", { ...reglesCompletes(), seuilValidation: undefined }],
    ["seuil texte", { ...reglesCompletes(), seuilValidation: "10" }],
    ["seuil hors plage", { ...reglesCompletes(), seuilValidation: 21 }],
    ["seuil de compensation texte", { ...reglesCompletes(), seuilCompensationSemestre: "8" }],
    ["booléen manquant", { ...reglesCompletes(), compensationModule: undefined }],
    ["booléen texte", { ...reglesCompletes(), juryPeutRelever: "true" }],
  ])("refuse %s sans valeur par défaut", (_label, surcharge) => {
    expect(validerReglesNotation(surcharge)).toEqual({
      ok: false,
      erreur: MESSAGE_REGLES_ABSENTES,
    });
    expect(() => resoudreRegles("UNIVERSITE_LMD", surcharge)).toThrow(MESSAGE_REGLES_ABSENTES);
  });

  it("accepte des règles complètes sans ajouter de champ manquant", () => {
    const resultat = validerReglesNotation(reglesCompletes());
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.regles.seuilCompensationSemestre).toBeNull();
    expect(Object.keys(resultat.regles).sort()).toEqual(
      Object.keys(reglesCompletes()).sort(),
    );
  });

  it("n'accepte plus l'ancienne clé extra.regles", () => {
    const marque = {
      profilEtablissement: "UNIVERSITE_LMD" as const,
      extra: { regles: reglesCompletes() },
    };
    expect(validerReglesDepuisMarque(marque)).toEqual({
      ok: false,
      erreur: MESSAGE_REGLES_ABSENTES,
    });
    expect(() => reglesDepuisMarque(marque)).toThrow(MESSAGE_REGLES_ABSENTES);
  });
});
