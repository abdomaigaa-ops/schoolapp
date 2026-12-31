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
    type: "CM",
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

  it("accepte version, session et séquence sur une évaluation", async () => {
    const response = await post({
      ...BASE_EVENT,
      donnees: { ...BASE_EVENT.donnees, version: 2, session: "ordinaire", sequence: 1 },
    });
    expect(response.status).toBe(200);
  });

  it.each([
    ["type d'évaluation absent", { type: undefined }],
    ["version non entière", { version: 1.5 }],
    ["séquence nulle", { sequence: 0 }],
    ["session non textuelle", { session: 3 }],
  ])("refuse une évaluation avec %s", async (_label, champs) => {
    const valeurs = champs as Record<string, unknown>;
    const donnees: Record<string, unknown> = { ...BASE_EVENT.donnees, ...valeurs };
    if (valeurs.type === undefined && "type" in valeurs) delete donnees.type;
    const response = await post({ ...BASE_EVENT, donnees });
    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte une cible UE ou ECUE sur un résultat et une évaluation", async () => {
    for (const [entite, base] of [
      ["note", BASE_EVENT.donnees],
      ["resultat", { studentId: "student-1", courseId: "course-1", year: "2026", semester: "S1", coefficient: 1, credits: 1 }],
    ] as const) {
      for (const targetType of ["UE", "ECUE"]) {
        const response = await post({
          ...BASE_EVENT,
          entite,
          donnees: { ...base, targetType, targetId: "cible-1" },
        });
        expect(response.status, `${entite}/${targetType}`).toBe(200);
      }
    }
  });

  it.each([
    ["type de cible inconnu", { targetType: "FORMATION", targetId: "cible-1" }],
    ["cible sans identifiant", { targetType: "UE" }],
    ["identifiant sans type de cible", { targetId: "cible-1" }],
  ])("refuse une cible invalide sur une évaluation : %s", async (_label, cible) => {
    for (const entite of ["note", "resultat"] as const) {
      const donnees =
        entite === "note"
          ? { ...BASE_EVENT.donnees, ...cible }
          : { studentId: "student-1", courseId: "course-1", year: "2026", semester: "S1", coefficient: 1, credits: 1, ...cible };
      const response = await post({ ...BASE_EVENT, entite, donnees });
      expect(response.status, entite).toBe(400);
    }
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte une evaluation conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "evaluation",
      idCentral: "eval-i",
      donnees: {
        responsableId: "teacher-1",
        code: "UE-1",
        course: "Cours",
        group: "G1",
        evaluation: "Devoir",
        type: "CM",
        statut: "enregistre",
        notes: [{ etudiantId: "student-1", valeur: 12 }],
      },
    });
    expect(response.status).toBe(200);
  });

  it("accepte un groupe conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "groupe",
      donnees: { niveauId: "niv-i", versionProgrammeId: "vp-i", anneeId: "a-i", code: "TD1", libelle: "TD 1", type: "TD" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte un ecue conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "ecue",
      donnees: { ueId: "ue-i", code: "ECUE1", libelle: "ECUE 1" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte une ue conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "ue",
      donnees: { semestreId: "sem-i", code: "UE1", libelle: "UE 1" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte un semestre conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "semestre",
      donnees: { anneeId: "a-i", code: "S1", libelle: "Semestre 1" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte un niveauSemestre conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "niveauSemestre",
      donnees: { niveauId: "niv-i", semestreId: "sem-i" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte un niveau conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "niveau",
      donnees: { formationId: "f-i", versionProgrammeId: "vp-i", code: "L1", libelle: "Licence 1" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte une versionProgrammeAnnee conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "versionProgrammeAnnee",
      donnees: { versionProgrammeId: "vp-i", anneeId: "a-i" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte une versionProgramme conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "versionProgramme",
      donnees: { formationId: "f-i", code: "VP1" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte une formation conforme", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "formation",
      donnees: { code: "F1", libelle: "Formation 1" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte une identité étudiante sans champs académiques", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "etudiant",
      donnees: { studentNumber: "MAT-1", firstName: "Awa", lastName: "Diallo", email: "awa@test.local" },
    });
    expect(response.status).toBe(200);
  });

  it("accepte une inscription annuelle conforme et refuse un statut inconnu", async () => {
    const base = { studentId: "etu-1", formationId: "form-1", niveauId: "niv-1", anneeId: "annee-1" };
    const ok = await post({ ...BASE_EVENT, entite: "inscriptionAnnuelle", donnees: { ...base, statut: "Active" } });
    expect(ok.status).toBe(200);
    recevoirEvenementMock.mockClear();
    const ko = await post({ ...BASE_EVENT, entite: "inscriptionAnnuelle", donnees: { ...base, statut: "Inconnu" } });
    expect(ko.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte une grille horaire structurée sans valeur par défaut", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "grille",
      donnees: {
        version: "2026-12-01",
        fuseau: "Africa/Niamey",
        jours: [1, 2, 3, { idCentral: "j4", libelle: "Jeudi", ordre: 4 }],
        creneaux: [{ idCentral: "cr1", libelle: "Créneau 1", debut: "08:00", fin: "10:00", ordre: 1 }],
        pauses: [{ idCentral: "pa1", libelle: "Pause", debut: "10:00", fin: "10:30", ordre: 2 }],
        valideDu: "2026-09-28",
        valideAu: "2027-02-06",
      },
    });
    expect(response.status).toBe(200);
  });

  it.each([
    ["fuseau absent", { fuseau: undefined }],
    ["jour hors plage", { jours: [8] }],
    ["jour 7 hors plage 1..6", { jours: [7] }],
    ["portée non textuelle", { faculte: 12 }],
    ["créneau inversé", { creneaux: [{ idCentral: "cr1", debut: "10:00", fin: "09:00", ordre: 1 }] }],
    ["pause sans identifiant", { pauses: [{ idCentral: "", debut: "10:00", fin: "10:30", ordre: 2 }] }],
    ["validité inversée", { valideDu: "2027-01-01", valideAu: "2026-01-01" }],
  ])("refuse une grille invalide : %s", async (_label, champs) => {
    const valeurs = champs as Record<string, unknown>;
    const donnees: Record<string, unknown> = {
      version: "2026-12-01",
      fuseau: "Africa/Niamey",
      jours: [1, 2],
      creneaux: [{ idCentral: "cr1", debut: "08:00", fin: "10:00", ordre: 1 }],
      pauses: [],
      valideDu: "2026-09-28",
      valideAu: "2027-02-06",
      ...valeurs,
    };
    if (valeurs.fuseau === undefined && "fuseau" in valeurs) delete donnees.fuseau;
    const response = await post({ ...BASE_EVENT, entite: "grille", donnees });
    expect(response.status).toBe(400);
    expect(recevoirEvenementMock).not.toHaveBeenCalled();
  });

  it("accepte un enseignant avec ses affiliations institutionnelles", async () => {
    const response = await post({
      ...BASE_EVENT,
      entite: "enseignant",
      donnees: {
        teacherNumber: "ENS-1",
        firstName: "Awa",
        lastName: "Diallo",
        email: "awa@test.local",
        affiliations: [
          {
            facultyId: "fac-1",
            facultyLabel: "Faculté des Sciences",
            departmentId: "dep-1",
            departmentLabel: "Département de mathématiques",
          },
          { facultyId: "fac-1", facultyLabel: "Faculté des Sciences", departmentId: null, departmentLabel: null },
        ],
      },
    });
    expect(response.status).toBe(200);
  });

  it.each([
    ["affiliations non liste", { affiliations: { facultyId: "f" } }],
    ["affiliation sans facultyLabel", { affiliations: [{ facultyId: "f", departmentId: null, departmentLabel: null }] }],
    ["affiliation avec champ inconnu", { affiliations: [{ facultyId: "f", facultyLabel: "F", departmentId: null, departmentLabel: null, extra: "x" }] }],
    ["affiliation label vide", { affiliations: [{ facultyId: "f", facultyLabel: "  ", departmentId: null, departmentLabel: null }] }],
  ])("refuse un enseignant avec %s", async (_label, champs) => {
    const response = await post({
      ...BASE_EVENT,
      entite: "enseignant",
      donnees: {
        teacherNumber: "ENS-1",
        firstName: "Awa",
        lastName: "Diallo",
        email: "awa@test.local",
        ...champs,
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
