/**
 * Jeu de démonstration UNIVERSITE_LMD (UAM/FAST) — DONNÉES FICTIVES.
 * Marqué « démonstration » : ne jamais l'insérer dans une base de production.
 * Lancé uniquement si PROFIL_ETABLISSEMENT=UNIVERSITE_LMD (voir seed.mjs).
 *
 * Idempotent : purge ses propres lignes (étudiants profilDonnees=UNIVERSITE_LMD,
 * cours et annonces du jeu UAM, campagnes) puis recrée tout le jeu.
 * Dates RELATIVES à la date du jour sauf l'ancrage du semestre (sem. 1 =
 * lundi 28/09/2026, sem. 12 = 14–19/12/2026, sem. 17 = vacances).
 *
 * Comptes de démonstration (mot de passe SchoolApp2026) :
 *   2403101 Aminata Diop      — L2 MPI, scénario principal, choix OUVERT
 *   2403102 Oumarou Seyni     — L2 MPI, classement VALIDÉ
 *   2403103 Mariama Boubacar  — L2 MPI, campagne CLÔTURÉE
 *   2403104 Salamatou Idrissa — L1 MPI, NON CONCERNÉE (sans historique)
 */
import { randomBytes, scryptSync } from "node:crypto";

function hashPassword(p) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(p, salt, 64).toString("hex")}`;
}

const DAY = 86_400_000;
const YEAR = "2026/2027";
const OLD_YEAR = "2025/2026";
const PASSWORD = "SchoolApp2026";

export async function seedUAM(db) {
  const now = new Date();
  const J = (n) => new Date(now.getTime() + n * DAY);
  const fr = (d) =>
    `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  const datePasse = (n, h = 9, m = 0) => {
    const d = J(-n);
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
    d.setUTCHours(h, m, 0, 0);
    return d;
  };
  const dateFuture = (n, h = 10, m = 0) => {
    const d = J(n);
    let garde = 0;
    while ((d.getUTCDay() === 0 || d.getUTCDay() === 6) && garde < 7) {
      d.setUTCDate(d.getUTCDate() + 1);
      garde++;
    }
    d.setUTCHours(h, m, 0, 0);
    return d;
  };

  /* Purge ciblée du jeu UAM (idempotent) */
  const codesS3 = ["MAT3011", "MAT3012", "MAT3013", "CHM3011", "PHY3011", "INF302", "ANG301", "STA3011"];
  const codesOld = ["MAT101", "CHM101", "PHY101", "INF101", "STA101", "ANG101"];
  const tousCodes = [...codesS3, ...codesOld];

  const anciensEtudiants = await db.student.findMany({
    where: { profilDonnees: "UNIVERSITE_LMD" },
    select: { id: true },
  });
  const ids = anciensEtudiants.map((x) => x.id);
  if (ids.length) {
    await db.documentDownload.deleteMany({ where: { studentId: { in: ids } } });
    await db.auditJustificatif.deleteMany({ where: { studentId: { in: ids } } });
    await db.grade.deleteMany({ where: { studentId: { in: ids } } });
    await db.notification.deleteMany({ where: { studentId: { in: ids } } });
    await db.documentRequest.deleteMany({ where: { studentId: { in: ids } } });
    await db.convocation.deleteMany({ where: { studentId: { in: ids } } });
    await db.sanction.deleteMany({ where: { studentId: { in: ids } } });
    await db.absence.deleteMany({ where: { studentId: { in: ids } } });
    await db.compteurAbsence.deleteMany({ where: { studentId: { in: ids } } });
    await db.announcementRead.deleteMany({ where: { studentId: { in: ids } } });
  }
  const titresAnnonces = [
    "Calendrier des examens du semestre 3 — session normale",
    "Dépôt des justificatifs d'absence : délai de 72 heures",
    "Inscriptions pédagogiques du semestre 4 ouvertes en janvier",
    "Dossiers de bourse (ANAB) : pièces à fournir",
    "Fermeture exceptionnelle du secrétariat de la FAST",
    "Les notes de contrôle continu sont publiées au fur et à mesure",
    "Calendrier des examens du semestre 1 — session normale",
  ];
  const annoncesAnciennes = await db.announcement.findMany({
    where: { title: { in: titresAnnonces } },
    select: { id: true },
  });
  if (annoncesAnciennes.length) {
    await db.announcementRead.deleteMany({
      where: { announcementId: { in: annoncesAnciennes.map((a) => a.id) } },
    });
  }
  await db.announcement.deleteMany({ where: { title: { in: titresAnnonces } } });
  await db.classementValide.deleteMany();
  await db.filiere.deleteMany();
  await db.campagne.deleteMany();
  await db.grade.deleteMany({ where: { course: { code: { in: tousCodes } } } });
  await db.scheduleSlot.deleteMany({ where: { course: { code: { in: tousCodes } } } });
  await db.resource.deleteMany({ where: { course: { code: { in: tousCodes } } } });
  await db.course.deleteMany({ where: { code: { in: tousCodes } } });
  if (ids.length) await db.student.deleteMany({ where: { id: { in: ids } } });

  /* A. COMPTES DE DÉMONSTRATION (4) */
  const comptes = [
    { studentNumber: "2403101", firstName: "Aminata", lastName: "Diop", email: "aminata.diop@uam.edu.ne", program: "FAST — Licence 2 MPI", level: "Licence 2", group: "Groupe MPI-2", startYear: "2024" },
    { studentNumber: "2403102", firstName: "Oumarou", lastName: "Seyni", email: "oumarou.seyni@uam.test", program: "FAST — Licence 2 MPI", level: "Licence 2", group: "Groupe MPI-2", startYear: "2024" },
    { studentNumber: "2403103", firstName: "Mariama", lastName: "Boubacar", email: "mariama.boubacar@uam.test", program: "FAST — Licence 2 MPI", level: "Licence 2", group: "Groupe MPI-2", startYear: "2024" },
    { studentNumber: "2403104", firstName: "Salamatou", lastName: "Idrissa", email: "salamatou.idrissa@uam.test", program: "FAST — Licence 1 MPI", level: "Licence 1", group: "Groupe MPI-1", startYear: "2025" },
  ];
  const etu = {};
  for (const c of comptes) {
    etu[c.studentNumber] = await db.student.create({
      data: { ...c, passwordHash: hashPassword(PASSWORD), enrollmentStatus: "INSCRIT", profilDonnees: "UNIVERSITE_LMD" },
    });
  }
  const principal = etu["2403101"];

  /* Groupe MPI-2 existant (8 étudiants) pour les écrans enseignant */
  const groupeMPI2 = [
    { studentNumber: "ETU2400001", firstName: "Aminata", lastName: "Hamid Garba" },
    { studentNumber: "ETU2400002", firstName: "Mariamou", lastName: "Bâchir Souleymane" },
    { studentNumber: "ETU2400003", firstName: "Abdou Razack", lastName: "Maïga" },
    { studentNumber: "ETU2400004", firstName: "Fatimata Zahra", lastName: "Alzouma Garba" },
    { studentNumber: "ETU2400005", firstName: "Issoufou", lastName: "Hamidou Garba Souleymane" },
    { studentNumber: "ETU2400006", firstName: "Aminatou Ramatou", lastName: "Diop" },
    { studentNumber: "ETU2400007", firstName: "Segga", lastName: "Ousseini Abdoulaye" },
    { studentNumber: "ETU2400008", firstName: "Rahila", lastName: "Garba Chatta" },
  ];
  for (const demo of groupeMPI2) {
    await db.student.create({
      data: {
        studentNumber: demo.studentNumber, firstName: demo.firstName, lastName: demo.lastName,
        email: demo.studentNumber === "ETU2400001" ? "aminata.diop@uam.edu.ne" : `${demo.studentNumber.toLowerCase()}@uam.test`,
        passwordHash: hashPassword(PASSWORD), program: "FAST — Licence 2 MPI", level: "Licence 2",
        group: "Groupe MPI-2", enrollmentStatus: "INSCRIT", startYear: "2024", profilDonnees: "UNIVERSITE_LMD",
      },
    });
  }
  await db.student.create({
    data: { studentNumber: "ETU2400009", firstName: "Ibrahim", lastName: "Issoufou",
      email: "ibrahim.issoufou@uam.test", passwordHash: hashPassword(PASSWORD),
      program: "FAST — Licence 2 MPI", level: "Licence 2", group: "Groupe MPI-2B",
      enrollmentStatus: "INSCRIT", startYear: "2024", profilDonnees: "UNIVERSITE_LMD" },
  });

  /* E. NOTES : 6 modules = 30 crédits (2+2+1+5+6+6+4+4 -> 8 ECUE) */
  const C = (code, title, credits, desc, semester = "S3", year = YEAR) =>
    db.course.create({ data: { code, title, teacher: "Équipe pédagogique", credits, semester, year, description: desc || title } });
  const mat1 = await C("MAT3011", "Suites et séries", 2, "Limites, séries numériques.");
  const mat2 = await C("MAT3012", "Intégrales généralisées", 2, "Intégrales multiples.");
  const mat3 = await C("MAT3013", "Séries de fonctions", 1, "Convergence uniforme.");
  const chm = await C("CHM3011", "Chimie organique", 5, "Liaisons et mécanismes.");
  const phy = await C("PHY3011", "Mécanique du point", 6, "Cinématique et dynamique.");
  const inf = await C("INF302", "Algorithmique et programmation", 6, "Algorithmique, structures de données.");
  const ang = await C("ANG301", "Anglais scientifique", 4, "Lecture et rédaction scientifique.");
  const sta = await C("STA3011", "Statistiques descriptives", 4, "Statistiques descriptives et probabilités.");
  const enseignantsCours = {
    MAT3011: "Pr. Souley", MAT3012: "Dr. Amadou", MAT3013: "Dr. Amadou",
    CHM3011: "Pr. Abdoulaye", PHY3011: "Pr. Hamani", INF302: "Dr. Maïga",
    STA3011: "Dr. Soumana", ANG301: "Mme Barry",
  };
  for (const [code, teacher] of Object.entries(enseignantsCours)) {
    await db.course.update({ where: { code }, data: { teacher } });
  }
  const vieuxCours = {};
  const coursL1 = [
    ["MAT101", "Mathématiques 1", 5], ["CHM101", "Chimie 1", 5],
    ["PHY101", "Physique 1", 6], ["INF101", "Informatique 1", 6],
    ["STA101", "Statistiques 1", 4], ["ANG101", "Anglais 1", 4],
  ];
  for (const [code, title, credits] of coursL1) {
    vieuxCours[code] = await C(code, title, credits, `${title} — Licence 1 (MPI).`, "S1", OLD_YEAR);
  }

  const datePublication = datePasse(10, 10);
  const cursusS3 = [
    { cours: mat1, credits: 2, coefficient: 2 }, { cours: mat2, credits: 2, coefficient: 1 },
    { cours: mat3, credits: 1, coefficient: 1 }, { cours: chm, credits: 5, coefficient: 1 },
    { cours: phy, credits: 6, coefficient: 3 }, { cours: inf, credits: 6, coefficient: 3 },
    { cours: ang, credits: 4, coefficient: 1 }, { cours: sta, credits: 4, coefficient: 1 },
  ];
  const notesSelon = {
    "2403101": {
      MAT3011: { cc: 16, tp: 16, value: 16 }, MAT3012: { cc: 12, tp: 12, value: 12 },
      MAT3013: { cc: 8, tp: 8, value: 8 }, CHM3011: { cc: null, tp: null, value: null, def: true },
      PHY3011: { cc: 11, tp: 12, value: 10.5 }, INF302: { cc: 14, tp: 15, value: 16 },
      ANG301: { cc: 13, tp: null, value: 14 }, STA3011: { cc: null, tp: null, value: null, enCours: true },
    },
    "2403102": {
      MAT3011: { cc: 15, tp: 15, value: 15 }, MAT3012: { cc: 14, tp: 14, value: 14 },
      MAT3013: { cc: 13, tp: 13, value: 13 }, CHM3011: { cc: 12, tp: 12, value: 12 },
      PHY3011: { cc: 13, tp: 13, value: 12 }, INF302: { cc: 14, tp: 14, value: 14 },
      ANG301: { cc: 13, tp: null, value: 13 }, STA3011: { cc: 12, tp: null, value: 12 },
    },
    "2403103": {
      MAT3011: { cc: 13, tp: 13, value: 13 }, MAT3012: { cc: 12, tp: 12, value: 12 },
      MAT3013: { cc: 11, tp: 11, value: 11 }, CHM3011: { cc: 12, tp: 12, value: 12 },
      PHY3011: { cc: 12, tp: 12, value: 11 }, INF302: { cc: 13, tp: 13, value: 13 },
      ANG301: { cc: 12, tp: null, value: 12 }, STA3011: { cc: 11, tp: null, value: 11 },
    },
    "2403104": {
      MAT3011: { cc: 12, tp: 12, value: 12 }, MAT3012: { cc: 11, tp: 11, value: 11 },
      MAT3013: { cc: 12, tp: 12, value: 12 }, CHM3011: { cc: 11, tp: 11, value: 11 },
      PHY3011: { cc: 12, tp: 12, value: 12 }, INF302: { cc: 13, tp: 13, value: 13 },
      ANG301: { cc: 12, tp: null, value: 12 }, STA3011: { cc: 12, tp: null, value: 12 },
    },
  };
  for (const [num, notes] of Object.entries(notesSelon)) {
    const st = etu[num];
    for (const { cours, credits, coefficient } of cursusS3) {
      const n = notes[cours.code];
      await db.grade.create({
        data: {
          studentId: st.id, courseId: cours.id, cc: n.cc, tp: n.tp, value: n.value,
          coefficient, credits, semester: "S3", year: YEAR, publishedAt: datePublication,
          statutDefaillance: n.def ? "DEFAILLANT" : "NORMAL",
          motifDefaillance: n.def ? "Absence à l'examen" : null,
          sourceDefaillance: n.def ? "EXAMEN_ABSENT" : null,
        },
      });
    }
  }

  /* F. HISTORIQUE : Licence 1 (MPI) 2025/2026 (sauf 2403104) */
  const cursusL1 = [
    { code: "MAT101", credits: 5 }, { code: "CHM101", credits: 5 },
    { code: "PHY101", credits: 6 }, { code: "INF101", credits: 6 },
    { code: "STA101", credits: 4 }, { code: "ANG101", credits: 4 },
  ];
  const notesS1 = { MAT101: 11.5, CHM101: 12, PHY101: 12, INF101: 12, STA101: 11.5, ANG101: 12 };
  const notesS2 = { MAT101: 12, CHM101: 12, PHY101: 13, INF101: 13, STA101: 12, ANG101: 12 };
  for (const num of ["2403101", "2403102", "2403103"]) {
    const st = etu[num];
    for (const { code, credits } of cursusL1) {
      for (const [semestre, notes, datePub] of [
        ["S1", notesS1, new Date(Date.UTC(2026, 1, 10, 10))],
        ["S2", notesS2, new Date(Date.UTC(2026, 5, 15, 10))],
      ]) {
        await db.grade.create({
          data: { studentId: st.id, courseId: vieuxCours[code].id, cc: null, tp: null,
            value: notes[code], coefficient: credits, credits, semester: semestre,
            year: OLD_YEAR, publishedAt: datePub, statutDefaillance: "NORMAL" },
        });
      }
    }
  }

  /* B. EMPLOI DU TEMPS : 17 semaines */
  const SEMESTER_START_UTC = Date.UTC(2026, 8, 28);
  const dateCreneau = (week, day, start) => {
    const [h, m] = start.split(":").map(Number);
    const d = new Date(SEMESTER_START_UTC + (week - 1) * 7 * DAY + (day - 1) * DAY);
    d.setUTCHours(h, m, 0, 0);
    return d;
  };
  const semaineCouranteBrute =
    Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - SEMESTER_START_UTC) / (7 * DAY)) + 1;
  const W = Math.min(14, Math.max(2, semaineCouranteBrute));

  const semaineType = [
    { day: 1, start: "08:00", end: "10:00", code: "MAT3011", kind: "CM", room: "Amphi A", teacher: "Pr. Souley" },
    { day: 1, start: "10:15", end: "12:15", code: "PHY3011", kind: "CM", room: "Amphi B", teacher: "Pr. Hamani" },
    { day: 1, start: "15:00", end: "17:00", code: "STA3011", kind: "TD", room: "Salle TD 3", teacher: "Dr. Soumana" },
    { day: 2, start: "08:00", end: "10:00", code: "MAT3013", kind: "TD", room: "Salle TD 3", teacher: "Dr. Amadou" },
    { day: 2, start: "10:15", end: "12:15", code: "INF302", kind: "TP", room: "Salle informatique 1", teacher: "Dr. Maïga" },
    { day: 3, start: "08:00", end: "10:00", code: "CHM3011", kind: "CM", room: "Amphi A", teacher: "Pr. Abdoulaye" },
    { day: 3, start: "15:00", end: "17:00", code: "PHY3011", kind: "TD", room: "Salle TD 2", teacher: "Dr. Amadou" },
    { day: 4, start: "08:00", end: "10:00", code: "STA3011", kind: "CM", room: "Amphi B", teacher: "Dr. Soumana" },
    { day: 4, start: "10:15", end: "12:15", code: "ANG301", kind: "TD", room: "Salle L2", teacher: "Mme Barry" },
    { day: 5, start: "08:00", end: "11:00", code: "CHM3011", kind: "TP", room: "Laboratoire de chimie", teacher: "Dr. Harouna" },
    { day: 5, start: "15:00", end: "17:00", code: "MAT3012", kind: "TD", room: "Salle TD 3", teacher: "Dr. Amadou" },
  ];
  const examens = [
    { week: W - 2, day: 5, start: "14:00", end: "16:00", code: "CHM3011", kind: "EXAMEN", room: "Amphi A", teacher: "Pr. Abdoulaye" },
    { week: 15, day: 1, start: "08:00", end: "10:00", code: "MAT3011", kind: "EXAMEN", room: "Amphi A", teacher: "Pr. Souley" },
    { week: 15, day: 2, start: "08:00", end: "10:00", code: "PHY3011", kind: "EXAMEN", room: "Amphi B", teacher: "Pr. Hamani" },
    { week: 15, day: 3, start: "08:00", end: "10:00", code: "STA3011", kind: "EXAMEN", room: "Amphi A", teacher: "Dr. Soumana" },
    { week: 16, day: 1, start: "08:00", end: "10:00", code: "INF302", kind: "EXAMEN", room: "Amphi A", teacher: "Dr. Maïga" },
    { week: 16, day: 2, start: "08:00", end: "10:00", code: "ANG301", kind: "EXAMEN", room: "Salle L2", teacher: "Mme Barry" },
  ];
  const coursParCode = { MAT3011: mat1, MAT3012: mat2, MAT3013: mat3, CHM3011: chm, PHY3011: phy, INF302: inf, ANG301: ang, STA3011: sta };
  const groupesTimetable = ["Groupe MPI-1", "Groupe MPI-2", "Groupe MPI-2B"];
  const slotsData = [];
  for (const group of groupesTimetable) {
    for (let week = 1; week <= 14; week++) {
      for (const s of semaineType) {
        const estModifiee = week === 12 && s.day === 3 && s.code === "PHY3011" && s.kind === "TD";
        const estAnnulee = week === 12 && s.day === 4 && s.code === "STA3011" && s.kind === "CM";
        slotsData.push({
          courseId: coursParCode[s.code].id, week, day: s.day, start: s.start, end: s.end,
          kind: s.kind, room: estModifiee ? "Salle TD 4" : s.room, teacher: s.teacher,
          group, semester: "S3", year: YEAR, cancelled: estAnnulee, modified: estModifiee,
          oldRoom: estModifiee ? "Salle TD 2" : null, oldDay: null, oldStart: null, oldEnd: null, oldKind: null,
        });
      }
    }
    for (const e of examens) {
      slotsData.push({
        courseId: coursParCode[e.code].id, week: e.week, day: e.day, start: e.start, end: e.end,
        kind: e.kind, room: e.room, teacher: e.teacher, group, semester: "S3", year: YEAR,
        cancelled: false, modified: false,
      });
    }
  }
  await db.scheduleSlot.createMany({ data: slotsData });

  /* C. ABSENCES + compteurs précalculés */
  const codeModule = (ecueCode) => {
    const m = /^([A-Z]+)(\d{3})/.exec(ecueCode);
    return m ? `${m[1]}${m[2]}` : ecueCode;
  };
  const creerAbsence = async (studentId, a) =>
    db.absence.create({
      data: {
        studentId, courseCode: a.ecueCode, ecueCode: a.ecueCode, modalite: a.modalite,
        statutLmd: a.statut, enregistreeLe: a.enregistreeLe, justificatifCode: a.justificatifCode ?? null,
        date: a.date, start: a.start, end: a.end, kind: a.modalite,
        justified: a.statut === "JUSTIFIEE", pending: a.statut === "EN_ATTENTE", reason: a.reason ?? null,
      },
    });
  const creerCompteur = (studentId, c) =>
    db.compteurAbsence.create({
      data: {
        studentId, ecueCode: c.ecueCode, codeModule: codeModule(c.ecueCode), modalite: c.modalite,
        tolerance: c.tolerance, nonJustifiees: c.nonJustifiees ?? 0, comptees: c.comptees ?? 0,
        enAttente: c.enAttente ?? 0, justifiees: c.justifiees ?? 0, refusees: c.refusees ?? 0,
        consequence: c.consequence ?? null, defaillant: c.defaillant ?? false,
        bloqueValidationMatiere: c.bloqueValidationMatiere ?? false, bloqueModule: c.bloqueModule ?? false,
        bloqueCompensation: c.bloqueCompensation ?? false, echeanceJustif: c.echeanceJustif ?? null,
        delaiDepasse: c.delaiDepasse ?? false, niveau: c.niveau ?? "VERT",
      },
    });

  const dMatA = dateCreneau(W - 3, 5, "15:00");
  const dMatB = dateCreneau(W - 2, 5, "15:00");
  const dMatC = dateCreneau(W - 1, 5, "15:00");
  const dPhy = dateCreneau(W - 1, 3, "15:00");
  const dInf = dateCreneau(W - 1, 2, "10:15");
  const dChmExam = dateCreneau(W - 2, 5, "14:00");
  const dSta = dateCreneau(W, 1, "15:00");
  const enregMatC = dateCreneau(W, 1, "09:00");
  const echeanceMatA = new Date(dMatA.getTime() + 72 * 3600_000);
  const echeanceInf = new Date(dInf.getTime() + 72 * 3600_000);
  const echeanceSta = new Date(dSta.getTime() + 72 * 3600_000);

  for (const [date, enreg] of [[dMatA, dMatA], [dMatB, dMatB], [dMatC, enregMatC]]) {
    await creerAbsence(principal.id, { ecueCode: "MAT3012", modalite: "TD", statut: "NON_JUSTIFIEE", date, start: "15:00", end: "17:00", enregistreeLe: enreg });
  }
  const absPhy = await creerAbsence(principal.id, { ecueCode: "PHY3011", modalite: "TD", statut: "JUSTIFIEE", date: dPhy, start: "15:00", end: "17:00", enregistreeLe: dPhy, justificatifCode: "CERTIFICAT_MEDICAL", reason: "Maladie (certificat médical) — justificatif accepté." });
  await db.auditJustificatif.createMany({
    data: [
      { absenceId: absPhy.id, studentId: principal.id, action: "DEPOT", ancienStatut: "NON_JUSTIFIEE", nouveauStatut: "EN_ATTENTE", motif: "Maladie (certificat médical)", par: "étudiant", creeLe: new Date(dPhy.getTime() + 3 * 3600_000) },
      { absenceId: absPhy.id, studentId: principal.id, action: "ACCEPTE", ancienStatut: "EN_ATTENTE", nouveauStatut: "JUSTIFIEE", motif: null, par: "scolarité", creeLe: datePasse(5, 10) },
    ],
  });
  await creerAbsence(principal.id, { ecueCode: "INF302", modalite: "TP", statut: "NON_JUSTIFIEE", date: dInf, start: "10:15", end: "12:15", enregistreeLe: dInf });
  await creerAbsence(principal.id, { ecueCode: "CHM3011", modalite: "EXAMEN", statut: "NON_JUSTIFIEE", date: dChmExam, start: "14:00", end: "16:00", enregistreeLe: dChmExam });
  const absSta = await creerAbsence(principal.id, { ecueCode: "STA3011", modalite: "TD", statut: "EN_ATTENTE", date: dSta, start: "15:00", end: "17:00", enregistreeLe: dSta, justificatifCode: "CERTIFICAT_MEDICAL", reason: "Maladie (certificat médical)" });
  await db.auditJustificatif.create({ data: { absenceId: absSta.id, studentId: principal.id, action: "DEPOT", ancienStatut: "NON_JUSTIFIEE", nouveauStatut: "EN_ATTENTE", motif: "Maladie (certificat médical)", par: "étudiant", creeLe: new Date(dSta.getTime() + 2 * 3600_000) } });

  await db.compteurAbsence.createMany({
    data: [
      { studentId: principal.id, ecueCode: "MAT3012", codeModule: "MAT301", modalite: "TD", tolerance: 3, nonJustifiees: 3, comptees: 3, echeanceJustif: new Date(enregMatC.getTime() + 72 * 3600_000), delaiDepasse: false, niveau: "ORANGE" },
      { studentId: principal.id, ecueCode: "PHY3011", codeModule: "PHY301", modalite: "TD", tolerance: 2, justifiees: 1, niveau: "VERT" },
      { studentId: principal.id, ecueCode: "INF302", codeModule: "INF302", modalite: "TP", tolerance: 0, nonJustifiees: 1, comptees: 1, consequence: "NOTE_ZERO_SEANCE", echeanceJustif: echeanceInf, delaiDepasse: true, niveau: "ROUGE" },
      { studentId: principal.id, ecueCode: "CHM3011", codeModule: "CHM301", modalite: "EXAMEN", tolerance: 0, nonJustifiees: 1, comptees: 1, consequence: "DEF", defaillant: true, bloqueValidationMatiere: true, bloqueModule: true, bloqueCompensation: true, niveau: "ROUGE" },
      { studentId: principal.id, ecueCode: "STA3011", codeModule: "STA301", modalite: "TD", tolerance: 2, enAttente: 1, echeanceJustif: echeanceSta, niveau: "VERT" },
    ],
  });

  // Absences des 3 autres comptes.
  await creerAbsence(etu["2403102"].id, { ecueCode: "ANG301", modalite: "TD", statut: "JUSTIFIEE", date: dateCreneau(W - 1, 4, "10:15"), start: "10:15", end: "12:15", enregistreeLe: dateCreneau(W - 1, 4, "10:15"), justificatifCode: "CONVOCATION_OFFICIELLE", reason: "Convocation officielle — justificatif accepté." });
  await creerCompteur(etu["2403102"].id, { ecueCode: "ANG301", modalite: "TD", tolerance: 2, justifiees: 1, niveau: "VERT" });
  await creerAbsence(etu["2403103"].id, { ecueCode: "STA3011", modalite: "TD", statut: "EN_ATTENTE", date: dSta, start: "15:00", end: "17:00", enregistreeLe: dSta, justificatifCode: "CERTIFICAT_MEDICAL", reason: "Maladie (certificat médical)" });
  await creerCompteur(etu["2403103"].id, { ecueCode: "STA3011", modalite: "TD", tolerance: 2, enAttente: 1, echeanceJustif: echeanceSta, niveau: "VERT" });
  await creerAbsence(etu["2403104"].id, { ecueCode: "ANG301", modalite: "TD", statut: "JUSTIFIEE", date: dateCreneau(W - 1, 4, "10:15"), start: "10:15", end: "12:15", enregistreeLe: dateCreneau(W - 1, 4, "10:15"), justificatifCode: "CERTIFICAT_MEDICAL", reason: "Maladie (certificat médical) — justificatif accepté." });
  await creerCompteur(etu["2403104"].id, { ecueCode: "ANG301", modalite: "TD", tolerance: 2, justifiees: 1, niveau: "VERT" });

  /* D. SANCTIONS & CONVOCATIONS */
  await db.sanction.createMany({
    data: [
      { studentId: principal.id, date: datePasse(6, 10), motif: "Absence non justifiée — TP Algorithmique et programmation (INF-302)", reference: "SAN-2026-001", decision: "Note 0/20 à la séance de TP", status: "Active", detailedMotif: `Absence non justifiée en TP d'Algorithmique et programmation (INF-302) le ${fr(dInf)} (tolérance 0). Conséquence : note 0/20 à la séance de TP.`, startDate: dInf, appealDelay: "Recours auprès de la scolarité de la FAST sous 15 jours." },
      { studentId: principal.id, date: datePasse(9, 10), motif: "Absence à l'examen — Chimie organique (CHM-301)", reference: "SAN-2026-002", decision: "Défaillant (DEF)", status: "Active", detailedMotif: `Absence non justifiée à l'examen de session normale de Chimie organique (CHM-301) le ${fr(dChmExam)}. Défaillance prononcée : rattrapage obligatoire, compensation bloquée.`, startDate: dChmExam, appealDelay: "Recours auprès de la scolarité de la FAST sous 15 jours." },
      { studentId: etu["2403103"].id, date: datePasse(16, 10), motif: "Retard répété aux séances de TD", reference: "SAN-2026-003", decision: "Avertissement", status: "Active", detailedMotif: "Avertissement écrit de la scolarité de la FAST après plusieurs retards signalés en TD.", startDate: datePasse(16, 10), appealDelay: "Recours auprès de la scolarité de la FAST sous 15 jours." },
    ],
  });

  const convDateEntretien = dateFuture(3, 10, 0);
  const convDeadlineEntretien = new Date(convDateEntretien);
  convDeadlineEntretien.setUTCDate(convDeadlineEntretien.getUTCDate() - 3);
  await db.convocation.createMany({
    data: [
      { studentId: principal.id, date: convDateEntretien, location: "Scolarité FAST", object: "Entretien d'assiduité", reference: "CONV-2026-001", status: "Programmée", origin: "Absences non justifiées et défaillance (CHM-301, INF-302, MAT-301)", convenedBy: "Scolarité FAST", notifiedAt: datePasse(2, 9), deadline: convDeadlineEntretien, autoFromAbsences: false },
      { studentId: principal.id, date: datePasse(8, 9), location: "Scolarité FAST", object: "Justification d'absence", reference: "CONV-2026-002", status: "Effectuée", origin: "Dépôt d'un justificatif d'absence", convenedBy: "Scolarité FAST", notifiedAt: datePasse(11, 9), deadline: datePasse(9, 9), autoFromAbsences: false },
      { studentId: etu["2403102"].id, date: datePasse(9, 10), location: "Scolarité FAST", object: "Justification d'absence", reference: "CONV-2026-003", status: "Effectuée", origin: "Dépôt d'un justificatif d'absence", convenedBy: "Scolarité FAST", notifiedAt: datePasse(12, 9), deadline: datePasse(10, 9), autoFromAbsences: false },
      { studentId: etu["2403103"].id, date: dateFuture(4, 11, 0), location: "Scolarité FAST", object: "Entretien d'assiduité", reference: "CONV-2026-004", status: "Programmée", origin: "Suivi de l'assiduité en TD", convenedBy: "Scolarité FAST", notifiedAt: datePasse(1, 9), deadline: dateFuture(1, 16, 0), autoFromAbsences: false },
      { studentId: etu["2403104"].id, date: dateFuture(6, 10, 0), location: "Scolarité FAST", object: "Entretien d'assiduité", reference: "CONV-2026-005", status: "Programmée", origin: "Suivi de l'assiduité en TD", convenedBy: "Scolarité FAST", notifiedAt: datePasse(1, 9), deadline: dateFuture(3, 16, 0), autoFromAbsences: false },
    ],
  });

  /* Documents : 6 pour 2403101 (2 en attente, 1 refusée, 3 délivrées) */
  const creerDoc = (studentId, d) =>
    db.documentRequest.create({
      data: {
        studentId, reference: d.reference, type: d.type, period: d.period,
        academicYear: d.academicYear ?? YEAR, scope: d.scope ?? null, semesterCode: d.semesterCode ?? null,
        stageStart: d.stageStart ?? null, stageEnd: d.stageEnd ?? null, status: d.status,
        reason: d.reason ?? null, serialNumber: d.serialNumber ?? null, createdAt: d.createdAt,
        processedAt: d.processedAt ?? null, deliveredAt: d.deliveredAt ?? null,
      },
    });
  await creerDoc(principal.id, { reference: "DOC-UAM-2026-101", type: "ATTESTATION_INSCRIPTION", period: `${YEAR} • Semestre 3`, status: "EN_ATTENTE", createdAt: datePasse(1, 9) });
  await creerDoc(principal.id, { reference: "DOC-UAM-2026-102", type: "ATTESTATION_SCOLARITE", period: YEAR, status: "EN_ATTENTE", createdAt: datePasse(2, 11) });
  await creerDoc(principal.id, { reference: "DOC-UAM-2026-103", type: "CONVENTION_STAGE", period: YEAR, stageStart: dateFuture(30, 8), stageEnd: dateFuture(62, 8), status: "REFUSEE", reason: "Convention incomplète : signature de l'entreprise et dates de stage manquantes.", createdAt: datePasse(9, 9), processedAt: datePasse(8, 10) });
  await creerDoc(principal.id, { reference: "DOC-UAM-2026-104", type: "RELEVE_NOTES", period: `${YEAR} • Semestre 3`, scope: "SEMESTRE", semesterCode: "S3", status: "DISPONIBLE", serialNumber: "SA-2026-UAM-201", createdAt: datePasse(11, 9), processedAt: datePasse(10, 10), deliveredAt: datePasse(10, 10) });
  await creerDoc(principal.id, { reference: "DOC-UAM-2026-105", type: "ATTESTATION_INSCRIPTION", period: YEAR, status: "DISPONIBLE", serialNumber: "SA-2026-UAM-202", createdAt: datePasse(16, 9), processedAt: datePasse(15, 10), deliveredAt: datePasse(15, 10) });
  await creerDoc(principal.id, { reference: "DOC-UAM-2026-106", type: "RELEVE_NOTES", period: `${OLD_YEAR} • Semestre 2`, academicYear: OLD_YEAR, scope: "SEMESTRE", semesterCode: "S2", status: "DISPONIBLE", serialNumber: "SA-2025-UAM-118", createdAt: datePasse(26, 9), processedAt: datePasse(25, 10), deliveredAt: datePasse(25, 10) });
  await creerDoc(etu["2403102"].id, { reference: "DOC-UAM-2026-201", type: "ATTESTATION_INSCRIPTION", period: YEAR, status: "DISPONIBLE", serialNumber: "SA-2026-UAM-211", createdAt: datePasse(14, 9), processedAt: datePasse(13, 10), deliveredAt: datePasse(13, 10) });
  await creerDoc(etu["2403102"].id, { reference: "DOC-UAM-2026-202", type: "RELEVE_NOTES", period: `${YEAR} • Semestre 3`, scope: "SEMESTRE", semesterCode: "S3", status: "EN_ATTENTE", createdAt: datePasse(1, 10) });
  await creerDoc(etu["2403103"].id, { reference: "DOC-UAM-2026-301", type: "ATTESTATION_SCOLARITE", period: YEAR, status: "DISPONIBLE", serialNumber: "SA-2026-UAM-221", createdAt: datePasse(18, 9), processedAt: datePasse(17, 10), deliveredAt: datePasse(17, 10) });
  await creerDoc(etu["2403103"].id, { reference: "DOC-UAM-2026-302", type: "ATTESTATION_INSCRIPTION", period: YEAR, status: "EN_ATTENTE", createdAt: datePasse(2, 9) });
  await creerDoc(etu["2403104"].id, { reference: "DOC-UAM-2026-401", type: "ATTESTATION_INSCRIPTION", period: YEAR, status: "DISPONIBLE", serialNumber: "SA-2026-UAM-231", createdAt: datePasse(20, 9), processedAt: datePasse(19, 10), deliveredAt: datePasse(19, 10) });
  await creerDoc(etu["2403104"].id, { reference: "DOC-UAM-2026-402", type: "ATTESTATION_SCOLARITE", period: YEAR, status: "EN_ATTENTE", createdAt: datePasse(3, 9) });

  /* A. CHOIX DE PARCOURS : campagne ouverte + campagne clôturée */
  const nomsFilieres = [
    "Mathématiques, Physique et Informatique (MPI)",
    "Mathématiques et Informatique (MI)",
    "Physique et Chimie (PC)",
    "Sciences de la Vie et de la Terre (SVT)",
  ];
  const campagneOuverte = await db.campagne.create({
    data: { ouvertureLe: datePasse(10, 8), clotureLe: dateFuture(7, 23, 59), niveauxConcernes: "Licence 2",
      filieres: { create: nomsFilieres.map((nom, i) => ({ nom, position: i + 1 })) } },
    include: { filieres: { orderBy: { position: "asc" } } },
  });
  const campagneClose = await db.campagne.create({
    data: { ouvertureLe: datePasse(40, 8), clotureLe: datePasse(10, 23, 59), niveauxConcernes: "Licence 2",
      filieres: { create: nomsFilieres.map((nom, i) => ({ nom, position: i + 1 })) } },
    include: { filieres: { orderBy: { position: "asc" } } },
  });
  await db.classementValide.create({
    data: { campagneId: campagneOuverte.id, etudiantId: etu["2403102"].id, version: 1,
      ordre: JSON.stringify([campagneOuverte.filieres[3].id, campagneOuverte.filieres[0].id, campagneOuverte.filieres[1].id, campagneOuverte.filieres[2].id]),
      valideLe: datePasse(2, 15) },
  });
  await db.classementValide.create({
    data: { campagneId: campagneClose.id, etudiantId: etu["2403103"].id, version: 1,
      ordre: JSON.stringify([campagneClose.filieres[1].id, campagneClose.filieres[2].id, campagneClose.filieres[0].id, campagneClose.filieres[3].id]),
      valideLe: datePasse(20, 15) },
  });

  /* G. ANNONCES */
  const annoncesL2 = [
    { title: "Calendrier des examens du semestre 3 — session normale", category: "URGENT", body: "La session normale des examens du semestre 3 se déroule du lundi 11 janvier au vendredi 22 janvier 2027. Consultez le calendrier joint pour les dates, horaires et salles de chaque épreuve.\n\nPensez à vérifier votre convocation et à arriver 15 minutes avant le début de l'épreuve.", attachmentName: "Calendrier-examens-S3-session-normale.pdf", attachmentSize: 184, publishedAt: datePasse(3, 9) },
    { title: "Dépôt des justificatifs d'absence : délai de 72 heures", category: "EXAMENS", body: "Tout justificatif d'absence (certificat médical, acte de décès d'un proche, convocation officielle) doit être déposé auprès de la scolarité dans un délai de 72 heures après la séance.\n\nPassé ce délai, l'absence est comptée comme non justifiée et les conséquences de la politique d'absences s'appliquent.", publishedAt: datePasse(5, 8) },
    { title: "Inscriptions pédagogiques du semestre 4 ouvertes en janvier", category: "INSCRIPTIONS", body: "Les inscriptions pédagogiques du semestre 4 se déroulent du 12 au 23 janvier 2027. Vérifiez votre parcours et validez vos choix dans l'espace étudiant pendant cette période.", publishedAt: datePasse(10, 9) },
    { title: "Dossiers de bourse (ANAB) : pièces à fournir", category: "BOURSES", body: "Les étudiants boursiers doivent déposer leur dossier ANAB avant le 31 janvier 2027 : formulaire signé, attestation d'inscription, relevé de notes du semestre 3 et pièce d'identité.", publishedAt: datePasse(14, 9) },
    { title: "Fermeture exceptionnelle du secrétariat de la FAST", category: "INFORMATION", body: "Le secrétariat de la FAST sera exceptionnellement fermé le vendredi 18 décembre 2026 après-midi (assemblée de faculté). Les demandes urgentes restent possibles par courriel.", publishedAt: datePasse(20, 9) },
    { title: "Les notes de contrôle continu sont publiées au fur et à mesure", category: "INFORMATION", body: "Les notes de contrôle continu sont publiées au fur et à mesure de la saisie par les enseignants. Consultez régulièrement votre espace Notes & Résultats.", publishedAt: datePasse(30, 9) },
  ];
  const annoncesL1 = [
    { title: "Calendrier des examens du semestre 1 — session normale", category: "URGENT", body: "La session normale des examens du semestre 1 se déroule du lundi 11 janvier au vendredi 22 janvier 2027. Consultez le calendrier joint pour les dates, horaires et salles de chaque épreuve.", attachmentName: "Calendrier-examens-S1-session-normale.pdf", attachmentSize: 162, publishedAt: datePasse(4, 9) },
    { title: "Dépôt des justificatifs d'absence : délai de 72 heures", category: "EXAMENS", body: "Tout justificatif d'absence (certificat médical, acte de décès d'un proche, convocation officielle) doit être déposé auprès de la scolarité dans un délai de 72 heures après la séance.", publishedAt: datePasse(6, 9) },
    { title: "Les notes de contrôle continu sont publiées au fur et à mesure", category: "INFORMATION", body: "Les notes de contrôle continu sont publiées au fur et à mesure de la saisie par les enseignants. Consultez régulièrement votre espace Notes & Résultats.", publishedAt: datePasse(12, 9) },
  ];
  const annoncesCreees = {};
  for (const a of annoncesL2) {
    const cree = await db.announcement.create({
      data: { title: a.title, body: a.body, category: a.category, publishedAt: a.publishedAt,
        program: "FAST — Licence 2 MPI", level: "Licence 2", group: null,
        attachmentName: a.attachmentName ?? null, attachmentSize: a.attachmentSize ?? null, attachmentUrl: null },
    });
    annoncesCreees[a.title] = cree.id;
  }
  for (const a of annoncesL1) {
    const cree = await db.announcement.create({
      data: { title: a.title, body: a.body, category: a.category, publishedAt: a.publishedAt,
        program: "FAST — Licence 1 MPI", level: "Licence 1", group: null,
        attachmentName: a.attachmentName ?? null, attachmentSize: a.attachmentSize ?? null, attachmentUrl: null },
    });
    annoncesCreees[a.title] = cree.id;
  }
  const lireAnnonce = (studentId, titre, le) =>
    db.announcementRead.create({ data: { announcementId: annoncesCreees[titre], studentId, readAt: le } });
  for (const i of [2, 3, 4, 5]) await lireAnnonce(principal.id, annoncesL2[i].title, datePasse(1, 10));
  for (const i of [2, 3, 4, 5]) await lireAnnonce(etu["2403102"].id, annoncesL2[i].title, datePasse(1, 10));
  for (const i of [0, 2, 3, 4, 5]) await lireAnnonce(etu["2403103"].id, annoncesL2[i].title, datePasse(1, 10));
  for (const i of [1, 2]) await lireAnnonce(etu["2403104"].id, annoncesL1[i].title, datePasse(1, 10));

  /* Notifications */
  const notif = async (studentId, n) =>
    db.notification.create({
      data: { studentId, type: n.type, title: n.title, body: n.body, link: n.link ?? null,
        targetWeek: n.targetWeek ?? null, targetSemester: n.targetSemester ?? null,
        important: n.important ?? false, dedupeKey: n.dedupeKey, readAt: n.readAt ?? null, createdAt: n.createdAt },
    });
  const notifsPrincipal = [
    { type: "ABSENCE", title: "Absence à justifier — MAT-301 Intégrales généralisées", body: `Absence non justifiée en TD le ${fr(dMatC)} (15:00–17:00). À justifier avant le ${fr(new Date(enregMatC.getTime() + 72 * 3600_000))}.`, link: "/absences", important: true, createdAt: new Date(now.getTime() - 2 * 3600_000), readAt: null },
    { type: "SANCTION", title: "Sanction : Note 0/20 à la séance de TP", body: `Absence non justifiée en TP d'Algorithmique et programmation (INF-302) le ${fr(dInf)}. Décision : Note 0/20 à la séance de TP.`, link: "/sanctions", important: true, createdAt: datePasse(6, 10, 30), readAt: null },
    { type: "NOTE", title: "Défaillance (DEF) — Chimie organique (CHM-301)", body: `Absence non justifiée à l'examen du ${fr(dChmExam)}. Motif : Absence à l'examen. Rattrapage obligatoire.`, link: "/notes?s=S3", important: true, createdAt: datePasse(9, 10), readAt: null },
    { type: "CONVOCATION", title: "Convocation — Entretien d'assiduité", body: `Le ${fr(convDateEntretien)} à 10:00 — Scolarité FAST. Votre présence est obligatoire.`, link: "/sanctions", important: true, createdAt: datePasse(2, 9), readAt: datePasse(1, 12) },
    { type: "ABSENCE", title: "Justificatif accepté", body: `Votre justificatif pour l'absence du ${fr(dPhy)} (PHY-301 TD) a été accepté.`, link: "/absences", createdAt: datePasse(5, 11), readAt: datePasse(5, 12) },
    { type: "ABSENCE", title: "Justificatif déposé", body: `Votre justificatif pour l'absence du ${fr(dSta)} (STA-301 TD) a été transmis à la scolarité.`, link: "/absences", createdAt: datePasse(2, 14), readAt: datePasse(2, 15) },
    { type: "DOCUMENT", title: "Document délivré : Relevé de notes", body: "Votre relevé de notes du semestre 3 (2026/2027) est disponible au téléchargement.", link: "/documents", createdAt: datePasse(10, 10), readAt: datePasse(10, 11) },
    { type: "DOCUMENT", title: "Demande refusée : Convention de stage", body: "Motif : Convention incomplète : signature de l'entreprise et dates de stage manquantes.", link: "/documents", createdAt: datePasse(8, 10), readAt: datePasse(8, 11) },
    { type: "ANNONCE", title: "Annonce : Les notes de contrôle continu sont publiées au fur et à mesure", body: "Consultez régulièrement votre espace Notes & Résultats.", link: "/annonces", createdAt: datePasse(10, 9), readAt: datePasse(10, 10) },
    { type: "EMPLOI_DU_TEMPS", title: "Modification de l'emploi du temps — semaine 12", body: "PHY-301 TD du mercredi 15:00 est déplacé en Salle TD 4. STA-301 CM du jeudi 08:00 est annulé.", link: "/emploi-du-temps?semaine=12", targetWeek: "12", createdAt: datePasse(1, 8), readAt: datePasse(1, 9) },
  ];
  for (let i = 0; i < notifsPrincipal.length; i++) {
    await notif(principal.id, { ...notifsPrincipal[i], dedupeKey: `uam-demo:2403101:${i + 1}` });
  }
  const notifsParCompte = {
    "2403102": [
      { type: "DOCUMENT", title: "Document délivré : Attestation d'inscription", body: "Votre attestation d'inscription 2026/2027 est disponible au téléchargement.", link: "/documents", createdAt: datePasse(13, 10), readAt: null },
      { type: "CHOIX_FILIERE", title: "Classement de parcours validé", body: "Votre classement pour le choix de parcours a été validé. Il ne peut plus être modifié.", link: "/choix-filiere", createdAt: datePasse(2, 15), readAt: datePasse(2, 16) },
      { type: "ANNONCE", title: "Nouvelle annonce : Inscriptions pédagogiques du semestre 4 ouvertes en janvier", body: "Consultez l'annonce dans votre espace.", link: "/annonces", createdAt: datePasse(10, 9), readAt: datePasse(10, 10) },
      { type: "CONVOCATION", title: "Convocation — Justification d'absence", body: `Rendez-vous du ${fr(datePasse(9, 10))} à 10:00 — Scolarité FAST.`, link: "/sanctions", createdAt: datePasse(12, 9), readAt: datePasse(12, 10) },
    ],
    "2403103": [
      { type: "ANNONCE", title: "Nouvelle annonce : Dépôt des justificatifs d'absence : délai de 72 heures", body: "Consultez l'annonce dans votre espace.", link: "/annonces", createdAt: datePasse(5, 8), readAt: null },
      { type: "DOCUMENT", title: "Document délivré : Attestation de scolarité", body: "Votre attestation de scolarité 2026/2027 est disponible au téléchargement.", link: "/documents", createdAt: datePasse(17, 10), readAt: datePasse(17, 11) },
      { type: "EMPLOI_DU_TEMPS", title: "Modification de l'emploi du temps — semaine 12", body: "PHY-301 TD du mercredi 15:00 est déplacé en Salle TD 4. STA-301 CM du jeudi 08:00 est annulé.", link: "/emploi-du-temps?semaine=12", targetWeek: "12", createdAt: datePasse(1, 8), readAt: datePasse(1, 9) },
    ],
    "2403104": [
      { type: "ANNONCE", title: "Nouvelle annonce : Calendrier des examens du semestre 1 — session normale", body: "Le calendrier des examens est disponible dans votre espace Annonces.", link: "/annonces", createdAt: datePasse(4, 9), readAt: null },
      { type: "DOCUMENT", title: "Document délivré : Attestation d'inscription", body: "Votre attestation d'inscription 2026/2027 est disponible au téléchargement.", link: "/documents", createdAt: datePasse(19, 10), readAt: datePasse(19, 11) },
      { type: "ABSENCE", title: "Justificatif accepté", body: `Votre justificatif pour l'absence du ${fr(dateCreneau(W - 1, 4, "10:15"))} (ANG-301 TD) a été accepté.`, link: "/absences", createdAt: datePasse(4, 11), readAt: datePasse(4, 12) },
    ],
  };
  for (const [num, liste] of Object.entries(notifsParCompte)) {
    for (let i = 0; i < liste.length; i++) {
      await notif(etu[num].id, { ...liste[i], dedupeKey: `uam-demo:${num}:${i + 1}` });
    }
  }
  for (const [num, st] of Object.entries(etu)) {
    const nonLues = await db.notification.count({ where: { studentId: st.id, readAt: null } });
    await db.student.update({ where: { id: st.id }, data: { unreadNotifs: nonLues } });
  }

  console.log("Seed UAM (démonstration) OK — comptes : 2403101, 2403102, 2403103, 2403104");
  console.log("Semaine de référence :", W);
  return principal;
}
