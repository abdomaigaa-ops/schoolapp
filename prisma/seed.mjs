import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const DEMO_PASSWORD = process.env.DEMO_PASSWORD;
if (!DEMO_PASSWORD) throw new Error("DEMO_PASSWORD est requis (voir .env.example).");

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const PASSWORD_HASH = hashPassword(DEMO_PASSWORD);

const YEAR = "2026/2027";
const OLD_YEAR = "2025/2026";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seed de démonstration interdit en production (NODE_ENV=production).");
  }
  // Sélection par profil sans rechargement de code : le jeu UAM est séparé.
  if (process.env.PROFIL_ETABLISSEMENT === "UNIVERSITE_LMD") {
    const { seedUAM } = await import("./seed-uam.mjs");
    await seedUAM(db);
    console.log("Mot de passe de démonstration : SchoolApp2026");
    process.exit(0);
  }
  await db.absence.deleteMany();
  await db.convocation.deleteMany();
  await db.classementValide.deleteMany();
  await db.filiere.deleteMany();
  await db.campagne.deleteMany();
  await db.sanction.deleteMany();
  await db.grade.deleteMany();
  await db.resource.deleteMany();
  await db.scheduleSlot.deleteMany();
  await db.documentDownload.deleteMany();
  await db.documentRequest.deleteMany();
  await db.notification.deleteMany();
  await db.announcementRead.deleteMany();
  await db.announcement.deleteMany();
  await db.course.deleteMany();
  await db.student.deleteMany();

  const ahmed = await db.student.create({
    data: {
      studentNumber: "2201485",
      firstName: "Ahmed",
      lastName: "Mansouri",
      email: "ahmed.mansouri@ensam.umi.ac.ma",
      passwordHash: PASSWORD_HASH,
      program: "Génie Mécanique",
      level: "Élève Ingénieur",
      group: "Groupe A",
      enrollmentStatus: "INSCRIT",
      startYear: "2024",
    },
  });

  const yao = await db.student.create({
    data: {
      studentNumber: "2201602",
      firstName: "Yao",
      lastName: "Kouassi",
      email: "yao.kouassi@ensam.umi.ac.ma",
      passwordHash: PASSWORD_HASH,
      program: "Génie Mécanique",
      level: "Élève Ingénieur",
      group: "Groupe A",
      enrollmentStatus: "INSCRIT",
      startYear: "2024",
    },
  });

  const courses = await Promise.all([
    db.course.create({
      data: {
        code: "GM-301",
        title: "Mécanique des milieux continus",
        teacher: "Pr. H. Benali",
        credits: 6,
        semester: "S3",
        year: YEAR,
        description: "Tenseurs des contraintes et des déformations, élasticité linéaire.",
        resources: {
          create: [
            { title: "Cours 1 — Tenseur des contraintes", kind: "PDF", url: "#" },
            { title: "TD 2 — Élasticité plane", kind: "PDF", url: "#" },
          ],
        },
      },
    }),
    db.course.create({
      data: {
        code: "GM-302",
        title: "Résistance des matériaux",
        teacher: "Pr. M. Ouazzani",
        credits: 6,
        semester: "S3",
        year: YEAR,
        description: "Traction, flexion, torsion et critères de dimensionnement.",
        resources: {
          create: [
            { title: "Chapitre 1 — Traction", kind: "PDF", url: "#" },
            { title: "Formulaire RDM", kind: "PDF", url: "#" },
          ],
        },
      },
    }),
    db.course.create({
      data: {
        code: "GM-303",
        title: "Thermodynamique appliquée",
        teacher: "Dr. S. El Amrani",
        credits: 6,
        semester: "S3",
        year: YEAR,
        description: "Premier et second principe, cycles moteurs et frigorifiques.",
        resources: {
          create: [
            { title: "Cours complet", kind: "PDF", url: "#" },
            { title: "Sujets d'examen", kind: "PDF", url: "#" },
          ],
        },
      },
    }),
    db.course.create({
      data: {
        code: "GM-304",
        title: "Automatique linéaire",
        teacher: "Pr. A. Idrissi",
        credits: 5,
        semester: "S3",
        year: YEAR,
        description: "Fonctions de transfert, stabilité et régulation.",
        resources: { create: [{ title: "Support de cours", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-305",
        title: "Transferts thermiques",
        teacher: "Dr. L. Kabbaj",
        credits: 4,
        semester: "S3",
        year: YEAR,
        description: "Conduction, convection et rayonnement.",
        resources: { create: [{ title: "Formulaire", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-306",
        title: "Mécanique des fluides",
        teacher: "Pr. Y. Berrada",
        credits: 6,
        semester: "S3",
        year: YEAR,
        description: "Statique des fluides, équation de Bernoulli, pertes de charge.",
        resources: { create: [{ title: "Cours complet", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-307",
        title: "Métrologie et contrôle qualité",
        teacher: "Dr. N. Cherkaoui",
        credits: 4,
        semester: "S3",
        year: YEAR,
        description: "Incertitudes de mesure, calibrage et tolérances.",
        resources: { create: [{ title: "TP métrologie", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-308",
        title: "Électronique analogique",
        teacher: "Pr. K. Lamrani",
        credits: 5,
        semester: "S3",
        year: YEAR,
        description: "Diodes, transistors et amplificateurs opérationnels.",
        resources: { create: [{ title: "Notes de cours", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-309",
        title: "Méthodes numériques",
        teacher: "Dr. R. Fassi",
        credits: 4,
        semester: "S3",
        year: YEAR,
        description: "Résolution de systèmes, interpolation et intégration numérique.",
        resources: { create: [{ title: "TD corrigés", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-310",
        title: "Gestion de production",
        teacher: "Pr. T. Alaoui",
        credits: 5,
        semester: "S3",
        year: YEAR,
        description: "Ordonnancement, stocks et méthodes de planification.",
        resources: { create: [{ title: "Étude de cas", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-311",
        title: "Anglais technique",
        teacher: "Mme D. Bennani",
        credits: 2,
        semester: "S3",
        year: YEAR,
        description: "Compréhension et rédaction de documents techniques.",
      },
    }),
    db.course.create({
      data: {
        code: "GM-312",
        title: "CAO et fabrication assistée",
        teacher: "Dr. O. Tazi",
        credits: 5,
        semester: "S3",
        year: YEAR,
        description: "Modélisation 3D, assemblages et gammes d'usinage.",
        resources: { create: [{ title: "Mise en plan", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-401",
        title: "Conception mécanique",
        teacher: "Pr. H. Benali",
        credits: 6,
        semester: "S4",
        year: YEAR,
        description: "Dimensionnement et conception d'ensembles mécaniques.",
        resources: { create: [{ title: "Cours", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-402",
        title: "Mécanique des vibrations",
        teacher: "Dr. S. El Amrani",
        credits: 5,
        semester: "S4",
        year: YEAR,
        description: "Vibrations libres et forcées des systèmes mécaniques.",
        resources: { create: [{ title: "Formulaire", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-403",
        title: "Éléments de machines",
        teacher: "Pr. M. Ouazzani",
        credits: 5,
        semester: "S4",
        year: YEAR,
        description: "Engrenages, paliers, accouplements et vis de puissance.",
        resources: { create: [{ title: "TD", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-404",
        title: "Hydraulique et pneumatique",
        teacher: "Dr. L. Kabbaj",
        credits: 4,
        semester: "S4",
        year: YEAR,
        description: "Circuits hydrauliques, composants et automatismes.",
        resources: { create: [{ title: "Cours", kind: "PDF", url: "#" }] },
      },
    }),
    db.course.create({
      data: {
        code: "GM-405",
        title: "Gestion de la qualité",
        teacher: "Pr. T. Alaoui",
        credits: 4,
        semester: "S4",
        year: YEAR,
        description: "Normes ISO, AMDEC et plans de contrôle.",
      },
    }),
    db.course.create({
      data: {
        code: "GM-406",
        title: "Projet industriel",
        teacher: "Dr. O. Tazi",
        credits: 6,
        semester: "S4",
        year: YEAR,
        description: "Projet d'ingénierie en équipe avec soutenance.",
      },
    }),
    db.course.create({
      data: {
        code: "GM-201",
        title: "Dessin technique",
        teacher: "Dr. L. Kabbaj",
        credits: 6,
        semester: "S2",
        year: OLD_YEAR,
        description: "Projections, coupes et cotation.",
      },
    }),
    db.course.create({
      data: {
        code: "GM-202",
        title: "Informatique industrielle",
        teacher: "Pr. A. Idrissi",
        credits: 5,
        semester: "S2",
        year: OLD_YEAR,
        description: "Automates programmables et capteurs.",
      },
    }),
  ]);

  const [mmc, rdm, thermo, auto, transferts, fluides, metrologie, electronique, numerique, gestion, anglais, cao, conception, vibrations, elements, hydraulique, qualite, projet, dessin, info] = courses;

  const published = new Date("2026-12-05T10:00:00Z");

  await db.grade.createMany({
    data: [
      { studentId: ahmed.id, courseId: mmc.id, cc: 14.5, tp: 15.0, value: 13.5, retake: null, jury: null, coefficient: 3, credits: 6, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: rdm.id, cc: 12.0, tp: 14.0, value: 11.5, retake: null, jury: null, coefficient: 3, credits: 6, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: thermo.id, cc: 10.0, tp: 12.5, value: 8.5, retake: 11.5, jury: null, coefficient: 3, credits: 6, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: auto.id, cc: 15.5, tp: 16.0, value: 14.0, retake: null, jury: 14.0, coefficient: 2, credits: 5, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: transferts.id, cc: 8.5, tp: 9.0, value: 7.5, retake: 8.0, jury: null, coefficient: 2, credits: 4, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: fluides.id, cc: 13.0, tp: 15.5, value: 12.0, retake: null, jury: null, coefficient: 3, credits: 6, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: metrologie.id, cc: 11.0, tp: null, value: 9.5, retake: null, jury: null, coefficient: 2, credits: 4, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: electronique.id, cc: 9.0, tp: 10.0, value: 8.0, retake: 10.5, jury: null, coefficient: 2, credits: 5, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: numerique.id, cc: null, tp: null, value: 13.0, retake: null, jury: null, coefficient: 2, credits: 4, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: gestion.id, cc: 12.5, tp: null, value: 11.0, retake: null, jury: null, coefficient: 2, credits: 5, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: anglais.id, cc: 16.0, tp: null, value: 15.0, retake: null, jury: null, coefficient: 1, credits: 2, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: cao.id, cc: 14.0, tp: 12.0, value: null, retake: null, jury: null, coefficient: 2, credits: 5, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: ahmed.id, courseId: conception.id, cc: null, tp: null, value: null, retake: null, jury: null, coefficient: 3, credits: 6, semester: "S4", year: YEAR, publishedAt: null },
      { studentId: ahmed.id, courseId: vibrations.id, cc: null, tp: null, value: null, retake: null, jury: null, coefficient: 2, credits: 5, semester: "S4", year: YEAR, publishedAt: null },
      { studentId: ahmed.id, courseId: elements.id, cc: null, tp: null, value: null, retake: null, jury: null, coefficient: 2, credits: 5, semester: "S4", year: YEAR, publishedAt: null },
      { studentId: ahmed.id, courseId: hydraulique.id, cc: null, tp: null, value: null, retake: null, jury: null, coefficient: 2, credits: 4, semester: "S4", year: YEAR, publishedAt: null },
      { studentId: ahmed.id, courseId: qualite.id, cc: null, tp: null, value: null, retake: null, jury: null, coefficient: 2, credits: 4, semester: "S4", year: YEAR, publishedAt: null },
      { studentId: ahmed.id, courseId: projet.id, cc: null, tp: null, value: null, retake: null, jury: null, coefficient: 3, credits: 6, semester: "S4", year: YEAR, publishedAt: null },
      { studentId: ahmed.id, courseId: dessin.id, value: 15, coefficient: 3, credits: 6, semester: "S2", year: OLD_YEAR, publishedAt: new Date("2026-06-12T09:00:00Z") },
      { studentId: ahmed.id, courseId: info.id, value: 12, coefficient: 2, credits: 5, semester: "S2", year: OLD_YEAR, publishedAt: new Date("2026-06-12T09:00:00Z") },
      { studentId: yao.id, courseId: mmc.id, cc: 11.0, tp: 12.0, value: 9.0, coefficient: 3, credits: 6, semester: "S3", year: YEAR, publishedAt: published },
      { studentId: yao.id, courseId: thermo.id, cc: 9.0, tp: 8.0, value: 7.0, retake: 9.0, coefficient: 3, credits: 6, semester: "S3", year: YEAR, publishedAt: published },
    ],
  });

  await db.scheduleSlot.createMany({
    data: [
      // Semaine 12 (semaine en cours) — données de la maquette
      { week: 12, courseId: mmc.id, day: 1, start: "08:30", end: "10:30", kind: "Cours", room: "Salle B4", teacher: "Pr. H. Benali", group: "Groupe A", semester: "S3", year: YEAR, cancelled: true },
      { week: 12, courseId: auto.id, day: 1, start: "10:45", end: "12:45", kind: "TD", room: "Salle C2", teacher: "Pr. A. Idrissi", group: "Groupe A", semester: "S3", year: YEAR },
      { week: 12, courseId: rdm.id, day: 2, start: "14:00", end: "16:00", kind: "TP", room: "Labo M2", teacher: "Pr. M. Ouazzani", group: "Groupe A", semester: "S3", year: YEAR, modified: true, oldRoom: "Labo M1" },
      { week: 12, courseId: thermo.id, day: 3, start: "08:30", end: "10:30", kind: "Cours", room: "Amphi A", teacher: "Dr. S. El Amrani", group: "Groupe A", semester: "S3", year: YEAR },
      { week: 12, courseId: transferts.id, day: 4, start: "14:00", end: "16:00", kind: "TD", room: "Salle B1", teacher: "Dr. L. Kabbaj", group: "Groupe A", semester: "S3", year: YEAR },
      // Quelques séances pour la semaine 11 (pour tester le sélecteur)
      { week: 11, courseId: mmc.id, day: 1, start: "08:30", end: "10:30", kind: "Cours", room: "Salle B4", teacher: "Pr. H. Benali", group: "Groupe A", semester: "S3", year: YEAR },
      { week: 11, courseId: thermo.id, day: 3, start: "08:30", end: "10:30", kind: "Cours", room: "Amphi A", teacher: "Dr. S. El Amrani", group: "Groupe A", semester: "S3", year: YEAR },
      // Semaine 13
      { week: 13, courseId: rdm.id, day: 2, start: "14:00", end: "16:00", kind: "TP", room: "Labo M1", teacher: "Pr. M. Ouazzani", group: "Groupe A", semester: "S3", year: YEAR },
      { week: 13, courseId: transferts.id, day: 4, start: "14:00", end: "16:00", kind: "TD", room: "Salle B1", teacher: "Dr. L. Kabbaj", group: "Groupe A", semester: "S3", year: YEAR },
    ],
  });

  await db.absence.createMany({
    data: [
      { studentId: ahmed.id, courseCode: "GM-303", date: new Date("2026-12-11T08:30:00Z"), start: "08:30", end: "10:30", kind: "Cours", justified: false, reason: null },
      { studentId: ahmed.id, courseCode: "GM-301", date: new Date("2026-12-09T08:30:00Z"), start: "08:30", end: "10:30", kind: "Cours", justified: false, reason: null },
      { studentId: ahmed.id, courseCode: "GM-302", date: new Date("2026-12-04T14:00:00Z"), start: "14:00", end: "16:00", kind: "TP", justified: false, reason: null },
      { studentId: ahmed.id, courseCode: "GM-303", date: new Date("2026-11-27T08:30:00Z"), start: "08:30", end: "10:30", kind: "Cours", justified: false, reason: null },
      { studentId: ahmed.id, courseCode: "GM-304", date: new Date("2026-11-20T10:45:00Z"), start: "10:45", end: "12:45", kind: "TD", justified: true, reason: "Certificat médical déposé" },
      { studentId: ahmed.id, courseCode: "GM-301", date: new Date("2026-11-14T08:30:00Z"), start: "08:30", end: "10:30", kind: "Cours", justified: false, reason: null },
      { studentId: ahmed.id, courseCode: "GM-301", date: new Date("2026-11-08T08:30:00Z"), start: "08:30", end: "10:30", kind: "Cours", justified: true, reason: "Certificat médical déposé" },
    ],
  });

  await db.campagne.create({
    data: {
      ouvertureLe: new Date("2026-12-10T08:00:00Z"),
      clotureLe: new Date("2026-12-20T23:59:00Z"),
      niveauxConcernes: "Élève Ingénieur",
      filieres: {
        create: [
          { nom: "Génie Mécanique", position: 1 },
          { nom: "Génie Industriel", position: 2 },
          { nom: "Génie Civil", position: 3 },
          { nom: "Génie Électrique", position: 4 },
          { nom: "Génie Informatique", position: 5 },
        ],
      },
    },
  });

  await db.convocation.createMany({
    data: [
      {
        studentId: ahmed.id,
        date: new Date("2026-12-18T10:00:00Z"),
        location: "Salle du conseil, bloc A",
        object: "Conseil de discipline",
        reference: "CONV-031",
        status: "Programmée",
        origin: "seuil d'absences atteint (5 / 5)",
        convenedBy: "Scolarité",
        notifiedAt: new Date("2026-12-12T09:00:00Z"),
        deadline: new Date("2026-12-16T17:00:00Z"),
        autoFromAbsences: true,
      },
      {
        studentId: ahmed.id,
        date: new Date("2026-12-22T14:30:00Z"),
        location: "Salle de réunion, bloc B",
        object: "Commission pédagogique",
        reference: "CONV-032",
        status: "Programmée",
        origin: "demande de l'équipe pédagogique",
        convenedBy: "Pr. H. Benali",
        notifiedAt: new Date("2026-12-15T10:00:00Z"),
        deadline: new Date("2026-12-20T17:00:00Z"),
        autoFromAbsences: false,
      },
      {
        studentId: ahmed.id,
        date: new Date("2026-11-10T09:00:00Z"),
        location: "Bureau de la scolarité",
        object: "Entretien assiduité",
        reference: "CONV-033",
        status: "Effectuée",
        origin: "suivi de l'assiduité",
        convenedBy: "Scolarité",
        notifiedAt: new Date("2026-11-05T09:00:00Z"),
        deadline: null,
        autoFromAbsences: false,
      },
    ],
  });

  await db.sanction.create({
    data: {
      studentId: ahmed.id,
      date: new Date("2026-10-25T00:00:00Z"),
      motif: "Absences répétées non justifiées",
      reference: "SAN-012",
      decision: "Avertissement",
      status: "Active",
      detailedMotif:
        "Trois absences non justifiées consécutives dans le module GM-301, malgré relance par email.",
      startDate: new Date("2026-10-25T00:00:00Z"),
      endDate: null,
      appealDelay: "10 jours ouvrables",
    },
  });

  // Maquette Documents : 6 demandes, 2 en attente, 4 délivrées (dates d'origine figées).
  await db.documentRequest.create({
    data: {
      reference: "DOC-904",
      studentId: ahmed.id,
      type: "CONVENTION_STAGE",
      period: "Stage du 01/07 au 31/08/2026",
      academicYear: YEAR,
      stageStart: new Date("2026-07-01T00:00:00Z"),
      stageEnd: new Date("2026-08-31T00:00:00Z"),
      status: "EN_ATTENTE",
      createdAt: new Date("2026-12-14T10:00:00Z"),
    },
  });

  await db.documentRequest.create({
    data: {
      reference: "DOC-112",
      studentId: ahmed.id,
      type: "RELEVE_NOTES",
      period: `${YEAR} • Semestre 3`,
      academicYear: YEAR,
      scope: "SEMESTRE",
      semesterCode: "S3",
      status: "EN_ATTENTE",
      createdAt: new Date("2026-12-10T15:10:00Z"),
    },
  });

  await db.documentRequest.create({
    data: {
      reference: "DOC-108",
      studentId: ahmed.id,
      type: "ATTESTATION_INSCRIPTION",
      period: YEAR,
      academicYear: YEAR,
      status: "DISPONIBLE",
      serialNumber: "SA-2026-000418",
      createdAt: new Date("2026-11-28T09:30:00Z"),
      processedAt: new Date("2026-11-28T09:31:00Z"),
      deliveredAt: new Date("2026-11-28T09:31:00Z"),
    },
  });

  await db.documentRequest.create({
    data: {
      reference: "DOC-101",
      studentId: ahmed.id,
      type: "ATTESTATION_REUSSITE",
      period: OLD_YEAR,
      academicYear: OLD_YEAR,
      status: "DISPONIBLE",
      serialNumber: "SA-2025-000377",
      createdAt: new Date("2026-07-20T09:00:00Z"),
      processedAt: new Date("2026-07-20T09:04:00Z"),
      deliveredAt: new Date("2026-07-20T09:04:00Z"),
    },
  });

  await db.documentRequest.create({
    data: {
      reference: "DOC-097",
      studentId: ahmed.id,
      type: "RELEVE_NOTES",
      period: `${OLD_YEAR} • Semestre 2`,
      academicYear: OLD_YEAR,
      scope: "SEMESTRE",
      semesterCode: "S2",
      status: "DISPONIBLE",
      serialNumber: "SA-2025-000211",
      createdAt: new Date("2026-07-15T09:00:00Z"),
      processedAt: new Date("2026-07-15T09:05:00Z"),
      deliveredAt: new Date("2026-07-15T09:05:00Z"),
    },
  });

  await db.documentRequest.create({
    data: {
      reference: "DOC-071",
      studentId: ahmed.id,
      type: "RELEVE_NOTES",
      period: "Année entière 2024/2025",
      academicYear: "2024/2025",
      scope: "ANNEE",
      status: "DISPONIBLE",
      serialNumber: "SA-2024-000902",
      createdAt: new Date("2025-07-11T09:00:00Z"),
      processedAt: new Date("2025-07-11T09:06:00Z"),
      deliveredAt: new Date("2025-07-11T09:06:00Z"),
    },
  });

  // Maquette page 4 : 8 notifications distinctes, 3 non lues (dont la convocation).
  // Non lues : convocation (importante), note, document.
  // Lues : séance annulée, annonce, absence, choix de filière, bienvenue.
  await db.notification.createMany({
    data: [
      {
        studentId: ahmed.id,
        type: "CONVOCATION",
        title: "Convocation au conseil de discipline",
        body: "18/12/2026 à 10:00 — Salle du conseil, bloc A.",
        link: "/sanctions",
        important: true,
        createdAt: new Date("2026-12-12T14:32:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "NOTE",
        title: "Nouvelle note publiée : GM302",
        body: "Votre note de Thermodynamique appliquée est disponible.",
        link: "/notes?s=S3",
        targetSemester: "S3",
        createdAt: new Date("2026-12-05T09:12:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "DOCUMENT",
        title: "Attestation d'inscription prête",
        body: "Vous pouvez la télécharger depuis Documents.",
        link: "/documents",
        createdAt: new Date("2026-11-28T14:05:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "EMPLOI_DU_TEMPS",
        title: "Séance annulée : Mécanique des milieux continus",
        body: "Lundi 08:30 — consultez votre emploi du temps.",
        link: "/emploi-du-temps",
        targetWeek: "12",
        important: true,
        readAt: new Date("2026-11-25T09:00:00Z"),
        createdAt: new Date("2026-11-24T18:20:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "ANNONCE",
        title: "Publication des notes du semestre 3",
        body: "Les notes sont publiées au fur et à mesure par les enseignants.",
        link: "/annonces",
        readAt: new Date("2026-12-01T08:30:00Z"),
        createdAt: new Date("2026-11-15T08:00:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "ABSENCE",
        title: "Justificatif approuvé",
        body: "Votre justificatif pour la séance du 20/11/2026 a été accepté.",
        link: "/absences",
        readAt: new Date("2026-11-22T10:00:00Z"),
        createdAt: new Date("2026-11-20T12:00:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "CHOIX_FILIERE",
        title: "Choix de filière : campagne ouverte",
        body: "Choisissez votre filière pour l'année prochaine.",
        link: "/choix-filiere",
        readAt: new Date("2026-12-11T10:00:00Z"),
        createdAt: new Date("2026-10-05T08:00:00Z"),
      },
      {
        studentId: ahmed.id,
        type: "GENERAL",
        title: "Bienvenue sur U-connect",
        body: "Retrouvez vos notes, absences et documents depuis le menu.",
        readAt: new Date("2026-09-03T08:10:00Z"),
        createdAt: new Date("2026-09-01T08:00:00Z"),
      },
    ],
  });

  // Compteur dénormalisé d'Ahmed : 3 non lues sur les 8 de la maquette.
  await db.student.update({ where: { id: ahmed.id }, data: { unreadNotifs: 3 } });

  const annonces = await db.announcement.createMany({
    data: [
      {
        title: "Fermeture du secrétariat",
        body: "Le secrétariat est fermé du 20 décembre au 5 janvier. Les demandes en ligne restent ouvertes.\n\nPour toute urgence, écrivez à la scolarité.",
        category: "URGENT",
        attachmentName: "Avis_fermeture_secretariat.pdf",
        attachmentSize: 120,
        attachmentUrl: null,
        actionLabel: "Voir mes demandes",
        actionUrl: "/documents",
        publishedAt: new Date("2026-12-01T08:00:00Z"),
      },
      {
        title: "Calendrier des examens de rattrapage",
        body: "Les examens de rattrapage du semestre 3 se dérouleront du 12 au 17 janvier. Le planning détaillé par salle sera publié prochainement.",
        category: "EXAMENS",
        publishedAt: new Date("2026-12-10T08:00:00Z"),
      },
      {
        title: "Publication des notes du semestre 3",
        body: "Les notes sont publiées au fur et à mesure par les enseignants. Vérifiez votre espace chaque semaine.",
        category: "INFORMATION",
        publishedAt: new Date("2026-11-15T08:00:00Z"),
      },
    ],
  });

  // Ahmed a déjà lu l'annonce « Publication des notes » (maquette : 2 non lues).
  const ann1 = await db.announcement.findFirst({ where: { title: "Fermeture du secrétariat" } });
  const ann3 = await db.announcement.findFirst({ where: { title: "Publication des notes du semestre 3" } });
  if (ann1 && ann3) {
    await db.announcementRead.create({ data: { announcementId: ann3.id, studentId: ahmed.id } });
  }
  void annonces;

  console.log("Seed OK");
  console.log(`Mot de passe de demonstration : ${DEMO_PASSWORD}`);
  console.log("Etudiants :");
  console.log(`  ${ahmed.firstName} ${ahmed.lastName} — ${ahmed.studentNumber}`);
  console.log(`  ${yao.firstName} ${yao.lastName} — ${yao.studentNumber}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
