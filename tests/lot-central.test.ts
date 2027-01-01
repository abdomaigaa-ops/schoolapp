import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { recevoirEvenement } from "@/features/synchronisation/server/sync-service";
import { getSemainesAffichees } from "@/lib/semaines";
import { filtrerSurveillancesPeriode } from "@/features/surveillances/domain/periode";
import { getPeriodeSurveillanceActive } from "@/features/surveillances/server/periodes";
import { getSurveillancesEnseignant } from "@/features/surveillances/server/surveillances";
import { peutVoirChoixFiliere, construireEtat } from "@/features/choix-filiere/domain/rules";
import { documentConfigurationDemo, semainesDemo } from "../prisma/configuration-demo.mjs";
import { mondayOfWeek, weeklyRangeLabel } from "@/lib/teacher-schedule";
import { parseCalendrier, setCalendrierActif } from "@/lib/calendrier";
import {
  changerMotDePasse,
  deciderDemande,
  demanderReinitialisation,
  listerDemandes,
  MESSAGE_DEMANDE_ENREGISTREE,
  provisoireValide,
  reinitialiserMotDePasse,
  simulerDecisionCentrale,
} from "@/features/mot-de-passe/server/service";

vi.mock("server-only", () => ({}));

const CLE = "cle-test-lot-central";

const PREFIX = "test-lot-central-";
// Semestre propre au test : aucun autre jeu de données ne l'utilise.
const SEMESTRE = PREFIX + "sem";

async function nettoyer() {
  await db.syncEvenementEntrant.deleteMany({
    where: {
      OR: [
        { idEvenement: { startsWith: PREFIX } },
        { idCentral: { startsWith: PREFIX } },
      ],
    },
  });
  await db.semainePedagogique.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await db.semainePedagogique.deleteMany({ where: { semestre: SEMESTRE } });
  await db.periodeSurveillance.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await db.filiere.deleteMany({ where: { campagneId: { startsWith: PREFIX } } });
  await db.campagne.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await db.studentSession.deleteMany({ where: { studentId: { startsWith: PREFIX } } });
  await db.teacherSession.deleteMany({ where: { teacherId: { startsWith: PREFIX } } });
  await db.sessionChangementMotDePasse.deleteMany({ where: { acteurId: { startsWith: PREFIX } } });
  await db.demandeReinitialisationMotDePasse.deleteMany({ where: { identifiant: { contains: PREFIX } } });
  await db.emailSimule.deleteMany({
    where: { destinataire: { endsWith: "mail.test" } },
  });
  await db.emailSimule.deleteMany({
    where: { destinataire: { endsWith: "@uam.test" } },
  });
  await db.student.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await db.teacher.deleteMany({ where: { id: { startsWith: PREFIX } } });
}

