import { db } from "@/lib/db";
import { ErreurApi } from "@/features/encadrement/server/http";
import { DEMO_EVALUATIONS, DEMO_STUDENTS } from "./demo-data";

export type StatutFeuille = "a_saisir" | "enregistre" | "soumis";
export type EtatFeuilleEnseignant = { statut: StatutFeuille; notes: Record<string, number | null> };

/** Type dédié : les feuilles enseignant ne se mélangent pas aux évaluations TP des doctorants. */
const TYPE_FEUILLE = "EVAL";

function statutRow(s: string): StatutFeuille {
  return s === "soumis" ? "soumis" : s === "enregistre" ? "enregistre" : "a_saisir";
}

function evaluationDemo(evaluationId: string) {
  const ev = DEMO_EVALUATIONS.find((e) => e.id === evaluationId);
  if (!ev) throw new ErreurApi(404, "EVALUATION_INTROUVABLE", "Cette évaluation n'existe pas.");
  return ev;
}

export async function getEtatFeuilleEnseignant(evaluationId: string): Promise<EtatFeuilleEnseignant> {
  if (!DEMO_EVALUATIONS.some((e) => e.id === evaluationId)) return { statut: "a_saisir", notes: {} };
  const row = await db.evaluationCentrale.findFirst({ where: { id: evaluationId, type: TYPE_FEUILLE } });
  if (!row) return { statut: "a_saisir", notes: {} };
  const lignes = await db.noteEvaluation.findMany({ where: { evaluationId } });
  const notes: Record<string, number | null> = {};
  for (const l of lignes) notes[l.etudiantId] = l.valeur;
  return { statut: statutRow(row.statut), notes };
}

function valeursPropres(valeurs: Record<string, number | null>): Record<string, number | null> {
  const res: Record<string, number | null> = {};
  for (const s of DEMO_STUDENTS) {
    const v = valeurs[s.number];
    if (v === undefined) continue;
    if (v !== null && (typeof v !== "number" || Number.isNaN(v) || v < 0 || v > 20)) {
      throw new ErreurApi(422, "VALIDATION", "Les notes sont comprises entre 0 et 20.");
    }
    res[s.number] = v === null ? null : Math.round(v * 100) / 100;
  }
  return res;
}

async function ecrireFeuille(
  teacherId: string,
  evaluationId: string,
  valeurs: Record<string, number | null>,
  statutFinal: "enregistre" | "soumis",
): Promise<EtatFeuilleEnseignant> {
  const ev = evaluationDemo(evaluationId);
  const row = await db.evaluationCentrale.findFirst({ where: { id: evaluationId, type: TYPE_FEUILLE } });
  if (row?.statut === "soumis") {
    throw new ErreurApi(409, "EVALUATION_SOUMISE", "Cette feuille a déjà été transmise.");
  }
  const propres = valeursPropres(valeurs);
  const maintenant = new Date();
  const etudiants = JSON.stringify(
    DEMO_STUDENTS.map((s) => ({ id: s.number, matricule: s.number, nom: `${s.lastName} ${s.firstName}` })),
  );
  const envoi = statutFinal === "soumis" ? { soumisLe: maintenant, soumisPar: teacherId } : {};
  await db.$transaction(async (tx) => {
    await tx.evaluationCentrale.upsert({
      where: { id: evaluationId },
      create: {
        id: evaluationId,
        responsableId: teacherId,
        ue: ev.code,
        ueTitre: ev.course,
        type: TYPE_FEUILLE,
        groupe: ev.group,
        intitule: ev.evaluation,
        etudiants,
        statut: statutFinal,
        enregistreLe: maintenant,
        enregistrePar: teacherId,
        ...envoi,
      },
      update: { statut: statutFinal, enregistreLe: maintenant, enregistrePar: teacherId, ...envoi },
    });
    for (const [etudiantId, valeur] of Object.entries(propres)) {
      await tx.noteEvaluation.upsert({
        where: { evaluationId_etudiantId: { evaluationId, etudiantId } },
        create: { evaluationId, etudiantId, valeur, updatedBy: teacherId },
        update: { valeur, updatedBy: teacherId },
      });
    }
    await tx.auditNote.create({
      data: {
        evaluationId,
        action: statutFinal === "soumis" ? "soumettre" : "enregistrer",
        acteurId: teacherId,
        acteurRole: "enseignant",
        details: JSON.stringify(propres).slice(0, 2000),
      },
    });
  });
  const lignes = await db.noteEvaluation.findMany({ where: { evaluationId } });
  const notes: Record<string, number | null> = {};
  for (const l of lignes) notes[l.etudiantId] = l.valeur;
  return { statut: statutFinal, notes };
}

export function enregistrerFeuilleEnseignant(teacherId: string, evaluationId: string, valeurs: Record<string, number | null>) {
  return ecrireFeuille(teacherId, evaluationId, valeurs, "enregistre");
}

export function soumettreFeuilleEnseignant(teacherId: string, evaluationId: string, valeurs: Record<string, number | null>) {
  return ecrireFeuille(teacherId, evaluationId, valeurs, "soumis");
}
