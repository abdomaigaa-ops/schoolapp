import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { recevoirEvenement } from "@/features/synchronisation/server/sync-service";
import { getLocalCentralClient } from "@/features/doctorant/server/central-client";

vi.mock("server-only", () => ({}));

const CLE = "cle-test-espaces";
const ETU = "etu-esp-db";
const ENS = "ens-esp-db";
const AFF = "aff-esp-db";
const SURV = "surv-esp-db";
const EVAL = "eval-esp-db";
const INC = "inc-esp-db";

type Ev = {
  idEvenement: string;
  entite: string;
  idCentral: string;
  version: number;
  date: string;
  operation: "creer" | "mettre_a_jour" | "annuler";
  donnees: Record<string, unknown>;
  annule?: boolean;
};

function ev(
  entite: string,
  idCentral: string,
  version: number,
  operation: Ev["operation"],
  donnees: Record<string, unknown>,
  suffixe = "",
): Ev {
  return {
    idEvenement: `${entite}-${idCentral}-v${version}-${operation}${suffixe}`,
    entite,
    idCentral,
    version,
    date: `2026-12-${String(10 + version).padStart(2, "0")}T10:00:00.000Z`,
    operation,
    donnees,
    ...(operation === "annuler" ? { annule: true } : {}),
  };
}

const AFF_DATA = {
  studentId: ETU,
  ue: "INF303",
  ueTitre: "Programmation",
  type: "TP",
  groupes: ["1"],
  responsableId: ENS,
  responsableNom: "Enseignant Test",
  du: "2026-12-01",
  au: "2027-03-31",
  statut: "active",
};

const SURV_DATA = {
  teacherId: ENS,
  intitule: "Examen INF303",
  ue: "INF303",
  ueTitre: "Programmation",
  date: "2027-01-12",
  debut: "08:00",
  fin: "10:00",
  salle: "A1",
  effectif: 30,
  surveillants: ["Enseignant Test"],
  consignes: "Rien",
};

const NOTE_DATA = {
  teacherId: ENS,
  code: "INF303",
  course: "Programmation",
  group: "1",
  evaluation: "TP1",
  statut: "enregistre",
  etudiants: [{ id: ETU, matricule: "M1", nom: "Test" }],
  notes: [{ etudiantId: ETU, valeur: 12 }],
};

const INC_DATA = {
  surveillanceId: SURV,
  texte: "Retard",
  creePar: ETU,
};

async function nettoyer() {
  await db.syncEvenementEntrant.deleteMany({
    where: {
      OR: [
        { idCentral: { in: [AFF, SURV, EVAL, INC] } },
        { idCentral: { startsWith: `${SURV}:` } },
      ],
    },
  });
  await db.syncFileSortante.deleteMany({
    where: {
      OR: [
        { idCentral: { in: [AFF, SURV, EVAL, INC] } },
        { cle: { startsWith: "incident:" } },
      ],
    },
  });
  await db.affectationCentrale.deleteMany({ where: { studentId: ETU } });
  await db.surveillanceCentrale.deleteMany({ where: { id: SURV } });
  await db.presenceSurveillance.deleteMany({ where: { surveillanceId: SURV } });
  await db.incidentSurveillance.deleteMany({ where: { surveillanceId: SURV } });
  await db.evaluationEtudiant.deleteMany({ where: { evaluationId: EVAL } });
  await db.noteEvaluation.deleteMany({ where: { evaluationId: EVAL } });
  await db.auditNote.deleteMany({ where: { evaluationId: EVAL } });
  await db.evaluationCentrale.deleteMany({ where: { id: EVAL } });
  await db.student.deleteMany({ where: { id: ETU } });
}

async function creerSurveillance() {
  await db.surveillanceCentrale.create({
    data: {
      id: SURV,
      teacherId: ENS,
      intitule: "Examen",
      ue: "INF303",
      ueTitre: "Programmation",
      date: "2027-01-12",
      debut: "08:00",
      fin: "10:00",
      salle: "A1",
      effectif: 1,
      surveillants: "[]",
      consignes: "",
    },
  });
}