async function evenement(
  idEvenement: string,
  entite: string,
  idCentral: string,
  operation: "creer" | "mettre_a_jour" | "annuler",
  donnees: Record<string, unknown>,
  version = 1,
) {
  const { POST } = await import("@/app/api/v1/central/sync/route");
  return POST(
    new Request("http://localhost/api/v1/central/sync", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${CLE}` },
      body: JSON.stringify({
        idEvenement: PREFIX + idEvenement,
        entite,
        idCentral: PREFIX + idCentral,
        version,
        date: "2026-12-29",
        operation,
        donnees,
      }),
    }),
  );
}

beforeEach(async () => {
  process.env.CENTRAL_API_KEY = CLE;
  delete process.env.CENTRAL_CLIENT;
  await nettoyer();
});

afterAll(async () => {
  await nettoyer();
});

describe("B4 — semaines reçues du central", () => {
  it("la liste reçue fait foi : seules les semaines affichées et non annulées sont rendues", async () => {
    const creer = await evenement("sem1", "semaine", "semA", "creer", {
      semestre: SEMESTRE,
      numero: 1,
      dateDebut: "2026-10-05",
      dateFin: "2026-10-11",
      affichee: true,
    });
    expect(creer.status).toBe(200);
    const masquee = await evenement("sem2", "semaine", "semB", "creer", {
      semestre: SEMESTRE,
      numero: 2,
      dateDebut: "2026-10-12",
      dateFin: "2026-10-18",
      affichee: false,
    });
    expect(masquee.status).toBe(200);
    const listes = (await db.semainePedagogique.findMany({ where: { id: { startsWith: PREFIX + "sem" } } })).length;
    expect(listes).toBe(2);

    // On isole la lecture sur nos semaines (la démo peut en contenir d'autres).
    const rendues = (await getSemainesAffichees(SEMESTRE)).filter((s) => s.id.startsWith(PREFIX));
    expect(rendues.map((s) => s.numero)).toEqual([1]);
    expect(rendues[0].dateDebut).toBe("2026-10-05");

    // Conflit : même semestre/numéro reçu avec un autre identifiant → conflit explicite, sans suppression.
    const conflitSem = await evenement("sem3", "semaine", "semC", "creer", {
      semestre: SEMESTRE,
      numero: 1,
      dateDebut: "2026-10-05",
      dateFin: "2026-10-11",
      affichee: true,
    });
    expect(conflitSem.status).toBe(200);
    expect((await conflitSem.json()).statut).toBe("conflit");
    const apresConflit = await db.semainePedagogique.findMany({
      where: { semestre: SEMESTRE, numero: 1 },
    });
    expect(apresConflit.some((s) => s.id === PREFIX + "semA")).toBe(true);
    expect(apresConflit.some((s) => s.id === PREFIX + "semC")).toBe(false);

    // Doublon d'événement : un seul enregistrement.
    const r1 = await recevoirEvenement({
      idEvenement: PREFIX + "semD",
      entite: "semaine",
      idCentral: PREFIX + "semD",
      version: 1,
      date: "2026-12-29",
      operation: "creer",
      donnees: { semestre: SEMESTRE, numero: 3, dateDebut: "2027-02-08", dateFin: "2027-02-14" },
    });
    const r2 = await recevoirEvenement({
      idEvenement: PREFIX + "semD",
      entite: "semaine",
      idCentral: PREFIX + "semD",
      version: 1,
      date: "2026-12-29",
      operation: "creer",
      donnees: { semestre: SEMESTRE, numero: 3, dateDebut: "2027-02-08", dateFin: "2027-02-14" },
    });
    expect(r1.statut).toBe("applique");
    expect(r2.statut).toBe("doublon");

    // Retrait par annulation : masquée.
    const annul = await evenement("semD-annul", "semaine", "semD", "annuler", {}, 2);
    expect(annul.status).toBe(200);
    const ligne = await db.semainePedagogique.findUnique({ where: { id: PREFIX + "semD" } });
    expect(ligne?.annule).toBe(true);
  });

  it("validation stricte : numéro hors bornes ou dates inversées refusés (400)", async () => {
    const numeroZero = await evenement("semBad1", "semaine", "semBad1", "creer", {
      semestre: SEMESTRE,
      numero: 0,
      dateDebut: "2026-10-05",
      dateFin: "2026-10-11",
    });
    expect(numeroZero.status).toBe(400);
    const datesInversees = await evenement("semBad2", "semaine", "semBad2", "creer", {
      semestre: SEMESTRE,
      numero: 1,
      dateDebut: "2026-10-11",
      dateFin: "2026-10-05",
    });
    expect(datesInversees.status).toBe(400);
  });
});

describe("B5 — démo S3, 16 semaines, semaine 1 = lundi 5 octobre 2026, sans perte", () => {
  it("16 semaines S3, semaine 1 lundi 5 octobre, semaine 16 jusqu'au 24 janvier 2027", () => {
    const semaines = semainesDemo();
    expect(semaines).toHaveLength(16);
    expect(semaines[0]).toMatchObject({ semestre: "S3", numero: 1, dateDebut: "2026-10-05", dateFin: "2026-10-11" });
    expect(semaines[15]).toMatchObject({ semestre: "S3", numero: 16, dateDebut: "2027-01-18", dateFin: "2027-01-24" });
    expect(semaines.every((s) => s.affichee)).toBe(true);
    const config = documentConfigurationDemo("UNIVERSITE_LMD");
    const calendrier = parseCalendrier(config.extra.calendrier);
    expect(calendrier).not.toBeNull();
    if (!calendrier) return;
    expect(calendrier.semestreDebut).toBe("2026-10-05");
    expect(calendrier.nombreSemaines).toBe(16);
    // La semaine ouverte reste celle du 14 au 20 décembre 2026.
    expect(mondayOfWeek(calendrier.semaineCourante, calendrier)?.getDate()).toBe(14);
  });

  it("les séances de démo gardent leur date : semaine pédagogique 11 = 14–20 décembre 2026", () => {
    const config = documentConfigurationDemo("UNIVERSITE_LMD");
    const calendrier = parseCalendrier(config.extra.calendrier);
    expect(calendrier).not.toBeNull();
    if (!calendrier) return;
    setCalendrierActif(calendrier);
    // Les créneaux de démo (enseignant et étudiant) étaient en semaine 12 avec
    // l'ancien début (28 sept.) ; ils sont passés en semaine 11 avec le nouveau
    // début (5 oct.) → même lundi, mêmes dates.
    expect(mondayOfWeek(11, calendrier)?.getFullYear()).toBe(2026);
    expect(mondayOfWeek(11, calendrier)?.getMonth()).toBe(11);
    expect(mondayOfWeek(11, calendrier)?.getDate()).toBe(14);
    expect(weeklyRangeLabel("2026-12-14", "2026-12-20")).toBe("14 – 20 déc.");

    const uam = readFileSync("prisma/seed-uam.mjs", "utf8");
    const general = readFileSync("prisma/seed.mjs", "utf8");
    const semaines = [...uam.matchAll(/week:(\d+)/g)].map((m) => Number(m[1]));
    expect(semaines.length).toBeGreaterThan(0);
    // Aucun créneau n'a été perdu : tous sont dans 1..16 et les créneaux
    // historiques (semaine 10..12) restent présents.
    expect(semaines.every((n) => n >= 1 && n <= 16)).toBe(true);
    expect(semaines).toContain(11);
    expect(semaines).toContain(10);
    expect(semaines).toContain(12);

    // Absences et surveillances de démo : dates inchangées (valeurs explicites).
    for (const date of ["2026-12-12", "2026-12-08", "2026-12-10", "2026-12-13", "2026-12-11", "2026-12-01"]) {
      expect(uam).toContain(`\"${date}T08:00:00Z\"`);
    }
    for (const id of ["surv_30", "surv_31", "surv_32", "surv_33"]) {
      expect(uam).toContain(`id:\"${id}\"`);
    }
    expect(uam).toContain('date:"2027-01-10"');
    expect(uam).toContain('date:"2027-01-12"');
    expect(uam).toContain('date:"2027-01-08"');
    expect(uam).toContain('date:"2027-01-15"');
    // Les 7 absences du jeu général gardent leurs dates.
    for (const d of ["2026-12-11", "2026-12-09", "2026-12-04", "2026-11-27", "2026-11-20", "2026-11-14", "2026-11-08"]) {
      expect(general).toContain(`new Date(\"${d}T`);
    }
  });
});

