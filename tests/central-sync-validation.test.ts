import { beforeEach, describe, expect, it, vi } from "vitest";

const { recevoirEvenementMock } = vi.hoisted(() => ({
  recevoirEvenementMock: vi.fn(),
}));

vi.mock("@/features/synchronisation/server/sync-service", () => ({
  recevoirEvenement: recevoirEvenementMock,
}));

import { POST } from "@/app/api/v1/central/sync/route";

const URL = "http://localhost/api/v1/central/sync";
const BASE_EVENT = {
  idEvenement: "event-validation-1",
  entite: "note",
  idCentral: "evaluation-validation-1",
  version: 1,
  date: "2026-12-01",
  operation: "creer",
  donnees: {
    teacherId: "teacher-1",
    code: "UE-1",
    course: "Cours",
    group: "G1",
    evaluation: "Devoir",
    statut: "enregistre",
    notes: [{ etudiantId: "student-1", valeur: 12 }],
  },
};

function request(
  body: string,
  headers: Record<string, string> = {},
): Request {
  return new Request(URL, {
    method: "POST",
    headers: {
      authorization: "Bearer sync-test-key",
      "content-type": "application/json",
      ...headers,
    },
    body,
  });
}

async function post(value: unknown, headers?: Record<string, string>) {
  return POST(request(JSON.stringify(value), headers));
}

describe("POST /api/v1/central/sync — validation", () => {
  beforeEach(() => {
    process.env.CENTRAL_API_KEY = "sync-test-key";
    recevoirEvenementMock.mockReset();
    recevoirEvenementMock.mockImplementation(async (event: { idEvenement: string }) => ({
      statut: "applique",
      idEvenement: event.idEvenement,
    }));
  });

  it("accepte un événement conforme et transmet les valeurs typées sans coercition", async () => {
    const response = await post(BASE_EVENT);

    expect(response.status).toBe(200);
    expect(recevoirEvenementMock).toHaveBeenCalledOnce();
    expect(recevoirEvenementMock.mock.calls[0][0]).toMatchObject(BASE_EVENT);
  });

  it.each([
    ["entité inconnue", { ...BASE_EVENT, entite: "personne" }],
    ["version non entière", { ...BASE_EVENT, version: "1" }],
    ["version nulle", { ...BASE_EVENT, version: 0 }],
    ["date impossible", { ...BASE_EVENT, date: "2026-02-30" }],
    ["date hors plage", { ...BASE_EVENT, date: "2026-13-01" }],
    ["date-heure impossible", { ...BASE_EVENT, date: "2026-02-30T10:00:00Z" }],
    ["propriété inconnue", { ...BASE_EVENT, extra: true }],
    ["annulation incohérente", { ...BASE_EVENT, operation: "annuler", annule: false }],
    [
      "note hors plage",
      {
        ...BASE_EVENT,
        donnees: {
          ...BASE_EVENT.donnees,
          notes: [{ etudiantId: "student-1", valeur: 21 }],
        },
      },
    ],
  ])("refuse %s sans appeler le service", async (_label, event) => {
    const response = await post(event);

    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("refuse un emploi du temps dont l'heure de fin ne suit pas le début", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "emploiDuTemps",
      donnees: {
        courseId: "course-1",
        week: 12,
        day: 1,
        start: "10:00",
        end: "10:00",
        kind: "CM",
        room: "A1",
        teacher: "Professeur",
        group: "G1",
        semester: "S1",
        year: "2026",
      },
    });

    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte l'annulation d'un cours sans suppression", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "cours",
      operation: "annuler",
      annule: true,
      donnees: {},
    });

    expect(response.status).toBe(200);
    expect(recevoirEvenementMock).toHaveBeenCalledOnce();
  });

  it.each(["CM", "TD", "TP", "EXAMEN"])('accepte une note de type %s', async (type) => {
    const response = await post({
      ...BASE_EVENT,
      donnees: { ...BASE_EVENT.donnees, type },
    });
    expect(response.status).toBe(200);
    expect(recevoirEvenementMock).toHaveBeenCalledOnce();
  });

  it("refuse un type de note inconnu", async () => {
    const response = await post({
      ...BASE_EVENT,
      donnees: { ...BASE_EVENT.donnees, type: "AUTRE" },
    });
    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte la liste des étudiants d'évaluation fournie par le central", async () => {
    const response = await post({
      ...BASE_EVENT,
      donnees: {
        ...BASE_EVENT.donnees,
        type: "CM",
        etudiants: [
          { idCentral: "etu-1", matricule: "MAT-1", nom: "Diallo", prenom: "Awa", groupe: "G1" },
        ],
      },
    });
    expect(response.status).toBe(200);
    expect(recevoirEvenementMock).toHaveBeenCalledOnce();
  });

  it("refuse un type de contenu autre que JSON", async () => {
    const response = await POST(
      request(JSON.stringify(BASE_EVENT), { "content-type": "text/plain" }),
    );

    expect(response.status).toBe(415);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("refuse le corps au-delà de la limite même sans content-length", async () => {
    const body = " ".repeat(1024 * 1024 + 1);
    const response = await POST(request(body));

    expect(response.status).toBe(413);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });
});
