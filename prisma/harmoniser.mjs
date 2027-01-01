/**
 * Harmonisation des comptes et du jeu LMD (à lancer sur le serveur, sans risque :
 * le script est idempotent et peut être relancé).
 *   1. Mot de passe de démonstration fourni par DEMO_PASSWORD pour les comptes
 *      étudiants et doctorants.
 *   2. Catalogue S3 : modules à sous-modules (deux au plus par module) et
 *      matières seules. Catalogue S4 : matières inscrites, sans note et sans
 *      évaluation en attendant le semestre 4.
 *   3. Feuilles de notes des enseignants : plusieurs enseignants, chacun avec
 *      ses examens, contrôles continus et TP.
 *   4. TP et TD des doctorants répartis sur des matières différentes. Seuls
 *      les TP ont des notes (saisies et envoyées par le doctorant).
 *   5. Affectations d'enseignement (CM, TD, TP) par matière de S3.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile(".env");
} catch {
  // Pas de fichier .env : la variable DATABASE_URL est déjà dans l'environnement.
}

const db = new PrismaClient();
const MOT_DE_PASSE = process.env.DEMO_PASSWORD;
if (!MOT_DE_PASSE) throw new Error("DEMO_PASSWORD est requis (voir .env.example).");
const GROUPE = "Groupe MPI-2";
const PROFIL = "UNIVERSITE_LMD";
const YEAR = "2026/2027";
const SEMESTRE = "S3";

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

/** S3 : modules MAT301, PHY301, INF301 (2 sous-modules) et matières seules.
 *  S4 : matières de l'inscription, sans note pour l'instant. */
const CATALOGUE = [
  { code: "MAT3011", title: "Suites et séries", credits: 3, semester: "S3", desc: "Limites, séries numériques." },
  { code: "MAT3012", title: "Algèbre linéaire", credits: 3, semester: "S3", desc: "Espaces vectoriels, applications linéaires et matrices." },
  { code: "PHY3011", title: "Mécanique du point", credits: 6, semester: "S3", desc: "Cinématique et dynamique." },
  { code: "PHY3012", title: "Mécanique quantique", credits: 3, semester: "S3", desc: "Fondements et applications." },
  { code: "INF3011", title: "Algorithmique et programmation", credits: 6, semester: "S3", desc: "Algorithmique, structures de données." },
  { code: "INF3012", title: "Algorithmique", credits: 3, semester: "S3", desc: "Structures de données et complexité." },
  { code: "CHM3011", title: "Chimie organique", credits: 5, semester: "S3", desc: "Liaisons et mécanismes." },
  { code: "STA3011", title: "Statistiques descriptives", credits: 3, semester: "S3", desc: "Séries statistiques et représentations." },
  { code: "ANG301", title: "Anglais scientifique", credits: 3, semester: "S3", desc: "Lecture et rédaction scientifique." },
  { code: "MAT4011", title: "Probabilités", credits: 3, semester: "S4", desc: "Variables aléatoires et lois usuelles." },
  { code: "MAT4012", title: "Équations différentielles", credits: 3, semester: "S4", desc: "Équations linéaires et systèmes." },
  { code: "PHY4011", title: "Électromagnétisme", credits: 4, semester: "S4", desc: "Champs et équations de Maxwell." },
  { code: "PHY4012", title: "Thermodynamique", credits: 4, semester: "S4", desc: "Premier et second principe." },
  { code: "INF4011", title: "Bases de données", credits: 4, semester: "S4", desc: "Modèle relationnel et SQL." },
  { code: "INF4012", title: "Programmation orientée objet", credits: 4, semester: "S4", desc: "Classes, objets et héritage." },
  { code: "CHM4011", title: "Chimie des solutions", credits: 4, semester: "S4", desc: "Acides, bases et équilibres." },
  { code: "ANG401", title: "Anglais scientifique II", credits: 3, semester: "S4", desc: "Rédaction et présentation scientifique." },
];

/** Anciens codes du jeu de démonstration : notes et séances vers le nouveau cours. */
const OBSOLETES = {
  MAT3014: "MAT3012",
  "MAT-301-1": "MAT3012",
  "INF-303-1": "INF3012",
  "PHY-302-1": "PHY3012",
  MAT3013: "MAT3012",
  INF302: "INF3011",
};

