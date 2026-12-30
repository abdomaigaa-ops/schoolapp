import { beforeEach, describe, expect, it, vi } from "vitest";

const { etat, fakeDb } = vi.hoisted(() => {
  type Row = Record<string, any>;
  const etat = {
    evenements: [] as Row[],
    students: new Map<string, Row>(),
    courses: new Map<string, Row>(),
    grades: [] as Row[],
    evaluations: new Map<string, Row>(),
    notes: [] as Row[],
    evaluationEtudiants: [] as Row[],
    audit: [] as Row[],
    sortante: new Map<string, Row>(),
  };

function correspond(row: Row, where: Row): boolean {
  return Object.entries(where).every(([cle, valeur]) => {
    if (valeur && typeof valeur === "object" && !(valeur instanceof Date)) return true;
    return row[cle] === valeur;
  });
}

  const fakeDb: Record<string, any> = {
  syncEvenementEntrant: {
    async findMany(args: { where?: Row; orderBy?: Row } = {}) {
      return etat.evenements
        .filter((e) => correspond(e, args.where ?? {}))
        .sort((a, b) => a.dateReception.getTime() - b.dateReception.getTime());
    },
    async findUnique({ where }: { where: Row }) {
      return etat.evenements.find((e) => e.idEvenement === where.idEvenement) ?? null;
    },
    async create({ data }: { data: Row }) {
      const row = { ...data, dateReception: new Date() };
      etat.evenements.push(row);
      return row;
    },
    async update({ where, data }: { where: Row; data: Row }) {
      const row = etat.evenements.find((e) => e.idEvenement === where.idEvenement);
      if (!row) throw new Error("evenement introuvable");
      Object.assign(row, data);
      return row;
    },
  },
  student: {
    async findUnique({ where }: { where: Row }) {
      if (where.id) return etat.students.get(where.id) ?? null;
      if (where.studentNumber) {
        return [...etat.students.values()].find((s) => s.studentNumber === where.studentNumber) ?? null;
      }
      return null;
    },
    async findMany() {
      return [...etat.students.values()];
    },
  },
  course: {
    async findUnique({ where }: { where: Row }) {
      return etat.courses.get(where.id) ?? null;
    },
  },
  grade: {
    async findUnique({ where }: { where: Row }) {
      return etat.grades.find((g) => g.idCentral === where.idCentral) ?? null;
    },
    async findFirst({ where }: { where: Row }) {
      return etat.grades.find((g) => correspond(g, where)) ?? null;
    },
    async create({ data }: { data: Row }) {
      const row = { id: data.id ?? `grade-${etat.grades.length + 1}`, ...data };
      etat.grades.push(row);
      return row;
    },
    async update({ where, data }: { where: Row; data: Row }) {
      const row = etat.grades.find((g) => g.id === where.id);
      if (!row) throw new Error("note introuvable");
      Object.assign(row, data);
      return row;
    },
    async updateMany({ where, data }: { where: Row; data: Row }) {
      const cibles = etat.grades.filter((g) => correspond(g, where));
      for (const row of cibles) Object.assign(row, data);
      return { count: cibles.length };
    },
  },
  evaluationCentrale: {
    async findUnique({ where }: { where: Row }) {
      return etat.evaluations.get(where.id) ?? null;
    },
    async findFirst({ where }: { where: Row }) {
      return (
        [...etat.evaluations.values()].find((e) => correspond(e, where)) ?? null
      );
    },
    async upsert({ where, create, update }: { where: Row; create: Row; update: Row }) {
      const existante = etat.evaluations.get(where.id);
      if (existante) {
        Object.assign(existante, update);
        return existante;
      }
      const row = { ...create };
      etat.evaluations.set(where.id, row);
      return row;
    },
    async update({ where, data }: { where: Row; data: Row }) {
      const row = etat.evaluations.get(where.id);
      if (!row) throw new Error("évaluation introuvable");
      Object.assign(row, data);
      return row;
    },
    async updateMany({ where, data }: { where: Row; data: Row }) {
      const cibles = [...etat.evaluations.values()].filter((e) => correspond(e, where));
      for (const row of cibles) Object.assign(row, data);
      return { count: cibles.length };
    },
    async findMany({ where }: { where?: Row } = {}) {
      return [...etat.evaluations.values()].filter((e) => correspond(e, where ?? {}));
    },
  },
  noteEvaluation: {
    async upsert({ where, create, update }: { where: Row; create: Row; update: Row }) {
      const cle = where.evaluationId_etudiantId;
      const existante = etat.notes.find(
        (n) => n.evaluationId === cle.evaluationId && n.etudiantId === cle.etudiantId,
      );
      if (existante) {
        Object.assign(existante, update);
        return existante;
      }
      const row = { ...create };
      etat.notes.push(row);
      return row;
    },
    async findMany({ where }: { where?: Row } = {}) {
      return etat.notes.filter((n) => correspond(n, where ?? {}));
    },
    async updateMany({ where, data }: { where: Row; data: Row }) {
      const cibles = etat.notes.filter((n) => correspond(n, where));
      for (const row of cibles) Object.assign(row, data);
      return { count: cibles.length };
    },
  },
  evaluationEtudiant: {
    async upsert({ where, create }: { where: Row; create: Row }) {
      const cle = where.evaluationId_studentId;
      const existante = etat.evaluationEtudiants.find(
        (e) => e.evaluationId === cle.evaluationId && e.studentId === cle.studentId,
      );
      if (existante) return existante;
      const row = { ...create };
      etat.evaluationEtudiants.push(row);
      return row;
    },
    async findMany({ where }: { where?: Row } = {}) {
      return etat.evaluationEtudiants
        .filter((e) => correspond(e, where ?? {}))
        .map((e) => ({ ...e, student: etat.students.get(e.studentId) }));
    },
  },
  auditNote: {
    async create({ data }: { data: Row }) {
      const row = { ...data };
      etat.audit.push(row);
      return row;
    },
  },
  syncFileSortante: {
    async upsert({ where, create }: { where: Row; create: Row }) {
      const existante = etat.sortante.get(where.cle);
      if (existante) return existante;
      const row = { ...create, statut: "en_attente", tentatives: 0 };
      etat.sortante.set(where.cle, row);
      return row;
    },
    async findMany({ where }: { where?: Row } = {}) {
      return [...etat.sortante.values()].filter((e) => {
        if (where?.statut?.not) return e.statut !== where.statut.not;
        return true;
      });
    },
  },
  async $transaction(fn: (tx: Row) => Promise<unknown>) {
    return fn(fakeDb);
  },
};
  return { etat, fakeDb };
});