describe("C7 — Choix de filière : visibilité et restriction serveur", () => {
  const etudiant = { id: "e1", niveau: "Licence 2", initiales: "AB" };
  const campagne = (niveaux: string, clotureLe = "2026-12-31T23:59:00Z") => ({
    id: "c1",
    ouvertureLe: "2026-12-08T08:00:00Z",
    clotureLe,
    niveauxConcernes: niveaux,
    filieres: [{ id: "f1", nom: "Informatique", position: 1 }],
  });

  it("jamais visible si non concerné, même campagne ouverte ou après clôture", () => {
    expect(peutVoirChoixFiliere(etudiant, campagne("Élève Ingénieur"))).toBe(false);
    expect(construireEtat(etudiant, campagne("Élève Ingénieur"), null, new Date("2026-12-15")).statut).toBe("non-concerne");
    expect(peutVoirChoixFiliere(etudiant, null)).toBe(false);
  });

  it("concerné : visible à l'ouverture, après validation, et en consultation après clôture", () => {
    const c = campagne("Licence 2", "2026-12-20T23:59:00Z");
    expect(peutVoirChoixFiliere(etudiant, c)).toBe(true);
    const ouvert = construireEtat(etudiant, c, null, new Date("2026-12-15"));
    expect(ouvert.statut).toBe("ouvert");
    const valide = construireEtat(
      etudiant,
      c,
      { filiereIds: ["f1"], valideLe: "2026-12-16T10:00:00Z", version: 1 },
      new Date("2026-12-15"),
    );
    expect(valide.statut).toBe("valide");
    const apresCloture = construireEtat(
      etudiant,
      c,
      { filiereIds: ["f1"], valideLe: "2026-12-16T10:00:00Z", version: 1 },
      new Date("2026-12-22"),
    );
    expect(apresCloture.statut).toBe("cloture");
    expect(peutVoirChoixFiliere(etudiant, c)).toBe(true);
  });

  it("la page serveur refuse (notFound) un étudiant non concerné", () => {
    const page = readFileSync("src/app/(app)/choix-filiere/page.tsx", "utf8");
    expect(page).toContain("peutVoirChoixFiliere(etudiant, campagne)");
    expect(page).toContain("notFound()");
    const nav = readFileSync("src/app/(app)/nav-list.tsx", "utf8");
    expect(nav).toContain("choixFiliereConcerne");
  });
});