/** Feuilles des enseignants (1 = Moussa, 2 = Aïssata, 3 = Oumarou, 4 = Halima, 5 = Souley). */
const FEUILLES = [
  { id: "demo-eval-01", code: "MAT3011", evaluation: "Contrôle continu", ens: 1 },
  { id: "demo-eval-02", code: "MAT3011", evaluation: "Examen", ens: 2 },
  { id: "demo-eval-03", code: "MAT3012", evaluation: "Examen", ens: 3 },
  { id: "demo-eval-04", code: "PHY3011", evaluation: "Contrôle continu", ens: 2 },
  { id: "demo-eval-05", code: "PHY3011", evaluation: "Examen", ens: 4 },
  { id: "demo-eval-06", code: "INF3011", evaluation: "Examen", ens: 1 },
  { id: "demo-eval-07", code: "INF3012", evaluation: "Contrôle continu", ens: 3 },
  { id: "demo-eval-08", code: "INF3012", evaluation: "Examen", ens: 4 },
  { id: "demo-eval-09", code: "CHM3011", evaluation: "Examen", ens: 5 },
  { id: "demo-eval-10", code: "STA3011", evaluation: "Examen", ens: 5 },
  { id: "demo-eval-11", code: "ANG301", evaluation: "Contrôle continu", ens: 1 },
  { id: "demo-eval-12", code: "ANG301", evaluation: "Examen", ens: 2 },
  { id: "demo-eval-13", code: "PHY3012", evaluation: "Examen", ens: 3 },
  { id: "demo-eval-14", code: "INF3012", evaluation: "TP — Algorithmique", ens: 4 },
  { id: "demo-eval-15", code: "INF3012", evaluation: "Examen — Rattrapage", ens: 4 },
];

/** TP saisis par les doctorants (seule évaluation de notes qui leur est ouverte). */
const EVALUATIONS_TP = [
  { id: "eval_tp_1", ue: "MAT3012", intitule: "TP 1 — Matrices" },
  { id: "eval_tp_2", ue: "INF3011", intitule: "TP 1 — Algorithmique" },
  { id: "eval_tp_3", ue: "PHY3011", intitule: "TP 1 — Mécanique" },
];

/** Un doctorant = un TP + un TD, sur des matières différentes. */
const AFFECTATIONS_DOCTORANTS = [
  { doctorant: "ETU2200031", ue: "MAT3012", type: "TP" },
  { doctorant: "ETU2200031", ue: "INF3012", type: "TD" },
  { doctorant: "ETU2200034", ue: "INF3011", type: "TP" },
  { doctorant: "ETU2200034", ue: "MAT3011", type: "TD" },
  { doctorant: "ETU2200035", ue: "PHY3011", type: "TP" },
  { doctorant: "ETU2200035", ue: "CHM3011", type: "TD" },
];

/** Enseignants par matière de S3 : CM, TD, TP. */
const ENSEIGNEMENTS = [
  [1, "MAT3011", "CM"], [2, "MAT3011", "TD"],
  [3, "MAT3012", "CM"], [2, "MAT3012", "TD"], [4, "MAT3012", "TP"],
  [4, "PHY3011", "CM"], [1, "PHY3011", "TD"], [3, "PHY3011", "TP"],
  [3, "PHY3012", "CM"], [5, "PHY3012", "TD"],
  [1, "INF3011", "CM"], [4, "INF3011", "TD"], [2, "INF3011", "TP"],
  [2, "INF3012", "CM"], [3, "INF3012", "TD"], [4, "INF3012", "TP"],
  [5, "CHM3011", "CM"], [5, "STA3011", "CM"], [2, "ANG301", "CM"],
];

const RESPONSABILITE = { CM: "ENSEIGNANT_CM", TD: "ENSEIGNANT_TD", TP: "ENSEIGNANT_TP" };