vi.mock("@/lib/db", () => ({ db: fakeDb }));
vi.mock("server-only", () => ({}));

import {
  appliquerEvenement,
  acquitter,
  creerFile,
  elementsAReenvoyer,
  enqueuer,
  marquerEnvoye,
  reinitialiserEnAttente,
} from "@/features/synchronisation/domain/synchronisation";
import { recevoirEvenement } from "@/features/synchronisation/server/sync-service";
import { soumettreFeuilleEnseignant } from "@/features/notes/server/notes-service";

const MAINTENANT = "2026-12-27T10:00:00Z";

beforeEach(() => {
  etat.evenements = [];
  etat.students = new Map();
  etat.courses = new Map();
  etat.grades = [];
  etat.evaluations = new Map();
  etat.notes = [];
  etat.evaluationEtudiants = [];
  etat.audit = [];
  etat.sortante = new Map();
  process.env.CENTRAL_API_KEY = "cle-test";
});

describe("Phase 5 — annulations idempotentes et sans suppression", () => {
  const creation = {
    idEvenement: "e1",
    entite: "formation",
    idCentral: "f1",
    version: 1,
    date: "2026-12-01",
    operation: "creer" as const,
    donnees: { code: "F1", libelle: "Formation 1" },
  };
  const annulation = {
    idEvenement: "e2",
    entite: "formation",
    idCentral: "f1",
    version: 2,
    date: "2026-12-02",
    operation: "annuler" as const,
    donnees: { motifAnnulation: "Doublon" },
    annule: true,
  };

  it("une annulation masque sans supprimer les valeurs", () => {
    const r1 = appliquerEvenement(null, creation, MAINTENANT);
    const r2 = appliquerEvenement(r1.entite, annulation, MAINTENANT);
    expect(r2.statut).toBe("annulation");
    expect(r2.entite.annule).toBe(true);
    expect(r2.entite.valeurs).toEqual({ motifAnnulation: "Doublon" });
    expect(r2.entite.historique).toHaveLength(2);
  });

  it("rejouer la même annulation est un doublon sans nouvel effet", () => {
    const r1 = appliquerEvenement(null, creation, MAINTENANT);
    const r2 = appliquerEvenement(r1.entite, annulation, MAINTENANT);
    const r3 = appliquerEvenement(r2.entite, annulation, MAINTENANT);
    expect(r3.statut).toBe("doublon");
    expect(r3.entite.annule).toBe(true);
    expect(r3.entite.historique).toHaveLength(r2.entite.historique.length);
  });

  it("une annulation avec un autre identifiant et les mêmes données reste un doublon", () => {
    const r1 = appliquerEvenement(null, creation, MAINTENANT);
    const r2 = appliquerEvenement(r1.entite, annulation, MAINTENANT);
    const r3 = appliquerEvenement(r2.entite, { ...annulation, idEvenement: "e2bis" }, MAINTENANT);
    expect(r3.statut).toBe("doublon");
    expect(r3.entite.annule).toBe(true);
    expect(r3.entite.valeurs).toEqual({ motifAnnulation: "Doublon" });
  });
});

