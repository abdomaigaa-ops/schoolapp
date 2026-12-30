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
        donnees: { type: "CM", valeur: 10 },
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
      donnees: { type: "CM", valeur: 10 },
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
      donnees: { type: "CM", valeur: 1 },
    };
    const [a, b] = await Promise.all([recevoirEvenement(ev), recevoirEvenement(ev)]);
    const statuts = [a.statut, b.statut].sort();
    expect(statuts).toEqual(["applique", "doublon"]);
    const n = await db.syncEvenementEntrant.count({ where: { idCentral: "nconc" } });
    expect(n).toBe(1);
  });

  it("annule la réception entière après une erreur métier et permet le rejeu", async () => {
    const invalide = {
      idEvenement: "ev-atomic-retry",
      entite: "note",
      idCentral: "n-atomic-retry",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: {
        teacherId: "t",
        code: "UE",
        course: "C",
        group: "G",
        evaluation: "E",
        type: "CM",
        statut: "enregistre",
        notes: [
          { etudiantId: "e-atomic-retry", valeur: 10 },
          { etudiantId: "e-atomic-retry-2", valeur: "pas-une-note" },
        ],
      },
    };

    await expect(recevoirEvenement(invalide)).rejects.toThrow();
    expect(
      await db.syncEvenementEntrant.findUnique({
        where: { idEvenement: invalide.idEvenement },
      }),
    ).toBeNull();
    expect(
      await db.evaluationCentrale.findUnique({
        where: { id: invalide.idCentral },
      }),
    ).toBeNull();
    expect(
      await db.noteEvaluation.count({
        where: { evaluationId: invalide.idCentral },
      }),
    ).toBe(0);

    const rejoue = await recevoirEvenement({
      ...invalide,
      donnees: {
        ...invalide.donnees,
        notes: [
          { etudiantId: "e-atomic-retry", valeur: 10 },
          { etudiantId: "e-atomic-retry-2", valeur: 12 },
        ],
      },
    });
    expect(rejoue.statut).toBe("applique");
    expect(
      await db.noteEvaluation.findUnique({
        where: {
          evaluationId_etudiantId: {
            evaluationId: invalide.idCentral,
            etudiantId: "e-atomic-retry",
          },
        },
      }),
    ).toMatchObject({ valeur: 10 });
    expect(
      await db.noteEvaluation.findUnique({
        where: {
          evaluationId_etudiantId: {
            evaluationId: invalide.idCentral,
            etudiantId: "e-atomic-retry-2",
          },
        },
      }),
    ).toMatchObject({ valeur: 12 });

    await db.noteEvaluation.deleteMany({
      where: { evaluationId: invalide.idCentral },
    });
    await db.evaluationCentrale.delete({
      where: { id: invalide.idCentral },
    });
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
        donnees: {
          teacherId: "teacher-api",
          code: "UE-API",
          course: "Cours API",
          group: "G1",
          evaluation: "Devoir",
          type: "TD",
          statut: "enregistre",
          notes: [{ etudiantId: "student-api", valeur: 7 }],
        },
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

describe("4.x - données reçues mettent à jour les tables lues", () => {
  it("note reçue crée EvaluationCentrale et NoteEvaluation", async () => {
    const ev = {
      idEvenement: "ev-note-table",
      entite: "note",
      idCentral: "eval-table-1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: {
        teacherId: "ens-1",
        code: "UE1",
        course: "Cours",
        group: "G1",
        evaluation: "CC1",
        type: "CM",
        version: 2,
        session: "ordinaire",
        sequence: 1,
        etudiants: "[]",
        statut: "soumis",
        notes: [{ etudiantId: "etu-1", valeur: 12.5 }],
      },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const evalRow = await db.evaluationCentrale.findUnique({ where: { id: "eval-table-1" } });
    expect(evalRow?.statut).toBe("soumis");
    expect(evalRow?.type).toBe("CM");
    expect(evalRow?.version).toBe(2);
    expect(evalRow?.session).toBe("ordinaire");
    expect(evalRow?.sequence).toBe(1);
    const note = await db.noteEvaluation.findUnique({ where: { evaluationId_etudiantId: { evaluationId: "eval-table-1", etudiantId: "etu-1" } } });
    expect(note?.valeur).toBe(12.5);
    await db.noteEvaluation.deleteMany({ where: { evaluationId: "eval-table-1" } });
    await db.evaluationCentrale.delete({ where: { id: "eval-table-1" } });
  });

  it("note reçue avec liste d'étudiants centrale crée EvaluationEtudiant et statut central", async () => {
    const stu = await db.student.create({ data: { id: "stu-eval-liste", studentNumber: "SEVAL", firstName: "A", lastName: "B", email: "seval@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const ev = {
      idEvenement: "ev-note-liste",
      entite: "note",
      idCentral: "eval-liste-1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: {
        teacherId: "ens-1",
        code: "UE-L",
        course: "Cours L",
        group: "G1",
        evaluation: "Examen",
        type: "EXAMEN",
        targetType: "UE",
        targetId: "ue-liste-1",
        statut: "en_controle",
        etudiants: [{ idCentral: stu.id, matricule: stu.studentNumber, nom: "B", prenom: "A", groupe: "G1" }],
        notes: [{ etudiantId: stu.id, valeur: 14 }],
      },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const evalRow = await db.evaluationCentrale.findUnique({ where: { id: "eval-liste-1" } });
    expect(evalRow?.statutCentral).toBe("en_controle");
    expect(evalRow?.type).toBe("EXAMEN");
    expect(evalRow?.targetType).toBe("UE");
    expect(evalRow?.targetId).toBe("ue-liste-1");
    const inscrit = await db.evaluationEtudiant.findUnique({
      where: { evaluationId_studentId: { evaluationId: "eval-liste-1", studentId: stu.id } },
    });
    expect(inscrit).not.toBeNull();
    await db.evaluationEtudiant.deleteMany({ where: { evaluationId: "eval-liste-1" } });
    await db.noteEvaluation.deleteMany({ where: { evaluationId: "eval-liste-1" } });
    await db.evaluationCentrale.delete({ where: { id: "eval-liste-1" } });
    await db.student.delete({ where: { id: stu.id } });
  });

  it("appel reçu crée SessionAttendance", async () => {
    const course = await db.course.create({ data: { id: "c-appel", code: "CAPP", title: "C", teacher: "T", credits: 1, semester: "S1", year: "2026", description: "" } });
    const slot = await db.scheduleSlot.create({ data: { id: "slot-appel", courseId: course.id, day: 1, start: "08:00", end: "10:00", kind: "CM", room: "R", teacher: "T", group: "G", semester: "S1", year: "2026" } });
    const student = await db.student.create({ data: { id: "stu-appel", studentNumber: "SA1", firstName: "A", lastName: "B", email: "sa1@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const ev = {
      idEvenement: "ev-appel-table",
      entite: "appel",
      idCentral: "slot-appel",
      version: 1,
      date: "2026-12-01",
      operation: "mettre_a_jour" as const,
      donnees: { slotId: "slot-appel", teacherId: "ens-1", recordedAt: "2026-12-01T08:00:00Z", entries: [{ studentId: "stu-appel", status: "ABSENT" }] },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const att = await db.sessionAttendance.findUnique({ where: { slotId_studentId: { slotId: "slot-appel", studentId: "stu-appel" } } });
    expect(att?.status).toBe("ABSENT");
    await db.sessionAttendance.deleteMany({ where: { slotId: "slot-appel" } });
    await db.student.delete({ where: { id: "stu-appel" } });
    await db.scheduleSlot.delete({ where: { id: "slot-appel" } });
    await db.course.delete({ where: { id: "c-appel" } });
  });

  it("message reçu crée Message dans conversation existante", async () => {
    const teacher = await db.teacher.create({ data: { id: "t-msg", teacherNumber: "TM1", firstName: "A", lastName: "B", email: "tm1@test.com", passwordHash: "x" } });
    const conv = await db.conversation.create({ data: { id: "conv-msg", type: "administration", teacherId: teacher.id, lastMessageAt: new Date() } });
    const ev = {
      idEvenement: "ev-msg-table",
      entite: "message",
      idCentral: "msg-table-1",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { conversationId: "conv-msg", auteurRole: "enseignant", auteurId: "t-msg", texte: "bonjour", pieces: [], creeLe: "2026-12-01T09:00:00Z" },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const m = await db.message.findUnique({ where: { id: "msg-table-1" } });
    expect(m?.texte).toBe("bonjour");
    await db.message.deleteMany({ where: { conversationId: "conv-msg" } });
    await db.conversation.delete({ where: { id: "conv-msg" } });
    await db.teacher.delete({ where: { id: "t-msg" } });
  });

  it("signalement reçu crée ScheduleChangeRequest", async () => {
    const course = await db.course.create({ data: { id: "c-sig", code: "CSIG", title: "C", teacher: "T", credits: 1, semester: "S1", year: "2026", description: "" } });
    const slot = await db.scheduleSlot.create({ data: { id: "slot-sig", courseId: course.id, day: 1, start: "08:00", end: "10:00", kind: "CM", room: "R", teacher: "T", group: "G", semester: "S1", year: "2026" } });
    const teacher = await db.teacher.create({ data: { id: "t-sig", teacherNumber: "TS1", firstName: "A", lastName: "B", email: "ts1@test.com", passwordHash: "x" } });
    const ev = {
      idEvenement: "ev-sig-table",
      entite: "signalement",
      idCentral: "CHG-2026-ABC",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { reference: "CHG-2026-ABC", slotId: "slot-sig", teacherId: "t-sig", type: "SALLE", motif: "motif", status: "EN_ATTENTE", proposedRoom: "B2" },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const scr = await db.scheduleChangeRequest.findUnique({ where: { reference: "CHG-2026-ABC" } });
    expect(scr?.type).toBe("SALLE");
    await db.scheduleChangeRequest.deleteMany({ where: { reference: "CHG-2026-ABC" } });
    await db.scheduleSlot.delete({ where: { id: "slot-sig" } });
    await db.course.delete({ where: { id: "c-sig" } });
    await db.teacher.delete({ where: { id: "t-sig" } });
  });

  it("envoi non confirmé représenté une seule fois", async () => {
    await enqueuerSortant({ cle: "k-uniq", entite: "note", operation: "creer", donnees: { valeur: 1 }, creeLe: "2026-12-27T09:00:00Z" });
    await enqueuerSortant({ cle: "k-uniq", entite: "note", operation: "creer", donnees: { valeur: 2 }, creeLe: "2026-12-27T09:00:00Z" });
    const n = await db.syncFileSortante.count({ where: { cle: "k-uniq" } });
    expect(n).toBe(1);
    const row = await db.syncFileSortante.findUnique({ where: { cle: "k-uniq" } });
    expect(row?.statut).not.toBe("acquitte");
  });
});

describe("sortant - API centrale", () => {
  it("GET avec clé invalide : 401", async () => {
    const { GET } = await import("@/app/api/v1/central/sortant/route");
    const req = new Request("http://localhost/api/v1/central/sortant", { headers: { authorization: "Bearer mauvaise" } });
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("GET puis accusé de réception retire de la liste", async () => {
    await enqueuerSortant({ cle: "s-api", entite: "note", operation: "creer", donnees: { valeur: 1 }, creeLe: "2026-12-27T09:00:00Z" });
    const { GET, POST } = await import("@/app/api/v1/central/sortant/route");
    const get1 = await GET(new Request("http://localhost/api/v1/central/sortant", { headers: { authorization: `Bearer ${CLE}` } }));
    const j1 = await get1.json();
    expect(j1.elements.some((e: any) => e.cle === "s-api")).toBe(true);
    const post = await POST(new Request("http://localhost/api/v1/central/sortant", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${CLE}` },
      body: JSON.stringify({ cle: "s-api", acquitter: true }),
    }));
    expect(post.status).toBe(200);
    const get2 = await GET(new Request("http://localhost/api/v1/central/sortant", { headers: { authorization: `Bearer ${CLE}` } }));
    const j2 = await get2.json();
    expect(j2.elements.some((e: any) => e.cle === "s-api")).toBe(false);
  });
});

describe("central-source - données mises à jour", () => {
  it("configuration reçue met à jour ConfigurationEtablissement", async () => {
    const ev = {
      idEvenement: "ev-cfg",
      entite: "configuration",
      idCentral: "cfg-1",
      version: 1,
      date: "2026-12-01",
      operation: "mettre_a_jour" as const,
      donnees: { id: "cfg-test", document: { marque: "X" } },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const row = await db.configurationEtablissement.findUnique({ where: { id: "cfg-test" } });
    expect((row?.document as any)?.marque).toBe("X");
    await db.configurationEtablissement.delete({ where: { id: "cfg-test" } });
  });

  it("étudiant reçu met à jour Student", async () => {
    const ev = {
      idEvenement: "ev-stu",
      entite: "etudiant",
      idCentral: "stu-sync",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { studentNumber: "SYNC1", firstName: "A", lastName: "B", email: "sync1@test.com", program: "P", level: "L1", group: "G", startYear: "2026" },
    };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const row = await db.student.findUnique({ where: { id: "stu-sync" } });
    expect(row?.firstName).toBe("A");
    await db.student.delete({ where: { id: "stu-sync" } });
  });
});

describe("central-source - toutes données", () => {
  it("inscription en attente puis rejeu après arrivée de l'étudiant", async () => {
    const insc = {
      idEvenement: "ev-insc",
      entite: "inscription",
      idCentral: "stu-insc",
      version: 1,
      date: "2026-12-01",
      operation: "mettre_a_jour" as const,
      donnees: { enrollmentStatus: "INSCRIT", group: "G2" },
    };
    const r1 = await recevoirEvenement(insc);
    expect(r1.statut).toBe("en_attente");
    const stu = {
      idEvenement: "ev-stu-insc",
      entite: "etudiant",
      idCentral: "stu-insc",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { studentNumber: "INS1", firstName: "A", lastName: "B", email: "ins1@test.com", program: "P", level: "L1", group: "G1", startYear: "2026", enrollmentStatus: "INSCRIT" },
    };
    const r2 = await recevoirEvenement(stu);
    expect(r2.statut).not.toBe("en_attente");
    const row = await db.student.findUnique({ where: { id: "stu-insc" } });
    expect(row?.group).toBe("G2");
    await db.student.delete({ where: { id: "stu-insc" } });
  });

  it("cours reçu crée Course", async () => {
    const ev = { idEvenement: "ev-cours", entite: "cours", idCentral: "c-sync", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "CSYNC", title: "Cours sync", teacher: "T", credits: 3, semester: "S1", year: "2026", description: "d" } };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const row = await db.course.findUnique({ where: { id: "c-sync" } });
    expect(row?.code).toBe("CSYNC");
    await db.course.delete({ where: { id: "c-sync" } });
  });

  it("absence reçue crée Absence", async () => {
    const student = await db.student.create({ data: { id: "stu-abs", studentNumber: "SABS", firstName: "A", lastName: "B", email: "sabs@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const ev = { idEvenement: "ev-abs", entite: "absence", idCentral: "abs-1", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-abs", date: "2026-12-01", start: "08:00", end: "10:00", kind: "CM", justified: false } };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const n = await db.absence.count({ where: { studentId: "stu-abs" } });
    expect(n).toBe(1);
    await db.absence.deleteMany({ where: { studentId: "stu-abs" } });
    await db.student.delete({ where: { id: "stu-abs" } });
  });

  it("annonce reçue crée Announcement", async () => {
    const ev = { idEvenement: "ev-ann", entite: "annonce", idCentral: "ann-sync", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { title: "Titre", body: "Corps", category: "INFORMATION", audience: "STUDENT" } };
    const r = await recevoirEvenement(ev);
    expect(r.statut).toBe("applique");
    const row = await db.announcement.findUnique({ where: { id: "ann-sync" } });
    expect(row?.title).toBe("Titre");
    await db.announcement.delete({ where: { id: "ann-sync" } });
  });

  it("convocation et sanction reçues", async () => {
    const student = await db.student.create({ data: { id: "stu-cs", studentNumber: "SCS", firstName: "A", lastName: "B", email: "scs@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const c = { idEvenement: "ev-conv", entite: "convocation", idCentral: "conv-sync", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-cs", location: "Salle A", status: "Programmée" } };
    const s = { idEvenement: "ev-san", entite: "sanction", idCentral: "san-sync", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-cs", motif: "m", decision: "d", status: "Active" } };
    expect((await recevoirEvenement(c)).statut).toBe("applique");
    expect((await recevoirEvenement(s)).statut).toBe("applique");
    await db.convocation.deleteMany({ where: { studentId: "stu-cs" } });
    await db.sanction.deleteMany({ where: { studentId: "stu-cs" } });
    await db.student.delete({ where: { id: "stu-cs" } });
  });

  it("conflit : note reçue avec même version mais données différentes", async () => {
    await recevoirEvenement({ idEvenement: "ev-n1", entite: "note", idCentral: "n-conf", version: 1, date: "2026-12-01", operation: "mettre_a_jour", donnees: { teacherId: "t", code: "UE", course: "C", group: "G", evaluation: "E", type: "CM", statut: "enregistre", notes: [{ etudiantId: "e1", valeur: 10 }] } });
    const r = await recevoirEvenement({ idEvenement: "ev-n2", entite: "note", idCentral: "n-conf", version: 1, date: "2026-12-02", operation: "mettre_a_jour", donnees: { teacherId: "t", code: "UE", course: "C", group: "G", evaluation: "E", type: "CM", statut: "soumis", notes: [{ etudiantId: "e1", valeur: 12 }] } });
    expect(r.statut).toBe("conflit");
    const note = await db.noteEvaluation.findUnique({
      where: { evaluationId_etudiantId: { evaluationId: "n-conf", etudiantId: "e1" } },
    });
    expect(note?.valeur).toBe(10);
    const conflit = await db.syncEvenementEntrant.findUnique({ where: { idEvenement: "ev-n2" } });
    expect(conflit?.statut).toBe("conflit");
    await db.noteEvaluation.deleteMany({ where: { evaluationId: "n-conf" } });
    await db.evaluationCentrale.deleteMany({ where: { id: "n-conf" } });
  });
});

describe("central-source - complet (modification, annulation, doublon, desordre)", () => {
  it("inscription : modification, annulation, doublon, desordre", async () => {
    const stu = { idEvenement: "ev-stu-i", entite: "etudiant", idCentral: "stu-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentNumber: "SI", firstName: "A", lastName: "B", email: "si@test.com", program: "P", level: "L1", group: "G1", startYear: "2026", enrollmentStatus: "INSCRIT" } };
    await recevoirEvenement(stu);
    const v1 = { idEvenement: "ev-insc-m1", entite: "inscription", idCentral: "stu-i", version: 1, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { enrollmentStatus: "INSCRIT", group: "G2" } };
    const r1 = await recevoirEvenement(v1);
    expect(r1.statut).toBe("applique");
    let row = await db.student.findUnique({ where: { id: "stu-i" } });
    expect(row?.group).toBe("G2");
    const v2 = { idEvenement: "ev-insc-m2", entite: "inscription", idCentral: "stu-i", version: 2, date: "2026-12-03", operation: "mettre_a_jour" as const, donnees: { enrollmentStatus: "INSCRIT", group: "G3" } };
    await recevoirEvenement(v2);
    row = await db.student.findUnique({ where: { id: "stu-i" } });
    expect(row?.group).toBe("G3");
    const ann = { idEvenement: "ev-insc-a", entite: "inscription", idCentral: "stu-i", version: 3, date: "2026-12-04", operation: "annuler" as const, donnees: { enrollmentStatus: "ANNULE" }, annule: true };
    const ra = await recevoirEvenement(ann);
    expect(ra.statut).toBe("annulation");
    row = await db.student.findUnique({ where: { id: "stu-i" } });
    expect(row?.enrollmentStatus).toBe("ANNULE");
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-insc-old" });
    expect(old.statut).toBe("obsolete");
    await db.student.delete({ where: { id: "stu-i" } });
  });

  it("cours : modification, annulation, doublon, desordre", async () => {
    const v1 = { idEvenement: "ev-crs-1", entite: "cours", idCentral: "c-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "CI", title: "C1", teacher: "T", credits: 3, semester: "S1", year: "2026", description: "d" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-crs-2", entite: "cours", idCentral: "c-i", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { code: "CI", title: "C2", teacher: "T", credits: 3, semester: "S1", year: "2026", description: "d" } };
    await recevoirEvenement(v2);
    let row = await db.course.findUnique({ where: { id: "c-i" } });
    expect(row?.title).toBe("C2");
    const ann = { idEvenement: "ev-crs-a", entite: "cours", idCentral: "c-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.course.findUnique({ where: { id: "c-i" } });
    expect(row?.annule).toBe(true);
    expect(row?.annuleLe).not.toBeNull();
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-crs-old" });
    expect(old.statut).toBe("obsolete");
    await db.course.delete({ where: { id: "c-i" } });
  });

  it("absence : modification, annulation, doublon, desordre", async () => {
    const student = await db.student.create({ data: { id: "stu-ab2", studentNumber: "SAB2", firstName: "A", lastName: "B", email: "sab2@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const v1 = { idEvenement: "ev-abs2-1", entite: "absence", idCentral: "abs-2", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-ab2", date: "2026-12-01", start: "08:00", end: "10:00", kind: "CM", justified: false } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-abs2-2", entite: "absence", idCentral: "abs-2", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { studentId: "stu-ab2", date: "2026-12-01", start: "08:00", end: "10:00", kind: "CM", justified: true } };
    await recevoirEvenement(v2);
    let n = await db.absence.count({ where: { studentId: "stu-ab2", justified: true } });
    expect(n).toBe(1);
    const ann = { idEvenement: "ev-abs2-a", entite: "absence", idCentral: "abs-2", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: { studentId: "stu-ab2", date: "2026-12-01", start: "08:00", end: "10:00" }, annule: true };
    await recevoirEvenement(ann);
    const restante = await db.absence.findFirst({ where: { studentId: "stu-ab2" } });
    expect(restante?.annule).toBe(true);
    n = await db.absence.count({ where: { studentId: "stu-ab2", annule: false } });
    expect(n).toBe(0);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    await db.absence.deleteMany({ where: { studentId: "stu-ab2" } });
    await db.student.delete({ where: { id: "stu-ab2" } });
  });

  it("annonce : modification, annulation, doublon, desordre", async () => {
    const v1 = { idEvenement: "ev-ann2-1", entite: "annonce", idCentral: "ann-2", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { title: "T1", body: "B", category: "INFORMATION", audience: "STUDENT" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-ann2-2", entite: "annonce", idCentral: "ann-2", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { title: "T2", body: "B", category: "INFORMATION", audience: "STUDENT" } };
    await recevoirEvenement(v2);
    let row = await db.announcement.findUnique({ where: { id: "ann-2" } });
    expect(row?.title).toBe("T2");
    const ann = { idEvenement: "ev-ann2-a", entite: "annonce", idCentral: "ann-2", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.announcement.findUnique({ where: { id: "ann-2" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    await db.announcement.deleteMany({ where: { id: "ann-2" } });
  });
});

describe("central-source - réactivation après annulation", () => {
  it("absence, annonce et résultat annulés puis renvoyés actifs réapparaissent", async () => {
    const student = await db.student.create({ data: { id: "stu-react", studentNumber: "SREACT", firstName: "A", lastName: "B", email: "sreact@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const course = await db.course.create({ data: { id: "c-react", code: "CREACT", title: "C", teacher: "T", credits: 1, semester: "S1", year: "2026", description: "" } });

    const abs1 = { idEvenement: "ev-react-abs-1", entite: "absence", idCentral: "abs-react", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-react", date: "2026-12-01", start: "08:00", end: "10:00", kind: "CM", justified: false } };
    await recevoirEvenement(abs1);
    await recevoirEvenement({ ...abs1, idEvenement: "ev-react-abs-2", version: 2, operation: "annuler", annule: true });
    expect(await db.absence.count({ where: { studentId: "stu-react", annule: false } })).toBe(0);
    await recevoirEvenement({ ...abs1, idEvenement: "ev-react-abs-3", version: 3, operation: "mettre_a_jour" });
    expect(await db.absence.count({ where: { studentId: "stu-react", annule: false } })).toBe(1);

    const ann1 = { idEvenement: "ev-react-ann-1", entite: "annonce", idCentral: "ann-react", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { title: "T", body: "B", category: "INFORMATION", audience: "STUDENT" } };
    await recevoirEvenement(ann1);
    await recevoirEvenement({ ...ann1, idEvenement: "ev-react-ann-2", version: 2, operation: "annuler", annule: true });
    expect((await db.announcement.findUnique({ where: { id: "ann-react" } }))?.annule).toBe(true);
    await recevoirEvenement({ ...ann1, idEvenement: "ev-react-ann-3", version: 3, operation: "mettre_a_jour" });
    expect((await db.announcement.findUnique({ where: { id: "ann-react" } }))?.annule).toBe(false);

    const res1 = { idEvenement: "ev-react-res-1", entite: "resultat", idCentral: "g-react", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-react", courseId: "c-react", year: "2026", semester: "S1", value: 10, coefficient: 1, credits: 1 } };
    await recevoirEvenement(res1);
    await recevoirEvenement({ ...res1, idEvenement: "ev-react-res-2", version: 2, operation: "annuler", annule: true });
    expect((await db.grade.findFirst({ where: { studentId: "stu-react" } }))?.annule).toBe(true);
    await recevoirEvenement({ ...res1, idEvenement: "ev-react-res-3", version: 3, operation: "mettre_a_jour" });
    const grade = await db.grade.findFirst({ where: { studentId: "stu-react" } });
    expect(grade?.annule).toBe(false);
    expect(grade?.value).toBe(10);

    await db.absence.deleteMany({ where: { studentId: "stu-react" } });
    await db.announcement.deleteMany({ where: { id: "ann-react" } });
    await db.grade.deleteMany({ where: { studentId: "stu-react" } });
    await db.course.delete({ where: { id: "c-react" } });
    await db.student.delete({ where: { id: "stu-react" } });
  });
});

describe("central-source - resultats, emploi, affectations, convocations, sanctions", () => {
  it("grille : identifiant central, jours, creneaux et pauses structurés", async () => {
    const idCentral = "grille-sync-test";
    await db.horaireGrille.deleteMany({ where: { idCentral } });
    const res = await recevoirEvenement({
      idEvenement: "ev-grille-1",
      entite: "grille",
      idCentral,
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: {
        version: "2026-12-01",
        fuseau: "Africa/Niamey",
        jours: [1, 2],
        creneaux: [{ idCentral: "cr1", libelle: "Créneau 1", debut: "08:00", fin: "10:00", ordre: 1 }],
        pauses: [{ idCentral: "pa1", libelle: "Pause", debut: "10:00", fin: "10:30", ordre: 2 }],
        valideDu: "2026-09-28",
        valideAu: "2027-02-06",
      },
    });
    expect(res.statut).toBe("applique");
    const row = await db.horaireGrille.findUnique({ where: { idCentral } });
    expect(row?.fuseau).toBe("Africa/Niamey");
    expect(JSON.parse(row?.jours ?? "[]")).toEqual([1, 2]);
    expect(JSON.parse(row?.creneaux ?? "[]")[0]).toMatchObject({ idCentral: "cr1", debut: "08:00", fin: "10:00" });
    expect(JSON.parse(row?.pauses ?? "[]")[0]).toMatchObject({ idCentral: "pa1", debut: "10:00", fin: "10:30" });
    expect(JSON.parse(row?.elements ?? "[]").map((e: { id: string }) => e.id)).toEqual(["cr1", "pa1"]);
    await db.horaireGrille.deleteMany({ where: { idCentral } });
    await db.syncEvenementEntrant.deleteMany({ where: { idCentral } });
  });

  it("inscriptionAnnuelle porte les champs academiques et une identite seule ne les efface pas", async () => {
    const studentId = "stu-ia";
    const formId = "form-ia";
    const verId = "ver-ia";
    const anneeId = "annee-ia";
    const nivId = "niv-ia";
    const grpId = "grp-ia";
    await db.formation.create({ data: { idCentral: formId, code: "FIA", libelle: "Formation IA" } });
    await db.versionProgramme.create({ data: { idCentral: verId, formationId: formId, code: "V1", libelle: "Version 1" } });
    await db.anneeScolaire.create({ data: { idCentral: anneeId, code: "2026/2027" } });
    await db.niveau.create({ data: { idCentral: nivId, formationId: formId, versionProgrammeId: verId, code: "L1", libelle: "Licence 1" } });
    await db.groupe.create({ data: { idCentral: grpId, niveauId: nivId, versionProgrammeId: verId, anneeId, code: "TD1", libelle: "TD 1", type: "TD" } });
    await db.student.create({ data: { id: studentId, studentNumber: "SIA", firstName: "A", lastName: "B", email: "sia@test.com", passwordHash: "x", program: "", level: "", group: "", enrollmentStatus: "INSCRIT", startYear: "" } });
    const insc = await recevoirEvenement({
      idEvenement: "ev-ia-1",
      entite: "inscriptionAnnuelle",
      idCentral: "insc-ia-1",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: { studentId, formationId: formId, niveauId: nivId, anneeId, groupeTdId: grpId, statut: "Active", dateDebut: "2026-10-01" },
    });
    expect(insc.statut).toBe("applique");
    const row = await db.inscriptionAnnuelle.findUnique({ where: { idCentral: "insc-ia-1" } });
    expect(row).toMatchObject({ studentId, formationId: formId, niveauId: nivId, anneeId, groupeTdId: grpId, statut: "Active" });
    let student = await db.student.findUnique({ where: { id: studentId } });
    expect(student).toMatchObject({ program: "Formation IA", level: "Licence 1", group: "TD1", startYear: "2026/2027", enrollmentStatus: "INSCRIT" });
    const identite = await recevoirEvenement({
      idEvenement: "ev-ia-2",
      entite: "etudiant",
      idCentral: studentId,
      version: 1,
      date: "2026-12-02",
      operation: "mettre_a_jour",
      donnees: { studentNumber: "SIA", firstName: "Amina", lastName: "B", email: "sia@test.com" },
    });
    expect(identite.statut).toBe("applique");
    student = await db.student.findUnique({ where: { id: studentId } });
    expect(student).toMatchObject({ firstName: "Amina", program: "Formation IA", level: "Licence 1" });
    await db.syncEvenementEntrant.deleteMany({ where: { idCentral: { in: ["insc-ia-1", studentId] } } });
    await db.inscriptionAnnuelle.deleteMany({ where: { idCentral: "insc-ia-1" } });
    await db.student.delete({ where: { id: studentId } });
    await db.groupe.delete({ where: { idCentral: grpId } });
    await db.niveau.delete({ where: { idCentral: nivId } });
    await db.versionProgramme.delete({ where: { idCentral: verId } });
    await db.anneeScolaire.delete({ where: { idCentral: anneeId } });
    await db.formation.delete({ where: { idCentral: formId } });
  });

  it("resultat : modification, annulation, doublon, desordre", async () => {
    const student = await db.student.create({ data: { id: "stu-res", studentNumber: "SRES", firstName: "A", lastName: "B", email: "sres@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const course = await db.course.create({ data: { id: "c-res", code: "CRES", title: "C", teacher: "T", credits: 1, semester: "S1", year: "2026", description: "" } });
    const v1 = { idEvenement: "ev-res-1", entite: "resultat", idCentral: "g-res", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-res", courseId: "c-res", year: "2026", semester: "S1", value: 10, coefficient: 1, credits: 1, targetType: "ecue", targetId: "ecue-res" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-res-2", entite: "resultat", idCentral: "g-res", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { studentId: "stu-res", courseId: "c-res", year: "2026", semester: "S1", value: 14, coefficient: 1, credits: 1 } };
    await recevoirEvenement(v2);
    let grade = await db.grade.findFirst({ where: { studentId: "stu-res", courseId: "c-res" } });
    expect(grade?.value).toBe(14);
    expect(grade?.targetType).toBe("ECUE");
    expect(grade?.targetId).toBe("ecue-res");
    const ann = { idEvenement: "ev-res-a", entite: "resultat", idCentral: "g-res", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: { studentId: "stu-res", courseId: "c-res", year: "2026", semester: "S1" }, annule: true };
    await recevoirEvenement(ann);
    grade = await db.grade.findFirst({ where: { studentId: "stu-res", courseId: "c-res" } });
    expect(grade?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-res-old" });
    expect(old.statut).toBe("obsolete");
    await db.grade.deleteMany({ where: { studentId: "stu-res" } });
    await db.course.delete({ where: { id: "c-res" } });
    await db.student.delete({ where: { id: "stu-res" } });
  });

  it("emploi du temps : modification, annulation, doublon, desordre", async () => {
    const course = await db.course.create({ data: { id: "c-edt", code: "CEDT", title: "C", teacher: "T", credits: 1, semester: "S1", year: "2026", description: "" } });
    const v1 = { idEvenement: "ev-edt-1", entite: "emploiDuTemps", idCentral: "slot-edt", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { courseId: "c-edt", week: 12, day: 1, start: "08:00", end: "10:00", kind: "CM", room: "R1", teacher: "T", group: "G", semester: "S1", year: "2026" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-edt-2", entite: "emploiDuTemps", idCentral: "slot-edt", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { courseId: "c-edt", week: 12, day: 1, start: "08:00", end: "10:00", kind: "CM", room: "R2", teacher: "T", group: "G", semester: "S1", year: "2026" } };
    await recevoirEvenement(v2);
    let slot = await db.scheduleSlot.findUnique({ where: { id: "slot-edt" } });
    expect(slot?.room).toBe("R2");
    const ann = { idEvenement: "ev-edt-a", entite: "emploiDuTemps", idCentral: "slot-edt", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: { courseId: "c-edt" }, annule: true };
    await recevoirEvenement(ann);
    slot = await db.scheduleSlot.findUnique({ where: { id: "slot-edt" } });
    expect(slot?.cancelled).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-edt-old" });
    expect(old.statut).toBe("obsolete");
    await db.scheduleSlot.delete({ where: { id: "slot-edt" } });
    await db.course.delete({ where: { id: "c-edt" } });
  });

  it("affectation : modification, annulation, doublon, desordre", async () => {
    const teacher = await db.teacher.create({ data: { id: "t-aff", teacherNumber: "TAFF", firstName: "A", lastName: "B", email: "taff@test.com", passwordHash: "x" } });
    const course = await db.course.create({ data: { id: "c-aff", code: "CAFF", title: "C", teacher: "T", credits: 1, semester: "S1", year: "2026", description: "" } });
    const v1 = { idEvenement: "ev-aff-1", entite: "affectation", idCentral: "aff-1", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { teacherId: "t-aff", courseId: "c-aff", groupCode: "G", modality: "CM", academicYear: "2026", semester: "S1", status: "ACTIVE", responsibility: "RESPONSABLE" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-aff-2", entite: "affectation", idCentral: "aff-1", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { teacherId: "t-aff", courseId: "c-aff", groupCode: "G", modality: "CM", academicYear: "2026", semester: "S1", status: "SUSPENDUE", responsibility: "RESPONSABLE" } };
    await recevoirEvenement(v2);
    let row = await db.teachingAssignment.findFirst({ where: { teacherId: "t-aff", courseId: "c-aff" } });
    expect(row?.status).toBe("SUSPENDUE");
    const ann = { idEvenement: "ev-aff-a", entite: "affectation", idCentral: "aff-1", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: { teacherId: "t-aff", courseId: "c-aff", groupCode: "G", modality: "CM", academicYear: "2026", semester: "S1" }, annule: true };
    await recevoirEvenement(ann);
    row = await db.teachingAssignment.findFirst({ where: { teacherId: "t-aff", courseId: "c-aff" } });
    expect(row?.status).toBe("REVOQUEE");
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-aff-old" });
    expect(old.statut).toBe("obsolete");
    await db.teachingAssignment.deleteMany({ where: { teacherId: "t-aff" } });
    await db.course.delete({ where: { id: "c-aff" } });
    await db.teacher.delete({ where: { id: "t-aff" } });
  });

  it("convocation : modification, annulation, doublon, desordre", async () => {
    const student = await db.student.create({ data: { id: "stu-conv2", studentNumber: "SCV2", firstName: "A", lastName: "B", email: "scv2@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const v1 = { idEvenement: "ev-conv2-1", entite: "convocation", idCentral: "conv-2", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-conv2", reference: "conv-2", location: "Salle A", status: "Programmée" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-conv2-2", entite: "convocation", idCentral: "conv-2", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { studentId: "stu-conv2", reference: "conv-2", location: "Salle B", status: "Programmée" } };
    await recevoirEvenement(v2);
    let row = await db.convocation.findFirst({ where: { reference: "conv-2" } });
    expect(row?.location).toBe("Salle B");
    const ann = { idEvenement: "ev-conv2-a", entite: "convocation", idCentral: "conv-2", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: { studentId: "stu-conv2", reference: "conv-2" }, annule: true };
    await recevoirEvenement(ann);
    row = await db.convocation.findFirst({ where: { reference: "conv-2" } });
    expect(row?.status).toBe("Annulée");
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-conv2-old" });
    expect(old.statut).toBe("obsolete");
    await db.convocation.deleteMany({ where: { studentId: "stu-conv2" } });
    await db.student.delete({ where: { id: "stu-conv2" } });
  });

  it("sanction : modification, annulation, doublon, desordre", async () => {
    const student = await db.student.create({ data: { id: "stu-san2", studentNumber: "SSN2", firstName: "A", lastName: "B", email: "ssn2@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" } });
    const v1 = { idEvenement: "ev-san2-1", entite: "sanction", idCentral: "san-2", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: "stu-san2", reference: "san-2", motif: "m1", decision: "d1", status: "Active" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-san2-2", entite: "sanction", idCentral: "san-2", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { studentId: "stu-san2", reference: "san-2", motif: "m2", decision: "d1", status: "Active" } };
    await recevoirEvenement(v2);
    let row = await db.sanction.findFirst({ where: { reference: "san-2" } });
    expect(row?.motif).toBe("m2");
    const ann = { idEvenement: "ev-san2-a", entite: "sanction", idCentral: "san-2", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: { studentId: "stu-san2", reference: "san-2" }, annule: true };
    await recevoirEvenement(ann);
    row = await db.sanction.findFirst({ where: { reference: "san-2" } });
    expect(row?.status).toBe("Annulée");
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-san2-old" });
    expect(old.statut).toBe("obsolete");
    await db.sanction.deleteMany({ where: { studentId: "stu-san2" } });
    await db.student.delete({ where: { id: "stu-san2" } });
  });
});

describe("central-source - referentiel pedagogique", () => {
  it("formation : creation, modification, annulation, doublon, desordre", async () => {
    const v1 = { idEvenement: "ev-form-1", entite: "formation", idCentral: "f-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "F1", libelle: "Formation 1" } };
    await recevoirEvenement(v1);
    const v2 = { idEvenement: "ev-form-2", entite: "formation", idCentral: "f-i", version: 2, date: "2026-12-02", operation: "mettre_a_jour" as const, donnees: { code: "F1", libelle: "Formation 2" } };
    await recevoirEvenement(v2);
    let row = await db.formation.findUnique({ where: { idCentral: "f-i" } });
    expect(row?.libelle).toBe("Formation 2");
    const ann = { idEvenement: "ev-form-a", entite: "formation", idCentral: "f-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.formation.findUnique({ where: { idCentral: "f-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...v1, idEvenement: "ev-form-old" });
    expect(old.statut).toBe("obsolete");
    await db.formation.delete({ where: { idCentral: "f-i" } });
  });
});

describe("central-source - versionProgramme", () => {
  it("versionProgramme : dep manquante puis rejouee, modification, annulation, doublon, desordre", async () => {
    // manquante d'abord
    const vp1 = { idEvenement: "ev-vp-1", entite: "versionProgramme", idCentral: "vp-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { formationId: "f-i", code: "VP1", libelle: "VP 1" } };
    const r1 = await recevoirEvenement(vp1);
    expect(r1.statut).toBe("en_attente");
    // creer formation puis rejouer
    await recevoirEvenement({ idEvenement: "ev-f-1", entite: "formation", idCentral: "f-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "F1", libelle: "Formation 1" } });
    let row = await db.versionProgramme.findUnique({ where: { idCentral: "vp-i" } });
    expect(row).not.toBeNull();
    expect(row?.formationId).toBe("f-i");
    const v2 = { ...vp1, idEvenement: "ev-vp-2", version: 2, operation: "mettre_a_jour" as const, donnees: { formationId: "f-i", code: "VP1", libelle: "VP 2" } };
    await recevoirEvenement(v2);
    row = await db.versionProgramme.findUnique({ where: { idCentral: "vp-i" } });
    expect(row?.libelle).toBe("VP 2");
    const ann = { idEvenement: "ev-vp-a", entite: "versionProgramme", idCentral: "vp-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.versionProgramme.findUnique({ where: { idCentral: "vp-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...vp1, idEvenement: "ev-vp-old" });
    expect(old.statut).toBe("obsolete");
    await db.versionProgramme.delete({ where: { idCentral: "vp-i" } });
    await db.formation.delete({ where: { idCentral: "f-i" } });
  });
});

describe("central-source - versionProgrammeAnnee", () => {
  it("versionProgrammeAnnee : dep manquante puis rejouee, doublon naturel, modification, annulation, desordre", async () => {
    const vpId = "vp-vpa";
    const anneeId = "annee-vpa";
    const vpa1 = { idEvenement: "ev-vpa-1", entite: "versionProgrammeAnnee", idCentral: "vpa-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { versionProgrammeId: vpId, anneeId } };
    const r1 = await recevoirEvenement(vpa1);
    expect(r1.statut).toBe("en_attente");
    await recevoirEvenement({ idEvenement: "ev-f-vpa", entite: "formation", idCentral: "f-vpa", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "FVPA", libelle: "F VPA" } });
    await recevoirEvenement({ idEvenement: "ev-vp-vpa", entite: "versionProgramme", idCentral: vpId, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { formationId: "f-vpa", code: "VPVPA", libelle: "VP VPA" } });
    await db.anneeScolaire.create({ data: { idCentral: anneeId, code: "2026/2027" } });
    // replay via a new event
    await recevoirEvenement({ idEvenement: "ev-trigger-vpa", entite: "formation", idCentral: "f-trigger", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FT", libelle: "FT" } });
    let row = await db.versionProgrammeAnnee.findUnique({ where: { idCentral: "vpa-i" } });
    expect(row).not.toBeNull();
    expect(row?.versionId).toBe(vpId);
    const v2 = { ...vpa1, idEvenement: "ev-vpa-2", version: 2, operation: "mettre_a_jour" as const, donnees: { versionProgrammeId: vpId, anneeId, statut: "ACTIF" } };
    await recevoirEvenement(v2);
    row = await db.versionProgrammeAnnee.findUnique({ where: { idCentral: "vpa-i" } });
    expect(row?.statut).toBe("ACTIF");
    // doublon naturel
    const dupNat = await recevoirEvenement({ idEvenement: "ev-vpa-dup", entite: "versionProgrammeAnnee", idCentral: "vpa-dup", version: 1, date: "2026-12-03", operation: "creer" as const, donnees: { versionProgrammeId: vpId, anneeId } });
    expect(dupNat.statut).toBe("conflit");
    const ann = { idEvenement: "ev-vpa-a", entite: "versionProgrammeAnnee", idCentral: "vpa-i", version: 3, date: "2026-12-04", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.versionProgrammeAnnee.findUnique({ where: { idCentral: "vpa-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...vpa1, idEvenement: "ev-vpa-old" });
    expect(old.statut).toBe("obsolete");
    await db.versionProgrammeAnnee.deleteMany({ where: { idCentral: { in: ["vpa-i", "vpa-dup"] } } });
    await db.anneeScolaire.delete({ where: { idCentral: anneeId } });
    await db.versionProgramme.delete({ where: { idCentral: vpId } });
    await db.formation.deleteMany({ where: { idCentral: { in: ["f-vpa", "f-trigger"] } } });
  });
});

describe("central-source - niveau", () => {
  it("niveau : dep manquante puis rejouee, modification, annulation, doublon, desordre", async () => {
    const formId = "f-niv";
    const vpId = "vp-niv";
    const niv = { idEvenement: "ev-niv-1", entite: "niveau", idCentral: "niv-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { formationId: formId, versionProgrammeId: vpId, code: "L1", libelle: "Licence 1" } };
    const r1 = await recevoirEvenement(niv);
    expect(r1.statut).toBe("en_attente");
    await recevoirEvenement({ idEvenement: "ev-f-niv", entite: "formation", idCentral: formId, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "FN", libelle: "FN" } });
    await recevoirEvenement({ idEvenement: "ev-vp-niv", entite: "versionProgramme", idCentral: vpId, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { formationId: formId, code: "VPN", libelle: "VPN" } });
    const replayTrigger = await recevoirEvenement({ idEvenement: "ev-trig-niv", entite: "formation", idCentral: "f-trig-niv", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FTN", libelle: "FTN" } });
    let row = await db.niveau.findUnique({ where: { idCentral: "niv-i" } });
    expect(row).not.toBeNull();
    expect(row?.code).toBe("L1");
    const v2 = { ...niv, idEvenement: "ev-niv-2", version: 2, operation: "mettre_a_jour" as const, donnees: { formationId: formId, versionProgrammeId: vpId, code: "L1", libelle: "Licence 1 bis" } };
    await recevoirEvenement(v2);
    row = await db.niveau.findUnique({ where: { idCentral: "niv-i" } });
    expect(row?.libelle).toBe("Licence 1 bis");
    const ann = { idEvenement: "ev-niv-a", entite: "niveau", idCentral: "niv-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.niveau.findUnique({ where: { idCentral: "niv-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...niv, idEvenement: "ev-niv-old" });
    expect(old.statut).toBe("obsolete");
    await db.niveau.delete({ where: { idCentral: "niv-i" } });
    await db.versionProgramme.delete({ where: { idCentral: vpId } });
    await db.formation.deleteMany({ where: { idCentral: { in: [formId, "f-trig-niv"] } } });
  });
});

describe("central-source - niveauSemestre", () => {
  it("niveauSemestre : dep manquante puis rejouee, doublon naturel, modification, annulation, desordre", async () => {
    const nivId = "niv-ns";
    const semId = "sem-ns";
    const ns = { idEvenement: "ev-ns-1", entite: "niveauSemestre", idCentral: "ns-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { niveauId: nivId, semestreId: semId } };
    const r1 = await recevoirEvenement(ns);
    expect(r1.statut).toBe("en_attente");
    await db.formation.create({ data: { idCentral: "f-ns", code: "FNS", libelle: "FNS" } });
    await db.versionProgramme.create({ data: { idCentral: "vp-ns", formationId: "f-ns", code: "VPN", libelle: "VPN" } });
    await db.niveau.create({ data: { idCentral: nivId, formationId: "f-ns", versionProgrammeId: "vp-ns", code: "L1", libelle: "L1" } });
    await db.anneeScolaire.create({ data: { idCentral: "a-ns", code: "2026/2027" } });
    await db.semestre.create({ data: { idCentral: semId, anneeId: "a-ns", code: "S1", libelle: "Sem 1" } });
    const trigger = await recevoirEvenement({ idEvenement: "ev-trig-ns", entite: "formation", idCentral: "f-trig-ns", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FTNS", libelle: "FTNS" } });
    let row = await db.niveauSemestre.findUnique({ where: { idCentral: "ns-i" } });
    expect(row).not.toBeNull();
    // doublon naturel
    const dupNat = await recevoirEvenement({ idEvenement: "ev-ns-dup", entite: "niveauSemestre", idCentral: "ns-dup", version: 1, date: "2026-12-03", operation: "creer" as const, donnees: { niveauId: nivId, semestreId: semId } });
    expect(dupNat.statut).toBe("conflit");
    const v2 = { ...ns, idEvenement: "ev-ns-2", version: 2, operation: "mettre_a_jour" as const, donnees: { niveauId: nivId, semestreId: semId, ordre: 2 } };
    await recevoirEvenement(v2);
    row = await db.niveauSemestre.findUnique({ where: { idCentral: "ns-i" } });
    expect(row?.ordre).toBe(2);
    const ann = { idEvenement: "ev-ns-a", entite: "niveauSemestre", idCentral: "ns-i", version: 3, date: "2026-12-04", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.niveauSemestre.findUnique({ where: { idCentral: "ns-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...ns, idEvenement: "ev-ns-old" });
    expect(old.statut).toBe("obsolete");
    await db.niveauSemestre.deleteMany({ where: { idCentral: { in: ["ns-i", "ns-dup"] } } });
    await db.niveau.delete({ where: { idCentral: nivId } });
    await db.semestre.delete({ where: { idCentral: semId } });
    await db.versionProgramme.delete({ where: { idCentral: "vp-ns" } });
    await db.anneeScolaire.delete({ where: { idCentral: "a-ns" } });
    await db.formation.deleteMany({ where: { idCentral: { in: ["f-ns", "f-trig-ns"] } } });
  });
});

describe("central-source - semestre", () => {
  it("semestre : dep manquante puis rejouee, modification, annulation, doublon, desordre", async () => {
    const anneeId = "a-sem";
    const sem = { idEvenement: "ev-sem-1", entite: "semestre", idCentral: "sem-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { anneeId, code: "S1", libelle: "Semestre 1" } };
    const r1 = await recevoirEvenement(sem);
    expect(r1.statut).toBe("en_attente");
    await db.anneeScolaire.create({ data: { idCentral: anneeId, code: "2026/2027" } });
    const trigger = await recevoirEvenement({ idEvenement: "ev-trig-sem", entite: "formation", idCentral: "f-trig-sem", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FTS", libelle: "FTS" } });
    let row = await db.semestre.findUnique({ where: { idCentral: "sem-i" } });
    expect(row).not.toBeNull();
    expect(row?.code).toBe("S1");
    const v2 = { ...sem, idEvenement: "ev-sem-2", version: 2, operation: "mettre_a_jour" as const, donnees: { anneeId, code: "S1", libelle: "Semestre 1 bis" } };
    await recevoirEvenement(v2);
    row = await db.semestre.findUnique({ where: { idCentral: "sem-i" } });
    expect(row?.libelle).toBe("Semestre 1 bis");
    const ann = { idEvenement: "ev-sem-a", entite: "semestre", idCentral: "sem-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.semestre.findUnique({ where: { idCentral: "sem-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...sem, idEvenement: "ev-sem-old" });
    expect(old.statut).toBe("obsolete");
    await db.semestre.delete({ where: { idCentral: "sem-i" } });
    await db.anneeScolaire.delete({ where: { idCentral: anneeId } });
    await db.formation.delete({ where: { idCentral: "f-trig-sem" } });
  });
});

describe("central-source - ue", () => {
  it("ue : dep manquante puis rejouee, null credits/coeff, modification, annulation, doublon, desordre", async () => {
    const semId = "sem-ue";
    const anneeId = "a-ue";
    const ue = { idEvenement: "ev-ue-1", entite: "ue", idCentral: "ue-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { semestreId: semId, code: "UE1", libelle: "UE 1", credits: null, coefficient: null } };
    const r1 = await recevoirEvenement(ue);
    expect(r1.statut).toBe("en_attente");
    await db.anneeScolaire.create({ data: { idCentral: anneeId, code: "2026/2027" } });
    await db.semestre.create({ data: { idCentral: semId, anneeId, code: "S1", libelle: "Sem 1" } });
    const trigger = await recevoirEvenement({ idEvenement: "ev-trig-ue", entite: "formation", idCentral: "f-trig-ue", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FTU", libelle: "FTU" } });
    let row = await db.uE.findUnique({ where: { idCentral: "ue-i" } });
    expect(row).not.toBeNull();
    expect(row?.credits).toBeNull();
    expect(row?.coefficient).toBeNull();
    const v2 = { ...ue, idEvenement: "ev-ue-2", version: 2, operation: "mettre_a_jour" as const, donnees: { semestreId: semId, code: "UE1", libelle: "UE 1 bis", credits: 3, coefficient: 1.5 } };
    await recevoirEvenement(v2);
    row = await db.uE.findUnique({ where: { idCentral: "ue-i" } });
    expect(row?.libelle).toBe("UE 1 bis");
    expect(Number(row?.credits)).toBe(3);
    const ann = { idEvenement: "ev-ue-a", entite: "ue", idCentral: "ue-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.uE.findUnique({ where: { idCentral: "ue-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...ue, idEvenement: "ev-ue-old" });
    expect(old.statut).toBe("obsolete");
    await db.uE.delete({ where: { idCentral: "ue-i" } });
    await db.semestre.delete({ where: { idCentral: semId } });
    await db.anneeScolaire.delete({ where: { idCentral: anneeId } });
    await db.formation.delete({ where: { idCentral: "f-trig-ue" } });
  });
});

describe("central-source - ecue", () => {
  it("ecue : dep manquante puis rejouee, null credits/coeff, modification, annulation, doublon, desordre", async () => {
    const ueId = "ue-ecue";
    const semId = "sem-ecue";
    const anneeId = "a-ecue";
    const ecue = { idEvenement: "ev-ecue-1", entite: "ecue", idCentral: "ecue-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { ueId, code: "ECUE1", libelle: "ECUE 1", credits: null, coefficient: null } };
    const r1 = await recevoirEvenement(ecue);
    expect(r1.statut).toBe("en_attente");
    await db.anneeScolaire.create({ data: { idCentral: anneeId, code: "2026/2027" } });
    await db.semestre.create({ data: { idCentral: semId, anneeId, code: "S1", libelle: "Sem 1" } });
    await db.uE.create({ data: { idCentral: ueId, semestreId: semId, code: "UE1", libelle: "UE 1" } });
    const trigger = await recevoirEvenement({ idEvenement: "ev-trig-ecue", entite: "formation", idCentral: "f-trig-ecue", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FTE", libelle: "FTE" } });
    let row = await db.eCUE.findUnique({ where: { idCentral: "ecue-i" } });
    expect(row).not.toBeNull();
    expect(row?.credits).toBeNull();
    const v2 = { ...ecue, idEvenement: "ev-ecue-2", version: 2, operation: "mettre_a_jour" as const, donnees: { ueId, code: "ECUE1", libelle: "ECUE 1 bis", credits: 2, coefficient: 1 } };
    await recevoirEvenement(v2);
    row = await db.eCUE.findUnique({ where: { idCentral: "ecue-i" } });
    expect(row?.libelle).toBe("ECUE 1 bis");
    const ann = { idEvenement: "ev-ecue-a", entite: "ecue", idCentral: "ecue-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.eCUE.findUnique({ where: { idCentral: "ecue-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...ecue, idEvenement: "ev-ecue-old" });
    expect(old.statut).toBe("obsolete");
    await db.eCUE.delete({ where: { idCentral: "ecue-i" } });
    await db.uE.delete({ where: { idCentral: ueId } });
    await db.semestre.delete({ where: { idCentral: semId } });
    await db.anneeScolaire.delete({ where: { idCentral: anneeId } });
    await db.formation.delete({ where: { idCentral: "f-trig-ecue" } });
  });
});

describe("central-source - groupe", () => {
  it("groupe : dep manquante puis rejouee, doublon naturel, modification, annulation, desordre", async () => {
    const nivId = "niv-grp";
    const vpId = "vp-grp";
    const anneeId = "a-grp";
    const grp = { idEvenement: "ev-grp-1", entite: "groupe", idCentral: "grp-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { niveauId: nivId, versionProgrammeId: vpId, anneeId, code: "TD1", libelle: "TD 1", type: "TD" } };
    const r1 = await recevoirEvenement(grp);
    expect(r1.statut).toBe("en_attente");
    await db.formation.create({ data: { idCentral: "f-grp", code: "FG", libelle: "FG" } });
    await db.versionProgramme.create({ data: { idCentral: vpId, formationId: "f-grp", code: "VPG", libelle: "VPG" } });
    await db.anneeScolaire.create({ data: { idCentral: anneeId, code: "2026/2027" } });
    await db.niveau.create({ data: { idCentral: nivId, formationId: "f-grp", versionProgrammeId: vpId, code: "L1", libelle: "L1" } });
    const trigger = await recevoirEvenement({ idEvenement: "ev-trig-grp", entite: "formation", idCentral: "f-trig-grp", version: 1, date: "2026-12-02", operation: "creer" as const, donnees: { code: "FTG", libelle: "FTG" } });
    let row = await db.groupe.findUnique({ where: { idCentral: "grp-i" } });
    expect(row).not.toBeNull();
    expect(row?.type).toBe("TD");
    // doublon naturel
    const dupNat = await recevoirEvenement({ idEvenement: "ev-grp-dup", entite: "groupe", idCentral: "grp-dup", version: 1, date: "2026-12-03", operation: "creer" as const, donnees: { niveauId: nivId, versionProgrammeId: vpId, anneeId, code: "TD1", libelle: "TD 1b", type: "TD" } });
    expect(dupNat.statut).toBe("conflit");
    const v2 = { ...grp, idEvenement: "ev-grp-2", version: 2, operation: "mettre_a_jour" as const, donnees: { niveauId: nivId, versionProgrammeId: vpId, anneeId, code: "TD1", libelle: "TD 1 bis", type: "TD" } };
    await recevoirEvenement(v2);
    row = await db.groupe.findUnique({ where: { idCentral: "grp-i" } });
    expect(row?.libelle).toBe("TD 1 bis");
    const ann = { idEvenement: "ev-grp-a", entite: "groupe", idCentral: "grp-i", version: 3, date: "2026-12-04", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.groupe.findUnique({ where: { idCentral: "grp-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...grp, idEvenement: "ev-grp-old" });
    expect(old.statut).toBe("obsolete");
    await db.groupe.deleteMany({ where: { idCentral: { in: ["grp-i", "grp-dup"] } } });
    await db.niveau.delete({ where: { idCentral: nivId } });
    await db.versionProgramme.delete({ where: { idCentral: vpId } });
    await db.anneeScolaire.delete({ where: { idCentral: anneeId } });
    await db.formation.deleteMany({ where: { idCentral: { in: ["f-grp", "f-trig-grp"] } } });
  });
});

describe("central-source - evaluation", () => {
  it("evaluation : creation, modification, annulation, doublon, desordre, dep etudiant puis rejouee", async () => {
    const studentId = "stu-eval";
    await db.student.create({ data: { id: studentId, studentNumber: "SEVAL", firstName: "A", lastName: "B", email: "seval@test.com", passwordHash: "x", program: "", level: "", group: "", enrollmentStatus: "INSCRIT", startYear: "" } });
    const ev = { idEvenement: "ev-eval-1", entite: "evaluation", idCentral: "eval-i", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { responsableId: "teacher-1", code: "UE-1", course: "Cours", group: "G1", evaluation: "Devoir", type: "CM", statut: "enregistre", targetType: "UE", targetId: "ue-i", version: 1, session: "S1", sequence: 1, etudiants: [{ idCentral: studentId, matricule: "SEVAL" }], notes: [{ etudiantId: studentId, valeur: 12 }] } };
    const r1 = await recevoirEvenement(ev);
    expect(r1.statut).toBe("applique");
    let row = await db.evaluationCentrale.findUnique({ where: { id: "eval-i" } });
    expect(row).not.toBeNull();
    expect(row?.responsableId).toBe("teacher-1");
    const v2 = { ...ev, idEvenement: "ev-eval-2", version: 2, operation: "mettre_a_jour" as const, donnees: { responsableId: "teacher-1", code: "UE-1", course: "Cours 2", group: "G1", evaluation: "Devoir", type: "CM", statut: "enregistre", targetType: "UE", targetId: "ue-i", version: 1, session: "S1", sequence: 1, etudiants: [{ idCentral: studentId, matricule: "SEVAL" }], notes: [{ etudiantId: studentId, valeur: 14 }] } };
    await recevoirEvenement(v2);
    row = await db.evaluationCentrale.findUnique({ where: { id: "eval-i" } });
    expect(row?.ueTitre).toBe("Cours 2");
    const ann = { idEvenement: "ev-eval-a", entite: "evaluation", idCentral: "eval-i", version: 3, date: "2026-12-03", operation: "annuler" as const, donnees: {}, annule: true };
    await recevoirEvenement(ann);
    row = await db.evaluationCentrale.findUnique({ where: { id: "eval-i" } });
    expect(row?.annule).toBe(true);
    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    const old = await recevoirEvenement({ ...ev, idEvenement: "ev-eval-old" });
    expect(old.statut).toBe("obsolete");
    // dep manquante puis rejouee
    const ev2 = { idEvenement: "ev-eval-dep", entite: "evaluation", idCentral: "eval-dep", version: 1, date: "2026-12-04", operation: "creer" as const, donnees: { responsableId: "teacher-1", code: "UE-2", course: "Cours", group: "G2", evaluation: "TP", type: "TP", statut: "enregistre", targetType: "UE", targetId: "ue-i", version: 1, session: "S1", sequence: 2, etudiants: [{ idCentral: "stu-missing", matricule: "SMISS" }], notes: [] } };
    const rdep = await recevoirEvenement(ev2);
    expect(rdep.statut).toBe("en_attente");
    await db.student.create({ data: { id: "stu-missing", studentNumber: "SMISS", firstName: "X", lastName: "Y", email: "smiss@test.com", passwordHash: "x", program: "", level: "", group: "", enrollmentStatus: "INSCRIT", startYear: "" } });
    const trigger = await recevoirEvenement({ idEvenement: "ev-trig-eval", entite: "formation", idCentral: "f-trig-eval", version: 1, date: "2026-12-05", operation: "creer" as const, donnees: { code: "FTEV", libelle: "FTEV" } });
    const rowDep = await db.evaluationCentrale.findUnique({ where: { id: "eval-dep" } });
    expect(rowDep).not.toBeNull();
    await db.noteEvaluation.deleteMany({ where: { evaluationId: { in: ["eval-i", "eval-dep"] } } });
    await db.evaluationEtudiant.deleteMany({ where: { evaluationId: { in: ["eval-i", "eval-dep"] } } });
    await db.evaluationCentrale.deleteMany({ where: { id: { in: ["eval-i", "eval-dep"] } } });
    await db.student.deleteMany({ where: { id: { in: [studentId, "stu-missing"] } } });
    await db.formation.delete({ where: { idCentral: "f-trig-eval" } });
  });
});

describe("central-source - chaine complete desordonnee", () => {
  it("formation -> note validee puis publiee, envoyee dans le desordre", async () => {
    const ids = {
      formation: "f-chain",
      versionProgramme: "vp-chain",
      annee: "a-chain",
      niveau: "niv-chain",
      semestre: "sem-chain",
      ue: "ue-chain",
      ecue: "ecue-chain",
      groupe: "grp-chain",
      student: "stu-chain",
    };
    await db.student.create({ data: { id: ids.student, studentNumber: "SCHAIN", firstName: "Chain", lastName: "Test", email: "chain@test.com", passwordHash: "x", program: "", level: "", group: "", enrollmentStatus: "INSCRIT", startYear: "" } });
    const events = [
      { idEvenement: "ev-chain-formation", entite: "formation", idCentral: ids.formation, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { code: "FCHAIN", libelle: "Formation Chain" } },
      { idEvenement: "ev-chain-vp", entite: "versionProgramme", idCentral: ids.versionProgramme, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { formationId: ids.formation, code: "VPCHAIN", libelle: "VP Chain" } },
      { idEvenement: "ev-chain-vpa", entite: "versionProgrammeAnnee", idCentral: "vpa-chain", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { versionProgrammeId: ids.versionProgramme, anneeId: ids.annee } },
      { idEvenement: "ev-chain-niv", entite: "niveau", idCentral: ids.niveau, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { formationId: ids.formation, versionProgrammeId: ids.versionProgramme, code: "L1", libelle: "Licence 1" } },
      { idEvenement: "ev-chain-sem", entite: "semestre", idCentral: ids.semestre, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { anneeId: ids.annee, code: "S1", libelle: "Sem 1" } },
      { idEvenement: "ev-chain-ns", entite: "niveauSemestre", idCentral: "ns-chain", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { niveauId: ids.niveau, semestreId: ids.semestre } },
      { idEvenement: "ev-chain-ue", entite: "ue", idCentral: ids.ue, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { semestreId: ids.semestre, code: "UE1", libelle: "UE 1", credits: 3, coefficient: 1 } },
      { idEvenement: "ev-chain-ecue", entite: "ecue", idCentral: ids.ecue, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { ueId: ids.ue, code: "ECUE1", libelle: "ECUE 1" } },
      { idEvenement: "ev-chain-grp", entite: "groupe", idCentral: ids.groupe, version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { niveauId: ids.niveau, versionProgrammeId: ids.versionProgramme, anneeId: ids.annee, code: "TD1", libelle: "TD 1", type: "TD" } },
      { idEvenement: "ev-chain-insc", entite: "inscriptionAnnuelle", idCentral: "insc-chain", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { studentId: ids.student, formationId: ids.formation, niveauId: ids.niveau, anneeId: ids.annee, groupeTdId: ids.groupe, statut: "Active" } },
      { idEvenement: "ev-chain-eval", entite: "evaluation", idCentral: "eval-chain", version: 1, date: "2026-12-01", operation: "creer" as const, donnees: { responsableId: "teacher-chain", code: ids.ecue, course: "Cours", group: "TD1", evaluation: "Devoir", type: "CM", statut: "publiee", targetType: "ECUE", targetId: ids.ecue, version: 1, session: "S1", sequence: 1, etudiants: [{ idCentral: ids.student, matricule: "SCHAIN" }], notes: [{ etudiantId: ids.student, valeur: 15 }] } },
    ];
    // annee must exist for semestre/vpa/groupe/inscription
    await db.anneeScolaire.create({ data: { idCentral: ids.annee, code: "2026/2027" } });
    // send in reverse order
    for (let i = events.length - 1; i >= 0; i--) {
      await recevoirEvenement(events[i]);
    }
    // final checks
    const formation = await db.formation.findUnique({ where: { idCentral: ids.formation } });
    expect(formation).not.toBeNull();
    const evalRow = await db.evaluationCentrale.findUnique({ where: { id: "eval-chain" } });
    expect(evalRow).not.toBeNull();
    expect(evalRow?.statutCentral).toBe("publiee");
    const note = await db.noteEvaluation.findUnique({ where: { evaluationId_etudiantId: { evaluationId: "eval-chain", etudiantId: ids.student } } });
    expect(note).not.toBeNull();
    expect(Number(note?.valeur)).toBe(15);
    // cleanup
    await db.noteEvaluation.deleteMany({ where: { evaluationId: "eval-chain" } });
    await db.evaluationEtudiant.deleteMany({ where: { evaluationId: "eval-chain" } });
    await db.evaluationCentrale.delete({ where: { id: "eval-chain" } });
    await db.inscriptionAnnuelle.deleteMany({ where: { idCentral: "insc-chain" } });
    await db.groupe.delete({ where: { idCentral: ids.groupe } });
    await db.eCUE.delete({ where: { idCentral: ids.ecue } });
    await db.uE.delete({ where: { idCentral: ids.ue } });
    await db.niveauSemestre.delete({ where: { idCentral: "ns-chain" } });
    await db.niveau.delete({ where: { idCentral: ids.niveau } });
    await db.semestre.delete({ where: { idCentral: ids.semestre } });
    await db.versionProgrammeAnnee.delete({ where: { idCentral: "vpa-chain" } });
    await db.versionProgramme.delete({ where: { idCentral: ids.versionProgramme } });
    await db.formation.delete({ where: { idCentral: ids.formation } });
    await db.anneeScolaire.delete({ where: { idCentral: ids.annee } });
    await db.student.delete({ where: { id: ids.student } });
  });
});