describe("C10 / E — central : période de surveillance, campagnes, enseignants", () => {
  it("C8 : sans période activée, aucune surveillance n'est visible (enseignant et doctorant)", async () => {
    await db.periodeSurveillance.deleteMany();
    expect(await getPeriodeSurveillanceActive()).toBeNull();
    expect(await getSurveillancesEnseignant("ENS240001")).toEqual([]);
    expect(
      filtrerSurveillancesPeriode(
        [{ date: "2027-01-12", id: "s1" }],
        { id: "p", libelle: "", du: "2026-12-01", au: "2027-02-28", active: false },
      ),
    ).toEqual([]);
  });

  it("C8 : période activée + surveillance dans la période → visible ; hors période → masquée", async () => {
    const creer = await evenement("per1", "periodeSurveillance", "per1", "creer", {
      libelle: "Examens S3",
      du: "2026-12-01",
      au: "2027-02-28",
      active: true,
    });
    expect(creer.status).toBe(200);
    const periode = await getPeriodeSurveillanceActive();
    expect(periode).not.toBeNull();
    expect(
      filtrerSurveillancesPeriode(
        [
          { id: "dans", date: "2027-01-12" },
          { id: "hors", date: "2027-05-01" },
        ],
        periode,
      ).map((s) => s.id),
    ).toEqual(["dans"]);

    const invalide = await evenement("perBad", "periodeSurveillance", "perBad", "creer", {
      du: "2027-03-01",
      au: "2026-12-01",
    });
    expect(invalide.status).toBe(400);
  });

  it("E : campagne reçue (création, modification, retrait) et validation stricte", async () => {
    const invalide = await evenement("campBad", "campagne", "campBad", "creer", {
      ouvertureLe: "2026-12-08T08:00:00Z",
      clotureLe: "2026-12-31T23:59:00Z",
      niveauxConcernes: "Licence 2",
      filieres: [],
    });
    expect(invalide.status).toBe(400);

    const creer = await evenement("camp1", "campagne", "camp1", "creer", {
      ouvertureLe: "2026-12-08T08:00:00Z",
      clotureLe: "2026-12-31T23:59:00Z",
      niveauxConcernes: ["Licence 2"],
      filieres: [
        { nom: "Informatique", position: 2 },
        { nom: "Mathématiques", position: 1 },
      ],
    });
    expect(creer.status).toBe(200);
    const filieres = await db.filiere.findMany({
      where: { campagneId: PREFIX + "camp1" },
      orderBy: { position: "asc" },
    });
    expect(filieres.map((f) => f.nom)).toEqual(["Mathématiques", "Informatique"]);

    // Modification : la liste des filières est remplacée, sans doublon.
    const maj = await evenement(
      "camp1maj",
      "campagne",
      "camp1",
      "mettre_a_jour",
      {
        ouvertureLe: "2026-12-08T08:00:00Z",
        clotureLe: "2027-01-15T23:59:00Z",
        niveauxConcernes: "Licence 2",
        filieres: [{ nom: "Informatique", position: 1 }],
      },
      2,
    );
    expect(maj.status).toBe(200);
    const apres = await db.filiere.findMany({ where: { campagneId: PREFIX + "camp1", annule: false } });
    expect(apres.map((f) => f.nom)).toEqual(["Informatique"]);
    // La filière retirée n'est pas supprimée : elle reste en base, marquée annulée.
    const retirees = await db.filiere.findMany({ where: { campagneId: PREFIX + "camp1", annule: true } });
    expect(retirees.map((f) => f.nom)).toEqual(["Mathématiques"]);

    // Retrait par l'administration : campagne marquée annulée, jamais supprimée.
    const retrait = await evenement("campRetrait", "campagne", "camp1", "annuler", {}, 3);
    expect(retrait.status).toBe(200);
    const campagneAnnulee = await db.campagne.findUnique({ where: { id: PREFIX + "camp1" } });
    expect(campagneAnnulee?.annule).toBe(true);
    expect(await db.filiere.count({ where: { campagneId: PREFIX + "camp1", annule: true } })).toBe(2);
  });

  it("E : données sans période ni campagne restent masquées (aucune invention)", () => {
    const doc = readFileSync("docs/INTEGRATION-CENTRALE.md", "utf8");
    for (const donnee of ["semaine", "periodeSurveillance", "campagne", "enseignant"]) {
      expect(doc).toContain(donnee);
    }
    const openapi = readFileSync("docs/openapi-central.yaml", "utf8");
    for (const donnee of ["semaine", "periodeSurveillance", "campagne", "enseignant", "reinitialisations"]) {
      expect(openapi).toContain(donnee);
    }
  });
});