describe("Phase 5 — publication par statut central", () => {
  function ajouterDependances() {
    etat.students.set("s1", { id: "s1", studentNumber: "MAT1", firstName: "Awa", lastName: "Diallo" });
    etat.courses.set("c1", { id: "c1", code: "MAT3011" });
  }

  function resultat(idEvenement: string, version: number, donnees: Record<string, any>, extra: Record<string, any> = {}) {
    return recevoirEvenement({
      idEvenement,
      entite: "resultat",
      idCentral: "resultat-g1",
      version,
      date: "2026-12-01",
      operation: "creer",
      donnees: {
        studentId: "s1",
        courseId: "c1",
        year: "2026/2027",
        semester: "S3",
        coefficient: 1,
        credits: 1,
        value: 14,
        ...donnees,
      },
      ...extra,
    });
  }

  it("un statut non validé ne publie pas, même si publishedAt est fourni", async () => {
    ajouterDependances();
    const r = await resultat("ev-r1", 1, {
      status: "en_controle",
      publishedAt: "2026-12-01T10:00:00.000Z",
    });
    expect(r.statut).toBe("applique");
    expect(etat.grades).toHaveLength(1);
    expect(etat.grades[0].status).toBe("en_controle");
    expect(etat.grades[0].publishedAt).toBeNull();
  });

  it("un statut central validé ou publié publie le résultat", async () => {
    ajouterDependances();
    await resultat("ev-r1", 1, {
      status: "en_controle",
      publishedAt: "2026-12-01T10:00:00.000Z",
    });
    await resultat("ev-r2", 2, {
      status: "validee",
      publishedAt: "2026-12-02T10:00:00.000Z",
    });
    expect(etat.grades[0].status).toBe("validee");
    expect(etat.grades[0].publishedAt).toEqual(new Date("2026-12-02T10:00:00.000Z"));

    await resultat(
      "ev-r3",
      3,
      { status: "publiee", final: 14, semester: "S4" },
      { idCentral: "resultat-g2" },
    );
    const g2 = etat.grades.find((g) => g.idCentral === "resultat-g2");
    expect(g2?.status).toBe("publiee");
    // Aucune date de publication n'est inventée si le central n'en fournit pas.
    expect(g2?.publishedAt).toBeNull();
  });

  it("une annulation du résultat masque la ligne sans la supprimer, et reste idempotente", async () => {
    ajouterDependances();
    await resultat("ev-r1", 1, { status: "publiee", publishedAt: "2026-12-01T10:00:00.000Z" });
    const ann = await resultat("ev-r2", 2, {}, { operation: "annuler", annule: true });
    expect(ann.statut).toBe("annulation");
    expect(etat.grades).toHaveLength(1);
    expect(etat.grades[0].annule).toBe(true);
    expect(etat.grades[0].value).toBe(14);

    const replay = await resultat("ev-r2", 2, {}, { operation: "annuler", annule: true });
    expect(replay.statut).toBe("doublon");
    expect(etat.evenements.filter((e) => e.idEvenement === "ev-r2")).toHaveLength(1);
    expect(etat.grades).toHaveLength(1);
  });

  it("une dépendance manquante met l'événement en attente puis le rejoue", async () => {
    const premier = await resultat("ev-r1", 1, {
      status: "validee",
      publishedAt: "2026-12-01T10:00:00.000Z",
    });
    expect(premier.statut).toBe("en_attente");
    expect(etat.grades).toHaveLength(0);
    expect(etat.evenements[0].statut).toBe("en_attente");

    ajouterDependances();
    // Le rejeu a lieu avant le traitement du nouvel appel.
    const suite = await resultat(
      "ev-r2",
      1,
      { status: "validee", semester: "S4" },
      { idCentral: "resultat-g2" },
    );
    expect(suite.statut).toBe("applique");
    expect(etat.evenements.find((e) => e.idEvenement === "ev-r1")?.statut).toBe("applique");
    expect(etat.grades).toHaveLength(2);
    const rejoue = etat.grades.find((g) => g.idCentral === "resultat-g1");
    expect(rejoue?.status).toBe("validee");
    expect(rejoue?.publishedAt).toEqual(new Date("2026-12-01T10:00:00.000Z"));
  });

  it("une soumission locale ne publie pas : le statut central reste celui du central", async () => {
    const response = await recevoirEvenement({
      idEvenement: "ev-n1",
      entite: "note",
      idCentral: "eval-1",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: {
        responsableId: "t1",
        code: "UE1",
        course: "Cours",
        group: "G1",
        evaluation: "Devoir",
        type: "CM",
        statut: "soumis",
        notes: [],
      },
    });
    expect(response.statut).toBe("applique");
    const evaluation = etat.evaluations.get("eval-1")!;
    expect(evaluation.statut).toBe("soumis");
    expect(evaluation.statutCentral).toBeNull();
    expect("publishedAt" in evaluation).toBe(false);

    await recevoirEvenement({
      idEvenement: "ev-n2",
      entite: "note",
      idCentral: "eval-1",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour",
      donnees: {
        responsableId: "t1",
        code: "UE1",
        course: "Cours",
        group: "G1",
        evaluation: "Devoir",
        type: "CM",
        statut: "validee",
        notes: [],
      },
    });
    expect(etat.evaluations.get("eval-1")!.statut).toBe("soumis");
    expect(etat.evaluations.get("eval-1")!.statutCentral).toBe("validee");
  });

  it("soumettre la feuille enregistre un statut local et met en file sans publier", async () => {
    etat.students.set("s1", { id: "s1", studentNumber: "MAT1", firstName: "Awa", lastName: "Diallo" });
    etat.evaluations.set("eval-1", {
      id: "eval-1",
      responsableId: "t1",
      ue: "UE1",
      ueTitre: "Cours",
      intitule: "Devoir",
      groupe: "G1",
      type: "CM",
      version: 1,
      session: "ordinaire",
      sequence: 1,
      targetType: "UE",
      targetId: "UE1",
      statut: "enregistre",
      statutCentral: null,
      annule: false,
      etudiants: "[]",
    });
    etat.evaluationEtudiants.push({ evaluationId: "eval-1", studentId: "s1" });

    const resultatSoumission = await soumettreFeuilleEnseignant("t1", "eval-1", { MAT1: 12 });
    expect(resultatSoumission.statut).toBe("soumis");
    const evaluation = etat.evaluations.get("eval-1")!;
    expect(evaluation.statut).toBe("soumis");
    expect(evaluation.statutCentral).toBeNull();
    expect("publishedAt" in evaluation).toBe(false);
    expect(evaluation.soumisPar).toBe("t1");

    const file = [...etat.sortante.values()];
    expect(file).toHaveLength(1);
    expect(file[0]!.entite).toBe("note");
    expect(file[0]!.donnees.statut).toBe("en_controle");
    expect(file[0]!.donnees.notes).toEqual([{ etudiantId: "s1", valeur: 12 }]);

    // Une fois soumise, la feuille est verrouillée et rien n'est publié.
    await expect(soumettreFeuilleEnseignant("t1", "eval-1", { MAT1: 13 })).rejects.toMatchObject({
      status: 409,
      code: "EVALUATION_VERROUILLEE",
    });
    expect(etat.sortante.size).toBe(1);
  });
});

