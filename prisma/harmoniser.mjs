/**
 * Harmonisation des comptes et des évaluations (à lancer une fois sur le serveur).
 *   1. Met le même mot de passe (Maiga@227) à tous les comptes étudiants,
 *      doctorants et enseignants.
 *   2. Aligne les feuilles de notes de l'enseignant et les évaluations TP du
 *      doctorant sur les vrais cours (MAT3011, MAT3012, MAT3014) et sur les
 *      étudiants actifs du groupe MPI-2.
 *   3. Donne aux doctorants actifs une affectation TP sur MAT3014 (groupe MPI-2).
 * Le script est idempotent : on peut le relancer sans risque.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile(".env");
} catch {
  // Pas de fichier .env : la variable DATABASE_URL est déjà dans l'environnement.
}

const db = new PrismaClient();
const MOT_DE_PASSE = "Maiga@227";
const GROUPE = "Groupe MPI-2";
const PROFIL = "UNIVERSITE_LMD";

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const FEUILLES = [
  { id: "demo-eval-01", code: "MAT3011", matiere: "Suites et séries", evaluation: "Contrôle continu" },
  { id: "demo-eval-02", code: "MAT3012", matiere: "Intégrales généralisées", evaluation: "Examen" },
  { id: "demo-eval-03", code: "MAT3014", matiere: "Algèbre linéaire", evaluation: "Examen" },
];
const EVALUATIONS_TP = [
  { id: "eval_tp_1", ue: "MAT3014", ueTitre: "Algèbre linéaire", intitule: "TP 1 — Matrices" },
  { id: "eval_tp_2", ue: "MAT3014", ueTitre: "Algèbre linéaire", intitule: "TP 2 — Applications linéaires" },
];

async function main() {
  // 1. Même mot de passe pour tous les comptes.
  const hash = hashPassword(MOT_DE_PASSE);
  const nbEtudiants = await db.student.updateMany({ data: { passwordHash: hash } });
  const nbEnseignants = await db.teacher.updateMany({ data: { passwordHash: hash } });
  console.log(`Mots de passe mis à jour : ${nbEtudiants.count} étudiant(s), ${nbEnseignants.count} enseignant(s).`);

  // 2. Étudiants actifs du groupe MPI-2.
  let etudiants = await db.student.findMany({
    where: { profilDonnees: PROFIL, group: GROUPE },
    orderBy: { studentNumber: "asc" },
    select: { id: true, studentNumber: true, firstName: true, lastName: true },
  });
  if (etudiants.length === 0) {
    etudiants = await db.student.findMany({
      where: { profilDonnees: PROFIL, enrollmentStatus: "INSCRIT" },
      orderBy: { studentNumber: "asc" },
      take: 8,
      select: { id: true, studentNumber: true, firstName: true, lastName: true },
    });
  }
  if (etudiants.length === 0) {
    console.log("Aucun étudiant actif trouvé : harmonisation des évaluations ignorée.");
    return;
  }
  const etuJson = JSON.stringify(
    etudiants.map((s) => ({ id: s.id, matricule: s.studentNumber, nom: `${s.firstName} ${s.lastName}` })),
  );

  const teacher1 =
    (await db.teacher.findFirst({ where: { teacherNumber: "ENS240001", profileDonnees: PROFIL } })) ??
    (await db.teacher.findFirst({ where: { profileDonnees: PROFIL, accountStatus: "ACTIF" } }));
  const teacher3 =
    (await db.teacher.findFirst({ where: { teacherNumber: "ENS240003", profileDonnees: PROFIL } })) ?? teacher1;

  const idsEvaluations = [...FEUILLES.map((f) => f.id), ...EVALUATIONS_TP.map((e) => e.id)];
  // Les anciennes notes de démonstration utilisaient des étudiants fictifs :
  // on repart d'une feuille vierge pour ces évaluations.
  await db.auditNote.deleteMany({ where: { evaluationId: { in: idsEvaluations } } });
  await db.noteEvaluation.deleteMany({ where: { evaluationId: { in: idsEvaluations } } });

  // 3. Feuilles de l'enseignant.
  for (const f of FEUILLES) {
    const cours = await db.course.findFirst({ where: { code: f.code } });
    const ueTitre = cours?.title ?? f.matiere;
    const donnees = {
      responsableId: teacher1.id,
      ue: f.code,
      ueTitre,
      type: "EVAL",
      groupe: GROUPE,
      intitule: f.evaluation,
      etudiants: etuJson,
      statut: "a_saisir",
      enregistreLe: null,
      enregistrePar: null,
      soumisLe: null,
      soumisPar: null,
    };
    await db.evaluationCentrale.upsert({
      where: { id: f.id },
      create: { id: f.id, ...donnees },
      update: donnees,
    });
  }

  // 4. Évaluations TP du doctorant.
  for (const e of EVALUATIONS_TP) {
    const donnees = {
      responsableId: teacher1.id,
      ue: e.ue,
      ueTitre: e.ueTitre,
      type: "TP",
      groupe: GROUPE,
      intitule: e.intitule,
      etudiants: etuJson,
      statut: "a_saisir",
      enregistreLe: null,
      enregistrePar: null,
      soumisLe: null,
      soumisPar: null,
    };
    await db.evaluationCentrale.upsert({
      where: { id: e.id },
      create: { id: e.id, ...donnees },
      update: donnees,
    });
  }

  // 5. Affectation TP des doctorants actifs sur MAT3014 (groupe MPI-2).
  const tous = await db.student.findMany({
    where: { profilDonnees: PROFIL, enrollmentStatus: "INSCRIT" },
    orderBy: { studentNumber: "asc" },
    select: { id: true, studentNumber: true, level: true },
  });
  const doctorants = tous.filter((s) => /^doctorat/i.test(s.level.trim()));
  let nbAffectations = 0;
  for (const d of doctorants) {
    const donnees = {
      ue: "MAT3014",
      ueTitre: "Algèbre linéaire",
      type: "TP",
      groupes: JSON.stringify([GROUPE]),
      responsableId: teacher3.id,
      responsableNom: `${teacher3.firstName} ${teacher3.lastName}`,
      du: "2026-09-14",
      au: "2027-01-30",
      statut: "active",
    };
    const aff = await db.affectationCentrale.findFirst({ where: { studentId: d.id, type: "TP" } });
    if (aff) {
      await db.affectationCentrale.update({ where: { id: aff.id }, data: donnees });
    } else {
      await db.affectationCentrale.create({
        data: { id: `aff_tp_${d.studentNumber}`, studentId: d.id, ...donnees },
      });
    }
    nbAffectations++;
  }

  console.log(
    `Harmonisation OK : ${etudiants.length} étudiant(s) du groupe ${GROUPE}, ` +
      `${FEUILLES.length} feuille(s) enseignant, ${EVALUATIONS_TP.length} évaluation(s) TP, ` +
      `${nbAffectations} affectation(s) doctorant.`,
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