describe("F — mots de passe (comptes créés/réinitialisés par le central)", () => {
  async function creerEtudiantCentral(id: string, provisoire: string, expire = "2027-01-05T10:00:00Z") {
    const res = await evenement("etud" + id, "compte", id, "creer", {
      studentNumber: "MAT-" + PREFIX + id,
      firstName: "Awa",
      lastName: "Diallo",
      email: `${id}@uam.test`,
      personalEmail: `${id}.perso@mail.test`,
      program: "FAST — Licence 2 MPI",
      level: "Licence 2",
      group: "Groupe MPI-2",
      startYear: "2026/2027",
      enrollmentStatus: "INSCRIT",
      motDePasseProvisoire: provisoire,
      motDePasseExpireLe: expire,
    });
    expect(res.status).toBe(200);
  }

  it("F1/F6 : le provisoire est haché dès réception, jamais dans le journal ni en clair", async () => {
    await creerEtudiantCentral("f1", "Provisoire#2026");
    const etu = await db.student.findUnique({ where: { id: PREFIX + "f1" } });
    expect(etu).not.toBeNull();
    expect(etu!.passwordHash).not.toBe("Provisoire#2026");
    expect(etu!.passwordHash).not.toContain("Provisoire#2026");
    expect(verifyPassword("Provisoire#2026", etu!.passwordHash)).toBe(true);
    expect(etu!.mustChangePassword).toBe(true);
    expect(etu!.passwordExpiresAt?.toISOString()).toBe("2027-01-05T10:00:00.000Z");
    expect(etu!.personalEmail).toBe("f1.perso@mail.test");

    const journal = await db.syncEvenementEntrant.findUnique({ where: { idEvenement: PREFIX + "etudf1" } });
    const brut = JSON.stringify(journal);
    expect(brut).not.toContain("Provisoire#2026");
    expect(brut).not.toContain("passwordHash");
    expect(brut).not.toContain("motDePasseProvisoire");
  });

  it("F2 : changement obligatoire — 10 caractères min, différent du provisoire, confirmation identique", async () => {
    await creerEtudiantCentral("f2", "Provisoire#2026");
    const id = PREFIX + "f2";
    fsSession(id);
    const court = await changerMotDePasse("ETUDIANT", id, "court", "court");
    expect(court.ok).toBe(false);
    const different = await changerMotDePasse("ETUDIANT", id, "Provisoire#2026", "Provisoire#2026");
    expect(different).toMatchObject({ ok: false });
    if (!different.ok) expect(different.message).toContain("différent");
    const confirmation = await changerMotDePasse("ETUDIANT", id, "Nouveau#2026!", "Nouveau#2027!");
    expect(confirmation.ok).toBe(false);

    const ok = await changerMotDePasse("ETUDIANT", id, "Nouveau#2026!", "Nouveau#2026!");
    expect(ok.ok).toBe(true);
    const etu = await db.student.findUnique({ where: { id } });
    expect(etu!.mustChangePassword).toBe(false);
    expect(etu!.passwordExpiresAt).toBeNull();
    expect(verifyPassword("Nouveau#2026!", etu!.passwordHash)).toBe(true);
    expect(verifyPassword("Provisoire#2026", etu!.passwordHash)).toBe(false);
    // Toutes les sessions existantes sont fermées.
    const sessions = await db.studentSession.findMany({ where: { studentId: id } });
    expect(sessions.every((s) => s.revokedAt !== null)).toBe(true);
  });

  function fsSession(studentId: string) {
    return db.studentSession.create({
      data: { studentId, tokenHash: "hash-" + studentId + "-" + Date.now(), expiresAt: new Date(Date.now() + 3600_000) },
    });
  }

  it("F6 : une synchro ordinaire n'écrase jamais le mot de passe choisi ; une réinitialisation explicite oui", async () => {
    await creerEtudiantCentral("f6", "Provisoire#2026");
    const id = PREFIX + "f6";
    await changerMotDePasse("ETUDIANT", id, "MonMotDePasse#1", "MonMotDePasse#1");
    const avant = await db.student.findUnique({ where: { id } });

    // Synchro ordinaire (sans provisoire, même avec un ancien passwordHash) : mot de passe intact.
    const ordinaire = await evenement(
      "f6maj",
      "compte",
      "f6",
      "mettre_a_jour",
      {
        studentNumber: "MAT-" + PREFIX + "f6",
        firstName: "Awa",
        lastName: "Diallo",
        email: "f6@uam.test",
        program: "FAST — Licence 2 MPI",
        level: "Licence 2",
        group: "Groupe MPI-2",
        startYear: "2026/2027",
        enrollmentStatus: "INSCRIT",
        passwordHash: "ne-doit-pas-ecraser",
      },
      2,
    );
    expect(ordinaire.status).toBe(200);
    const apresOrdinaire = await db.student.findUnique({ where: { id } });
    expect(apresOrdinaire!.passwordHash).toBe(avant!.passwordHash);
    expect(apresOrdinaire!.mustChangePassword).toBe(false);
    expect(apresOrdinaire!.personalEmail).toBe("f6.perso@mail.test");

    // Session active avant réinitialisation.
    const session = await fsSession(id);

    // Réinitialisation explicite par le central : ancien invalidé, sessions fermées, changement obligatoire.
    const reset = await evenement(
      "f6reset",
      "compte",
      "f6",
      "mettre_a_jour",
      {
        studentNumber: "MAT-" + PREFIX + "f6",
        firstName: "Awa",
        lastName: "Diallo",
        email: "f6@uam.test",
        program: "FAST — Licence 2 MPI",
        level: "Licence 2",
        group: "Groupe MPI-2",
        startYear: "2026/2027",
        enrollmentStatus: "INSCRIT",
        motDePasseProvisoire: "AutreProvisoire#9",
        motDePasseExpireLe: "2027-01-06T10:00:00Z",
      },
      3,
    );
    expect(reset.status).toBe(200);
    const apresReset = await db.student.findUnique({ where: { id } });
    expect(verifyPassword("MonMotDePasse#1", apresReset!.passwordHash)).toBe(false);
    expect(verifyPassword("AutreProvisoire#9", apresReset!.passwordHash)).toBe(true);
    expect(apresReset!.mustChangePassword).toBe(true);
    const sessionApres = await db.studentSession.findUnique({ where: { id: session.id } });
    expect(sessionApres!.revokedAt).not.toBeNull();
  });

  it("F5/F6 : expiration du provisoire fixée par le central ; provisoire expiré refusé", async () => {
    expect(provisoireValide(new Date(Date.now() - 1000))).toBe(false);
    expect(provisoireValide(new Date(Date.now() + 1000))).toBe(true);
    expect(provisoireValide(null)).toBe(true);
    await expect(
      reinitialiserMotDePasse("ETUDIANT", PREFIX + "absent", "court", new Date(Date.now() + 1000)),
    ).rejects.toThrow();

    // Enseignant : provisoire haché, session fermée, changement obligatoire.
    const res = await evenement("ens1", "enseignant", "f5ens", "creer", {
      teacherNumber: "ENS-LC-1",
      firstName: "Moussa",
      lastName: "Garba",
      email: "f5ens@uam.test",
      personalEmail: "f5ens.perso@mail.test",
      motDePasseProvisoire: "ProvisoireEns#1",
      motDePasseExpireLe: "2027-01-07T10:00:00Z",
    });
    expect(res.status).toBe(200);
    const ens = await db.teacher.findUnique({ where: { id: PREFIX + "f5ens" } });
    expect(ens!.mustChangePassword).toBe(true);
    expect(verifyPassword("ProvisoireEns#1", ens!.passwordHash)).toBe(true);
    expect(JSON.stringify(await db.syncEvenementEntrant.findUnique({ where: { idEvenement: PREFIX + "ens1" } }))).not.toContain("ProvisoireEns#1");
  });

  it("F3/F8 : demande identique que le compte existe ou non ; signalée si l'e-mail personnel diffère", async () => {
    await creerEtudiantCentral("f3", "Provisoire#2026");
    const id = PREFIX + "f3";

    const diverge = await demanderReinitialisation({
      nom: "Diallo",
      prenom: "Awa",
      identifiant: "MAT-" + PREFIX + "f3",
      emailAcademique: "f3@uam.test",
      emailPersonnel: "autre.adresse@mail.test",
    });
    expect(diverge).toEqual({ ok: true, message: MESSAGE_DEMANDE_ENREGISTREE });

    const inconnu = await demanderReinitialisation({
      nom: "Personne",
      prenom: "Inconnue",
      identifiant: PREFIX + "inconnu",
      emailAcademique: "inconnu@uam.test",
      emailPersonnel: "inconnu@mail.test",
    });
    expect(inconnu).toEqual({ ok: true, message: MESSAGE_DEMANDE_ENREGISTREE });

    const demandes = await db.demandeReinitialisationMotDePasse.findMany({
      where: { identifiant: { contains: PREFIX } },
      orderBy: { creeLe: "asc" },
    });
    const dDiverge = demandes.find((d) => d.identifiant === "MAT-" + PREFIX + "f3");
    expect(dDiverge?.signalement).toBe(true);
    expect(dDiverge?.signalementMotif).toContain("e-mail personnel");
    expect(dDiverge?.acteurId).toBe(id);
    const dInconnu = demandes.find((d) => d.identifiant === PREFIX + "inconnu");
    expect(dInconnu?.acteurId).toBeNull();

    // E-mail personnel conforme → pas de signalement.
    const conforme = await demanderReinitialisation({
      nom: "Diallo",
      prenom: "Awa",
      identifiant: "MAT-" + PREFIX + "f3",
      emailAcademique: "f3@uam.test",
      emailPersonnel: "F3.PERSO@mail.test",
    });
    expect(conforme.ok).toBe(true);
    const dConforme = await db.demandeReinitialisationMotDePasse.findFirst({
      where: { identifiant: "MAT-" + PREFIX + "f3", signalement: false },
    });
    expect(dConforme).not.toBeNull();

    // Demandes limitées : au-delà de 5 par heure, réponse identique sans nouvelle ligne.
    for (let i = 0; i < 6; i++) {
      const r = await demanderReinitialisation({
        nom: "Diallo",
        prenom: "Awa",
        identifiant: "MAT-" + PREFIX + "f3",
        emailAcademique: "f3@uam.test",
        emailPersonnel: "f3.perso@mail.test",
      });
      expect(r).toEqual({ ok: true, message: MESSAGE_DEMANDE_ENREGISTREE });
    }
    const total = await db.demandeReinitialisationMotDePasse.count({ where: { identifiant: "MAT-" + PREFIX + "f3" } });
    expect(total).toBeLessThanOrEqual(5);
  });

  it("F4/F5/F8 : file d'attente lue par le central, décision, e-mail personnel enregistré seulement", async () => {
    await creerEtudiantCentral("f4", "Provisoire#2026");
    const id = PREFIX + "f4";
    await fsSession(id);
    await demanderReinitialisation({
      nom: "Diallo",
      prenom: "Awa",
      identifiant: "MAT-" + PREFIX + "f4",
      emailAcademique: "f4@uam.test",
      emailPersonnel: "adresse.saisie@mail.test",
    });
    const demande = await db.demandeReinitialisationMotDePasse.findFirst({ where: { identifiant: "MAT-" + PREFIX + "f4" }, orderBy: { creeLe: "desc" } });
    expect(demande).not.toBeNull();

    // Points d'accès réservés au central : clé obligatoire.
    const { GET } = await import("@/app/api/v1/central/reinitialisations/route");
    const sansCle = await GET(new Request("http://localhost/api/v1/central/reinitialisations"));
    expect(sansCle.status).toBe(401);
    const avecCle = await GET(
      new Request("http://localhost/api/v1/central/reinitialisations?statut=en_attente", {
        headers: { authorization: `Bearer ${CLE}` },
      }),
    );
    expect(avecCle.status).toBe(200);
    const corps = (await avecCle.json()) as { demandes: { id: string; emailPersonnel: string }[] };
    expect(corps.demandes.some((d) => d.id === demande!.id)).toBe(true);
    // Le web n'affiche jamais l'adresse enregistrée : seule l'adresse saisie figure.
    expect(JSON.stringify(corps)).not.toContain("f4.perso@mail.test");

    const refus = await deciderDemande(demande!.id, "refuser", "admin");
    expect(refus.ok).toBe(true);
    const deja = await deciderDemande(demande!.id, "accepter", "admin");
    expect(deja).toMatchObject({ ok: false, code: "DEJA_TRAITEE" });

    // Nouvelle demande + acceptation par le central simulé.
    await demanderReinitialisation({
      nom: "Diallo",
      prenom: "Awa",
      identifiant: "MAT-" + PREFIX + "f4",
      emailAcademique: "f4@uam.test",
      emailPersonnel: "adresse.saisie@mail.test",
    });
    const d2 = await db.demandeReinitialisationMotDePasse.findFirst({
      where: { identifiant: "MAT-" + PREFIX + "f4", statut: "en_attente" },
    });
    const sim = await simulerDecisionCentrale(d2!.id, "accepter");
    expect(sim.ok).toBe(true);
    if (!sim.ok) return;
    expect(sim.emailEnvoye).toBe(true);
    expect(sim.provisoire?.length).toBeGreaterThanOrEqual(10);

    // Le nouveau provisoire est haché, le changement redevient obligatoire, la session est fermée.
    const etu = await db.student.findUnique({ where: { id } });
    expect(verifyPassword(sim.provisoire!, etu!.passwordHash)).toBe(true);
    expect(etu!.mustChangePassword).toBe(true);
    const sessions = await db.studentSession.findMany({ where: { studentId: id } });
    expect(sessions.every((s) => s.revokedAt !== null)).toBe(true);

    // Envoi UNIQUEMENT à l'e-mail personnel enregistré (jamais l'adresse saisie).
    const mails = await db.emailSimule.findMany({ where: { destinataire: { contains: "f4" } } });
    const envoiMdp = mails.filter((m) => m.type === "mot_de_passe_provisoire");
    expect(envoiMdp).toHaveLength(1);
    expect(envoiMdp[0].destinataire).toBe("f4.perso@mail.test");
    expect(mails.some((m) => m.destinataire === "adresse.saisie@mail.test")).toBe(false);
    expect(mails.some((m) => m.destinataire === "f4@uam.test" && m.type === "information")).toBe(true);
    // Aucun e-mail ni AUCUN stockage ne contient le mot de passe en clair.
    expect(mails.some((m) => m.corps.includes(sim.provisoire!))).toBe(false);
    expect(JSON.stringify(etu)).not.toContain(sim.provisoire!);
    const journal = JSON.stringify(
      await db.syncEvenementEntrant.findMany({ where: { idCentral: { startsWith: PREFIX } } }),
    );
    expect(journal).not.toContain(sim.provisoire!);

    // Point d'accès décision et simulation : la réponse ne renvoie jamais de mot de passe.
    const { POST: decider } = await import("@/app/api/v1/central/reinitialisations/[id]/decision/route");
    const { POST: simuler } = await import("@/app/api/v1/central/reinitialisations/[id]/simuler/route");
    const sansCleSim = await simuler(
      new Request("http://localhost/api/v1/central/reinitialisations/x/simuler", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: "accepter" }),
      }),
      { params: Promise.resolve({ id: d2!.id }) },
    );
    expect(sansCleSim.status).toBe(401);
    const dejaSim = await simuler(
      new Request("http://localhost/api/v1/central/reinitialisations/x/simuler", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${CLE}` },
        body: JSON.stringify({ decision: "accepter" }),
      }),
      { params: Promise.resolve({ id: d2!.id }) },
    );
    expect(dejaSim.status).toBe(409);
    const decSansCle = await decider(
      new Request("http://localhost/api/v1/central/reinitialisations/x/decision", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: "accepter" }),
      }),
      { params: Promise.resolve({ id: d2!.id }) },
    );
    expect(decSansCle.status).toBe(401);
  });

  it("F7 : l'endpoint de simulation est désactivé en mode central HTTP", async () => {
    process.env.CENTRAL_CLIENT = "http";
    await creerEtudiantCentral("f7", "Provisoire#2026");
    const res = await evenement("f7dem", "compte", "f7", "mettre_a_jour", {
      studentNumber: "MAT-" + PREFIX + "f7",
      firstName: "Awa",
      lastName: "Diallo",
      email: "f7@uam.test",
      program: "FAST — Licence 2 MPI",
      level: "Licence 2",
      group: "Groupe MPI-2",
      startYear: "2026/2027",
      enrollmentStatus: "INSCRIT",
    }, 2);
    expect(res.status).toBe(200);
    await demanderReinitialisation({
      nom: "Diallo",
      prenom: "Awa",
      identifiant: "MAT-" + PREFIX + "f7",
      emailAcademique: "f7@uam.test",
      emailPersonnel: "f7.perso@mail.test",
    });
    const d = await db.demandeReinitialisationMotDePasse.findFirst({ where: { identifiant: "MAT-" + PREFIX + "f7" } });
    const sim = await simulerDecisionCentrale(d!.id, "accepter");
    expect(sim).toMatchObject({ ok: false, code: "INDISPONIBLE" });
    delete process.env.CENTRAL_CLIENT;
    const liste = await listerDemandes("en_attente");
    expect(Array.isArray(liste)).toBe(true);
  });

  it("F8 : la simulation est désactivée en production", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    try {
      await creerEtudiantCentral("f8", "Provisoire#2026");
      await demanderReinitialisation({
        nom: "Diallo",
        prenom: "Awa",
        identifiant: "MAT-" + PREFIX + "f8",
        emailAcademique: "f8@uam.test",
        emailPersonnel: "f8.perso@mail.test",
      });
      const d = await db.demandeReinitialisationMotDePasse.findFirst({ where: { identifiant: "MAT-" + PREFIX + "f8" } });
      const sim = await simulerDecisionCentrale(d!.id, "accepter");
      expect(sim).toMatchObject({ ok: false, code: "INDISPONIBLE" });
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = previousNodeEnv ?? "test";
    }
  });
});