describe("Phase 5 — rejeu de la file sortante", () => {
  it("réponse perdue : réinitialisation, renvoi et acquittement sans doublon", () => {
    let file = creerFile();
    const element = {
      id: "note:eval-1:uuid-1",
      entite: "note",
      operation: "creer" as const,
      donnees: { valeur: 12 },
      creeLe: "2026-12-27T09:00:00Z",
    };
    file = enqueuer(file, element);
    file = marquerEnvoye(file, element.id);
    // Réponse perdue : l'acquittement n'arrive pas.
    file = reinitialiserEnAttente(file);
    expect(elementsAReenvoyer(file)).toHaveLength(1);
    expect(elementsAReenvoyer(file)[0].statut).toBe("en_attente");
    expect(elementsAReenvoyer(file)[0].tentatives).toBe(1);

    // Rejeu avec la même clé : pas de second élément.
    file = enqueuer(file, element);
    expect(file.elements).toHaveLength(1);
    file = marquerEnvoye(file, element.id);
    expect(file.elements[0].tentatives).toBe(2);
    file = acquitter(file, element.id, "2026-12-27T09:05:00Z");
    expect(elementsAReenvoyer(file)).toHaveLength(0);
    expect(file.elements).toHaveLength(1);
  });

  it("reprend les éléments dans l'ordre de création", () => {
    let file = creerFile();
    file = enqueuer(file, {
      id: "k2",
      entite: "note",
      operation: "creer",
      donnees: {},
      creeLe: "2026-12-27T09:02:00Z",
    });
    file = enqueuer(file, {
      id: "k1",
      entite: "note",
      operation: "creer",
      donnees: {},
      creeLe: "2026-12-27T09:01:00Z",
    });
    expect(elementsAReenvoyer(file).map((e) => e.id)).toEqual(["k1", "k2"]);
  });
});