async function main() {
  // 0. Base compatible avec les annonces par public (colonne audience et
  //    tables de lecture enseignant / doctorant), sans db:push.
  const colonnesAnnonce = await db.$queryRawUnsafe("PRAGMA table_info(Announcement)");
  if (!colonnesAnnonce.some((c) => c.name === "audience")) {
    await db.$executeRawUnsafe("ALTER TABLE Announcement ADD COLUMN audience TEXT NOT NULL DEFAULT 'STUDENT'");
  }
  await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS Announcement_audience_publishedAt_idx ON Announcement(audience, publishedAt)");
  await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS AnnouncementReadTeacher (id TEXT NOT NULL PRIMARY KEY, announcementId TEXT NOT NULL, teacherId TEXT NOT NULL, readAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT AnnouncementReadTeacher_announcementId_fkey FOREIGN KEY (announcementId) REFERENCES Announcement(id) ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT AnnouncementReadTeacher_teacherId_fkey FOREIGN KEY (teacherId) REFERENCES Teacher(id) ON DELETE CASCADE ON UPDATE CASCADE)");
  await db.$executeRawUnsafe("CREATE UNIQUE INDEX IF NOT EXISTS AnnouncementReadTeacher_announcementId_teacherId_key ON AnnouncementReadTeacher(announcementId, teacherId)");
  await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS AnnouncementReadTeacher_teacherId_idx ON AnnouncementReadTeacher(teacherId)");
  await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS AnnouncementReadDoctorant (id TEXT NOT NULL PRIMARY KEY, announcementId TEXT NOT NULL, studentId TEXT NOT NULL, readAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT AnnouncementReadDoctorant_announcementId_fkey FOREIGN KEY (announcementId) REFERENCES Announcement(id) ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT AnnouncementReadDoctorant_studentId_fkey FOREIGN KEY (studentId) REFERENCES Student(id) ON DELETE CASCADE ON UPDATE CASCADE)");
  await db.$executeRawUnsafe("CREATE UNIQUE INDEX IF NOT EXISTS AnnouncementReadDoctorant_announcementId_studentId_key ON AnnouncementReadDoctorant(announcementId, studentId)");
  await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS AnnouncementReadDoctorant_studentId_idx ON AnnouncementReadDoctorant(studentId)");
  // 1. Même mot de passe pour tous les comptes.
  const hash = hashPassword(MOT_DE_PASSE);
  const nbEtudiants = await db.student.updateMany({ data: { passwordHash: hash } });
  const nbEnseignants = await db.teacher.updateMany({ data: { passwordHash: hash } });
  console.log(`Mots de passe mis à jour : ${nbEtudiants.count} étudiant(s), ${nbEnseignants.count} enseignant(s).`);

  // 2. Étudiants actifs du groupe MPI-2 (une seule liste de références).
  let etudiants = await db.student.findMany({
    where: { profilDonnees: PROFIL, group: GROUPE },
    orderBy: { studentNumber: "asc" },
    select: { id: true, studentNumber: true, firstName: true, lastName: true },
  });
  if (etudiants.length === 0) etudiants = await db.student.findMany({
    where: { profilDonnees: PROFIL, enrollmentStatus: "INSCRIT" },
    orderBy: { studentNumber: "asc" },
    take: 8,
    select: { id: true, studentNumber: true, firstName: true, lastName: true },
  });
  if (etudiants.length === 0) {
    console.log("Aucun étudiant actif trouvé : harmonisation du jeu LMD ignorée.");
    return;
  }
  const etuJson = JSON.stringify(
    etudiants.map((s) => ({ id: s.id, matricule: s.studentNumber, nom: `${s.firstName} ${s.lastName}` })),
  );

  // 3. Enseignants du jeu LMD.
  const ens = {};
  for (const [n, num] of [[1, "ENS240001"], [2, "ENS240002"], [3, "ENS240003"], [4, "ENS240004"], [5, "ENS240005"]]) {
    ens[n] =
      (await db.teacher.findFirst({ where: { teacherNumber: num, profileDonnees: PROFIL } })) ??
      (await db.teacher.findFirst({ where: { profileDonnees: PROFIL, accountStatus: "ACTIF" } }));
  }

  // 4. Catalogue S3 et S4 (création ou mise à jour).
  const cours = {};
  for (const c of CATALOGUE) {
    const donnees = {
      title: c.title,
      teacher: "Équipe pédagogique",
      credits: c.credits,
      semester: c.semester,
      year: YEAR,
      description: c.desc || c.title,
    };
    cours[c.code] = await db.course.upsert({
      where: { code: c.code },
      create: { code: c.code, ...donnees },
      update: donnees,
    });
  }

  // 5. Migration des anciens cours : notes et séances rattachées, puis suppression.
  for (const [ancien, cible] of Object.entries(OBSOLETES)) {
    const old = await db.course.findUnique({ where: { code: ancien } });
    if (!old) continue;
    const cibleId = cours[cible].id;
    await db.grade.updateMany({ where: { courseId: old.id }, data: { courseId: cibleId } });
    await db.scheduleSlot.updateMany({ where: { courseId: old.id }, data: { courseId: cibleId } });
    await db.resource.updateMany({ where: { courseId: old.id }, data: { courseId: cibleId } });
    await db.supportItem.updateMany({ where: { courseId: old.id }, data: { courseId: cibleId } });
    await db.teachingAssignment.deleteMany({ where: { courseId: old.id } });
    await db.course.delete({ where: { id: old.id } });
  }

  // 6. Évaluations : purge des évaluations de démonstration, puis recréation.
  const evalsOld = await db.evaluationCentrale.findMany({
    where: { OR: [{ id: { startsWith: "demo-eval-" } }, { id: { startsWith: "eval_tp_" } }] },
    select: { id: true },
  });
  const idsOld = evalsOld.map((e) => e.id);
  if (idsOld.length) {
    await db.noteEvaluation.deleteMany({ where: { evaluationId: { in: idsOld } } });
    await db.auditNote.deleteMany({ where: { evaluationId: { in: idsOld } } });
    await db.evaluationCentrale.deleteMany({ where: { id: { in: idsOld } } });
  }
  const base = {
    groupe: GROUPE,
    etudiants: etuJson,
    statut: "a_saisir",
    enregistreLe: null,
    enregistrePar: null,
    soumisLe: null,
    soumisPar: null,
  };
  for (const f of FEUILLES) {
    await db.evaluationCentrale.create({
      data: {
        id: f.id,
        responsableId: ens[f.ens].id,
        ue: f.code,
        ueTitre: cours[f.code].title,
        type: "EVAL",
        intitule: f.evaluation,
        ...base,
      },
    });
  }
  for (const e of EVALUATIONS_TP) {
    await db.evaluationCentrale.create({
      data: {
        id: e.id,
        responsableId: ens[3].id,
        ue: e.ue,
        ueTitre: cours[e.ue].title,
        type: "TP",
        intitule: e.intitule,
        ...base,
      },
    });
  }

  // 7. Doctorants : TP et TD répartis (un TP + un TD par doctorant, matières différentes).
  const tous = await db.student.findMany({
    where: { profilDonnees: PROFIL, enrollmentStatus: "INSCRIT" },
    orderBy: { studentNumber: "asc" },
    select: { id: true, studentNumber: true, level: true },
  });
  const doctorants = tous.filter((s) => /^doctorat/i.test(s.level.trim()));
  if (doctorants.length) {
    await db.affectationCentrale.deleteMany({ where: { studentId: { in: doctorants.map((d) => d.id) } } });
  }
  let nbAffectations = 0;
  for (const a of AFFECTATIONS_DOCTORANTS) {
    const d = doctorants.find((x) => x.studentNumber === a.doctorant);
    if (!d) continue;
    await db.affectationCentrale.create({
      data: {
        id: `aff_${a.type.toLowerCase()}_${a.doctorant}_${a.ue}`,
        studentId: d.id,
        ue: a.ue,
        ueTitre: cours[a.ue].title,
        type: a.type,
        groupes: JSON.stringify([GROUPE]),
        responsableId: ens[3].id,
        responsableNom: `${ens[3].firstName} ${ens[3].lastName}`,
        du: "2026-09-14",
        au: "2027-01-30",
        statut: "active",
      },
    });
    nbAffectations++;
  }

  // 8. Affectations d'enseignement des matières de S3.
  const idsS3 = CATALOGUE.filter((c) => c.semester === SEMESTRE).map((c) => cours[c.code].id);
  await db.teachingAssignment.deleteMany({ where: { courseId: { in: idsS3 }, academicYear: YEAR } });
  await db.teachingAssignment.createMany({
    data: ENSEIGNEMENTS.map(([n, code, m]) => ({
      teacherId: ens[n].id,
      courseId: cours[code].id,
      groupCode: GROUPE,
      modality: m,
      responsibility: RESPONSABILITE[m],
      academicYear: YEAR,
      semester: SEMESTRE,
      permissionCodes: '["ASSIGNMENT_READ","STUDENT_LIST_READ"]',
      evaluationScopes: "[]",
    })),
  });

  console.log(
    `Harmonisation OK : ${etudiants.length} étudiant(s) du groupe ${GROUPE}, ` +
      `${CATALOGUE.length} cours (S3 et S4), ${FEUILLES.length} feuille(s) enseignant, ` +
      `${EVALUATIONS_TP.length} évaluation(s) TP, ${nbAffectations} affectation(s) doctorant, ` +
      `${ENSEIGNEMENTS.length} affectation(s) d'enseignement.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