async function creerAffectation() {
  await db.student.upsert({
    where: { id: ETU },
    create: {
      id: ETU,
      studentNumber: "M-ESP",
      firstName: "Test",
      lastName: "Étudiant",
      email: "etu-esp-db@test.local",
      passwordHash: "x",
      program: "P",
      level: "L1",
      group: "1",
      enrollmentStatus: "INSCRIT",
      startYear: "2026",
    },
    update: {},
  });
  await db.affectationCentrale.upsert({
    where: { id: AFF },
    create: {
      id: AFF,
      studentId: ETU,
      ue: "INF303",
      ueTitre: "Programmation",
      type: "TP",
      groupes: JSON.stringify(["1"]),
      responsableId: ENS,
      responsableNom: "Enseignant Test",
      du: "2026-12-01",
      au: "2027-03-31",
      statut: "active",
    },
    update: {},
  });
}

beforeEach(async () => {
  process.env.CENTRAL_API_KEY = CLE;
  await nettoyer();
});

afterAll(async () => {
  await nettoyer();
});

describe("synchro entrante PostgreSQL : espaces doctorant et enseignant", () => {
  it("affectationCentrale : création, doublon, modification, désordre, conflit, annulation, lecture écran", async () => {
    const v1 = ev("affectationCentrale", AFF, 1, "creer", AFF_DATA);
    expect((await recevoirEvenement(v1)).statut).toBe("applique");
    expect((await recevoirEvenement(v1)).statut).toBe("doublon");

    const client = getLocalCentralClient();
    let lues = await client.getAffectations(ETU, null);
    expect(lues).toHaveLength(1);
    expect(lues[0].groupes).toEqual(["1"]);
    expect(lues[0].statut).toBe("active");

    const v2 = ev("affectationCentrale", AFF, 2, "mettre_a_jour", {
      ...AFF_DATA,
      ueTitre: "Programmation avancée",
      groupes: ["1", "2"],
    });
    expect((await recevoirEvenement(v2)).statut).toBe("applique");
    lues = await client.getAffectations(ETU, null);
    expect(lues[0].ueTitre).toBe("Programmation avancée");
    expect(lues[0].groupes).toEqual(["1", "2"]);

    const vieux = ev("affectationCentrale", AFF, 1, "mettre_a_jour", { ...AFF_DATA, ueTitre: "Vieux" }, "-bis");
    expect((await recevoirEvenement(vieux)).statut).toBe("obsolete");

    const conflit = ev("affectationCentrale", AFF, 2, "mettre_a_jour", { ...AFF_DATA, ueTitre: "Autre" }, "-conf");
    expect((await recevoirEvenement(conflit)).statut).toBe("conflit");
    expect((await client.getAffectations(ETU, null))[0].ueTitre).toBe("Programmation avancée");

    const ann = ev("affectationCentrale", AFF, 3, "annuler", { ...AFF_DATA, statut: "revoquee" });
    expect((await recevoirEvenement(ann)).statut).toBe("annulation");
    lues = await client.getAffectations(ETU, null);
    expect(lues[0].statut).toBe("revoquee");
    expect(await client.getAffectations(ETU, "active")).toHaveLength(0);

    const tardif = ev("affectationCentrale", AFF, 2, "mettre_a_jour", { ...AFF_DATA, ueTitre: "Tardif" }, "-tard");
    expect((await recevoirEvenement(tardif)).statut).toBe("obsolete");
    expect((await client.getAffectations(ETU, null))[0].statut).toBe("revoquee");
  });

  it("surveillance : création, doublon, modification, désordre, conflit, annulation, lecture écran", async () => {
    const v1 = ev("surveillance", SURV, 1, "creer", SURV_DATA);
    expect((await recevoirEvenement(v1)).statut).toBe("applique");
    expect((await recevoirEvenement(v1)).statut).toBe("doublon");

    const client = getLocalCentralClient();
    expect(await client.getSurveillances(ETU)).toHaveLength(0);
    let ens = await client.getSurveillancesEnseignant(ENS);
    expect(ens.some((s) => s.id === SURV)).toBe(true);

    const v2 = ev("surveillance", SURV, 2, "mettre_a_jour", { ...SURV_DATA, salle: "B2", effectif: 31 });
    expect((await recevoirEvenement(v2)).statut).toBe("applique");
    ens = await client.getSurveillancesEnseignant(ENS);
    expect(ens.find((x) => x.id === SURV)?.salle).toBe("B2");
    expect(ens.find((x) => x.id === SURV)?.effectif).toBe(31);

    const vieux = ev("surveillance", SURV, 1, "mettre_a_jour", { ...SURV_DATA, salle: "Z0" }, "-bis");
    expect((await recevoirEvenement(vieux)).statut).toBe("obsolete");

    const conflit = ev("surveillance", SURV, 2, "mettre_a_jour", { ...SURV_DATA, salle: "C3" }, "-conf");
    expect((await recevoirEvenement(conflit)).statut).toBe("conflit");
    expect((await client.getSurveillancesEnseignant(ENS)).find((x) => x.id === SURV)?.salle).toBe("B2");

    const ann = ev("surveillance", SURV, 3, "annuler", SURV_DATA);
    expect((await recevoirEvenement(ann)).statut).toBe("annulation");
    expect((await client.getSurveillancesEnseignant(ENS)).some((x) => x.id === SURV)).toBe(false);
    expect((await db.surveillanceCentrale.findUnique({ where: { id: SURV } }))?.annule).toBe(true);

    const tardif = ev("surveillance", SURV, 2, "mettre_a_jour", { ...SURV_DATA, salle: "T4" }, "-tard");
    expect((await recevoirEvenement(tardif)).statut).toBe("obsolete");
    expect((await client.getSurveillancesEnseignant(ENS)).some((x) => x.id === SURV)).toBe(false);
  });

  it("presence : création, doublon, modification, désordre, conflit, annulation, lecture écran", async () => {
    await creerSurveillance();
    const idCentral = `${SURV}:${ETU}`;
    const base = { surveillanceId: SURV, etudiantId: ETU, statut: "PRESENT", enregistrePar: ENS };
    const v1 = ev("presence", idCentral, 1, "creer", base);
    expect((await recevoirEvenement(v1)).statut).toBe("applique");
    expect((await recevoirEvenement(v1)).statut).toBe("doublon");

    const client = getLocalCentralClient();
    expect((await client.getPresences(SURV))[ETU]).toBe("PRESENT");

    const v2 = ev("presence", idCentral, 2, "mettre_a_jour", { ...base, statut: "ABSENT", enregistrePar: "autre" });
    expect((await recevoirEvenement(v2)).statut).toBe("applique");
    expect((await client.getPresences(SURV))[ETU]).toBe("ABSENT");

    const vieux = ev("presence", idCentral, 1, "mettre_a_jour", { ...base, statut: "PRESENT" }, "-bis");
    expect((await recevoirEvenement(vieux)).statut).toBe("obsolete");

    const conflit = ev("presence", idCentral, 2, "mettre_a_jour", { ...base, statut: "PRESENT" }, "-conf");
    expect((await recevoirEvenement(conflit)).statut).toBe("conflit");
    expect((await client.getPresences(SURV))[ETU]).toBe("ABSENT");

    const ann = ev("presence", idCentral, 3, "annuler", base);
    expect((await recevoirEvenement(ann)).statut).toBe("annulation");
    expect((await client.getPresences(SURV))[ETU]).toBeUndefined();
    expect(
      (
        await db.presenceSurveillance.findUnique({
          where: { surveillanceId_etudiantId: { surveillanceId: SURV, etudiantId: ETU } },
        })
      )?.annule,
    ).toBe(true);

    const tardif = ev("presence", idCentral, 2, "mettre_a_jour", { ...base, statut: "ABSENT" }, "-tard");
    expect((await recevoirEvenement(tardif)).statut).toBe("obsolete");
    expect((await client.getPresences(SURV))[ETU]).toBeUndefined();
  });

  it("note TP : création, doublon, modification, désordre, conflit, annulation, lecture écran", async () => {
    await creerAffectation();
    const v1 = ev("note", EVAL, 1, "creer", { ...NOTE_DATA, type: "TP" });
    expect((await recevoirEvenement(v1)).statut).toBe("applique");
    expect((await recevoirEvenement(v1)).statut).toBe("doublon");

    const client = getLocalCentralClient();
    let lues = await client.getEvaluationsTp(ETU);
    expect(lues.map((e) => e.id)).toEqual([EVAL]);
    expect(lues[0].etudiants[0].id).toBe(ETU);
    expect(lues[0].notes[ETU]).toBe(12);

    const v2 = ev("note", EVAL, 2, "mettre_a_jour", {
      ...NOTE_DATA,
      type: "TP",
      statut: "soumis",
      notes: [{ etudiantId: ETU, valeur: 15 }],
    });
    expect((await recevoirEvenement(v2)).statut).toBe("applique");
    let evu = await client.getEvaluation(EVAL);
    expect(evu?.statut).toBe("soumis");
    expect(evu?.notes[ETU]).toBe(15);

    const vieux = ev("note", EVAL, 1, "mettre_a_jour", { ...NOTE_DATA, type: "TP", notes: [{ etudiantId: ETU, valeur: 1 }] }, "-bis");
    expect((await recevoirEvenement(vieux)).statut).toBe("obsolete");

    const conflit = ev("note", EVAL, 2, "mettre_a_jour", { ...NOTE_DATA, type: "TP", notes: [{ etudiantId: ETU, valeur: 2 }] }, "-conf");
    expect((await recevoirEvenement(conflit)).statut).toBe("conflit");
    evu = await client.getEvaluation(EVAL);
    expect(evu?.notes[ETU]).toBe(15);

    const ann = ev("note", EVAL, 3, "annuler", { ...NOTE_DATA, type: "TP" });
    expect((await recevoirEvenement(ann)).statut).toBe("annulation");
    expect(await client.getEvaluation(EVAL)).toBeNull();
    expect(await client.getEvaluationsTp(ETU)).toEqual([]);
    const evaluationAnnulee = await db.evaluationCentrale.findUnique({ where: { id: EVAL } });
    expect(evaluationAnnulee?.annule).toBe(true);
    expect(evaluationAnnulee?.statut).toBe("soumis");
    const notesConservees = await db.noteEvaluation.findMany({ where: { evaluationId: EVAL } });
    expect(notesConservees).toHaveLength(1);
    expect(notesConservees[0].valeur).toBe(15);
    expect(notesConservees[0].annule).toBe(true);
    expect(
      await db.syncEvenementEntrant.count({ where: { entite: "note", idCentral: EVAL } }),
    ).toBeGreaterThanOrEqual(4);

    const tardif = ev("note", EVAL, 2, "mettre_a_jour", { ...NOTE_DATA, type: "TP", notes: [{ etudiantId: ETU, valeur: 9 }] }, "-tard");
    expect((await recevoirEvenement(tardif)).statut).toBe("obsolete");
    expect(await client.getEvaluation(EVAL)).toBeNull();
  });

  it("incident : création, doublon, modification, désordre, conflit, annulation, lecture écran", async () => {
    await creerSurveillance();
    const v1 = ev("incident", INC, 1, "creer", INC_DATA);
    expect((await recevoirEvenement(v1)).statut).toBe("applique");
    expect((await recevoirEvenement(v1)).statut).toBe("doublon");

    const client = getLocalCentralClient();
    let lus = await client.getIncidents(SURV);
    expect(lus.map((i) => i.texte)).toEqual(["Retard"]);

    const v2 = ev("incident", INC, 2, "mettre_a_jour", { ...INC_DATA, texte: "Retard puis sortie" });
    expect((await recevoirEvenement(v2)).statut).toBe("applique");
    lus = await client.getIncidents(SURV);
    expect(lus[0].texte).toBe("Retard puis sortie");

    const vieux = ev("incident", INC, 1, "mettre_a_jour", { ...INC_DATA, texte: "Vieux" }, "-bis");
    expect((await recevoirEvenement(vieux)).statut).toBe("obsolete");

    const conflit = ev("incident", INC, 2, "mettre_a_jour", { ...INC_DATA, texte: "Autre" }, "-conf");
    expect((await recevoirEvenement(conflit)).statut).toBe("conflit");
    expect((await client.getIncidents(SURV))[0].texte).toBe("Retard puis sortie");

    const ann = ev("incident", INC, 3, "annuler", INC_DATA);
    expect((await recevoirEvenement(ann)).statut).toBe("annulation");
    expect(await client.getIncidents(SURV)).toEqual([]);
    expect((await db.incidentSurveillance.findUnique({ where: { id: INC } }))?.annule).toBe(true);

    const tardif = ev("incident", INC, 2, "mettre_a_jour", { ...INC_DATA, texte: "Tardif" }, "-tard");
    expect((await recevoirEvenement(tardif)).statut).toBe("obsolete");
    expect(await client.getIncidents(SURV)).toEqual([]);
  });

  it("un élément annulé puis renvoyé actif par le central réapparaît", async () => {
    const client = getLocalCentralClient();
    await creerAffectation();
    await creerSurveillance();

    const noteV1 = ev("note", EVAL, 1, "creer", { ...NOTE_DATA, type: "TP" });
    expect((await recevoirEvenement(noteV1)).statut).toBe("applique");
    expect((await recevoirEvenement(ev("note", EVAL, 2, "annuler", { ...NOTE_DATA, type: "TP" }))).statut).toBe("annulation");
    expect(await client.getEvaluation(EVAL)).toBeNull();
    const noteV3 = ev("note", EVAL, 3, "mettre_a_jour", {
      ...NOTE_DATA,
      type: "TP",
      statut: "enregistre",
      notes: [{ etudiantId: ETU, valeur: 16 }],
    });
    expect((await recevoirEvenement(noteV3)).statut).toBe("applique");
    const noteReactivee = await client.getEvaluation(EVAL);
    expect(noteReactivee).not.toBeNull();
    expect(noteReactivee?.notes[ETU]).toBe(16);
    expect((await db.noteEvaluation.findMany({ where: { evaluationId: EVAL } }))[0].annule).toBe(false);

    const survV1 = ev("surveillance", SURV, 1, "creer", SURV_DATA);
    expect((await recevoirEvenement(survV1)).statut).toBe("applique");
    expect((await recevoirEvenement(ev("surveillance", SURV, 2, "annuler", SURV_DATA))).statut).toBe("annulation");
    expect((await client.getSurveillancesEnseignant(ENS)).some((x) => x.id === SURV)).toBe(false);
    expect((await recevoirEvenement(ev("surveillance", SURV, 3, "mettre_a_jour", { ...SURV_DATA, salle: "B2" }))).statut).toBe("applique");
    expect((await client.getSurveillancesEnseignant(ENS)).find((x) => x.id === SURV)?.salle).toBe("B2");
    expect((await db.surveillanceCentrale.findUnique({ where: { id: SURV } }))?.annule).toBe(false);

    const presenceId = `${SURV}:${ETU}`;
    const presenceData = { surveillanceId: SURV, etudiantId: ETU, statut: "PRESENT", enregistrePar: ENS };
    expect((await recevoirEvenement(ev("presence", presenceId, 1, "creer", presenceData))).statut).toBe("applique");
    expect((await recevoirEvenement(ev("presence", presenceId, 2, "annuler", presenceData))).statut).toBe("annulation");
    expect((await client.getPresences(SURV))[ETU]).toBeUndefined();
    expect((await recevoirEvenement(ev("presence", presenceId, 3, "mettre_a_jour", { ...presenceData, statut: "ABSENT" }))).statut).toBe("applique");
    expect((await client.getPresences(SURV))[ETU]).toBe("ABSENT");

    expect((await recevoirEvenement(ev("incident", INC, 1, "creer", INC_DATA))).statut).toBe("applique");
    expect((await recevoirEvenement(ev("incident", INC, 2, "annuler", INC_DATA))).statut).toBe("annulation");
    expect(await client.getIncidents(SURV)).toEqual([]);
    expect((await recevoirEvenement(ev("incident", INC, 3, "mettre_a_jour", { ...INC_DATA, texte: "De retour" }))).statut).toBe("applique");
    expect((await client.getIncidents(SURV))[0].texte).toBe("De retour");
  });

  it("chaque saisie de l'écran part dans la file sortante", async () => {
    await creerAffectation();
    await db.evaluationCentrale.create({
      data: {
        id: EVAL,
        responsableId: ENS,
        ue: "INF303",
        ueTitre: "Programmation",
        type: "TP",
        groupe: "1",
        intitule: "TP1",
        etudiants: JSON.stringify([{ id: ETU, matricule: "M1", nom: "Test" }]),
        statut: "a_saisir",
        version: 2,
        session: "ordinaire",
        sequence: 1,
        targetType: "ECUE",
        targetId: "ecue-inf303",
      },
    });
    await creerSurveillance();
    const client = getLocalCentralClient();
    const meta = { acteurId: ENS, acteurRole: "enseignant" as const };

    await client.enregistrerNotes(EVAL, { [ETU]: 14 }, meta);
    expect(
      await db.syncFileSortante.count({
        where: { entite: "note", idCentral: EVAL, operation: "mettre_a_jour" },
      }),
    ).toBe(1);
    const noteFile = await db.syncFileSortante.findFirst({
      where: { entite: "note", idCentral: EVAL },
    });
    const charge = noteFile?.donnees as Record<string, unknown>;
    expect((charge.notes as { valeur?: number }[])?.[0]?.valeur).toBe(14);
    expect(charge).toMatchObject({
      evaluationId: EVAL,
      type: "TP",
      version: 2,
      session: "ordinaire",
      sequence: 1,
      targetType: "ECUE",
      targetId: "ecue-inf303",
      statut: "recue",
    });

    await client.soumettreEvaluation(EVAL, meta);
    expect(await db.syncFileSortante.count({ where: { entite: "note", idCentral: EVAL } })).toBe(2);
    const soumissionFile = await db.syncFileSortante.findFirst({
      where: { entite: "note", idCentral: EVAL },
      orderBy: { creeLe: "desc" },
    });
    expect(soumissionFile?.donnees).toMatchObject({
      evaluationId: EVAL,
      type: "TP",
      version: 2,
      targetType: "ECUE",
      targetId: "ecue-inf303",
      statut: "en_controle",
    });

    await client.enregistrerPresences(SURV, { [ETU]: "ABSENT" }, ENS);
    const presenceFile = await db.syncFileSortante.findFirst({
      where: { entite: "presence", idCentral: SURV },
    });
    expect(presenceFile?.operation).toBe("mettre_a_jour");
    expect(
      (presenceFile?.donnees as { entries?: { etudiantId?: string; statut?: string }[] })?.entries?.[0],
    ).toMatchObject({ etudiantId: ETU, statut: "ABSENT" });

    const incident = await client.signalerIncident(SURV, "Incident local", null, ENS);
    const incidentFile = await db.syncFileSortante.findFirst({
      where: { entite: "incident", idCentral: incident.id },
    });
    expect(incidentFile?.operation).toBe("creer");
    expect((incidentFile?.donnees as { texte?: string })?.texte).toBe("Incident local");
  });
});
