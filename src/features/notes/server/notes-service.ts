import "server-only";
import { db } from "@/lib/db";
import { enqueuerSortant } from "@/features/synchronisation/server/sync-service";
import { ErreurApi } from "@/features/encadrement/server/http";
import { publierNotesAuxEtudiants } from "@/lib/publication-notes";
import { DEMO_EVALUATIONS, DEMO_STUDENTS, type DemoEvaluation } from "@/app/enseignant/notes/demo-data";

export type StatutFeuille = "a_saisir" | "enregistre" | "soumis";
export type EtatFeuilleEnseignant = { statut: StatutFeuille; notes: Record<string, number | null> };

/** Type dédié : les feuilles enseignant ne se mélangent pas aux évaluations TP des doctorants. */
const TYPE_FEUILLE = "EVAL";

function statutRow(s: string): StatutFeuille {
  return s === "soumis" ? "soumis" : s === "enregistre" ? "enregistre" : "a_saisir";
}

/** Feuille de l'enseignant connecté (type EVAL, dont il est responsable). */
export async function getFeuillesEnseignant(teacherId: string): Promise<DemoEvaluation[]> {
  const rows = await db.evaluationCentrale.findMany({
    where: { type: TYPE_FEUILLE, responsableId: teacherId },
    orderBy: { id: "asc" },
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.ue,
    course: r.ueTitre,
    evaluation: r.intitule,
    session: /rattrapage/i.test(r.intitule) ? "Rattrapage" : "Ordinaire",
    group: r.groupe,
    students: DEMO_STUDENTS.length,
  }));
}

export async function getFeuilleEnseignant(teacherId: string, evaluationId: string): Promise<DemoEvaluation | null> {
  const tous = await getFeuillesEnseignant(teacherId);
  return tous.find((e) => e.id === evaluationId) ?? null;
}

/** Retrouve les comptes étudiants réels à partir des matricules de la feuille. */
async function etudiantsReels(): Promise<Map<string, { id: string; number: string }>> {
  const rows = await db.student.findMany({
    where: { studentNumber: { in: DEMO_STUDENTS.map((s) => s.number) } },
    select: { id: true, studentNumber: true },
  });
  const map = new Map<string, { id: string; number: string }>();
  for (const r of rows) map.set(r.studentNumber, { id: r.id, number: r.studentNumber });
  return map;
}

export async function getEtatFeuilleEnseignant(evaluationId: string): Promise<EtatFeuilleEnseignant> {
  if (!DEMO_EVALUATIONS.some((e) => e.id === evaluationId)) return { statut: "a_saisir", notes: {} };
  const row = await db.evaluationCentrale.findFirst({ where: { id: evaluationId, type: TYPE_FEUILLE } });
  if (!row) return { statut: "a_saisir", notes: {} };
  const lignes = await db.noteEvaluation.findMany({ where: { evaluationId } });
  const reels = await etudiantsReels();
  const idVersNumero = new Map<string, string>();
  for (const r of reels.values()) idVersNumero.set(r.id, r.number);
  const notes: Record<string, number | null> = {};
  for (const l of lignes) {
    const cle = idVersNumero.get(l.etudiantId) ?? l.etudiantId;
    notes[cle] = l.valeur;
  }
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
  const row = await db.evaluationCentrale.findFirst({ where: { id: evaluationId, type: TYPE_FEUILLE } });
  if (!row) {
    throw new ErreurApi(404, "EVALUATION_INTROUVABLE", "Cette évaluation n'existe pas.");
  }
  if (row.responsableId !== teacherId) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas affecté à cette feuille.");
  }
  if (row.statut === "soumis") {
    throw new ErreurApi(409, "EVALUATION_SOUMISE", "Cette feuille a déjà été transmise.");
  }
  const ev = { code: row.ue, course: row.ueTitre, evaluation: row.intitule, group: row.groupe };
  const propres = valeursPropres(valeurs);
  const reels = await etudiantsReels();
  const maintenant = new Date();
  const etudiants = JSON.stringify(
    DEMO_STUDENTS.map((s) => ({
      id: reels.get(s.number)?.id ?? s.number,
      matricule: s.number,
      nom: `${s.firstName} ${s.lastName}`,
    })),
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
      update: {
        ue: ev.code,
        ueTitre: ev.course,
        groupe: ev.group,
        intitule: ev.evaluation,
        etudiants,
        statut: statutFinal,
        enregistreLe: maintenant,
        enregistrePar: teacherId,
        ...envoi,
      },
    });
    for (const [numero, valeur] of Object.entries(propres)) {
      const etudiantId = reels.get(numero)?.id ?? numero;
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
    const notesEnvoyees = Object.entries(propres).map(([numero, valeur]) => ({
      etudiantId: reels.get(numero)?.id ?? numero,
      valeur,
    }));
    await enqueuerSortant(
      {
        cle: `note:${evaluationId}`,
        entite: "note",
        idCentral: evaluationId,
        operation: "mettre_a_jour",
        donnees: {
          evaluationId,
          teacherId,
          code: ev.code,
          course: ev.course,
          group: ev.group,
          evaluation: ev.evaluation,
          etudiants,
          statut: statutFinal,
          notes: notesEnvoyees,
        } as Record<string, unknown>,
      },
      tx,
    );
  });

  // Transmission = publication immédiate pour les étudiants (validation administrative simulée).
  // À terme, la publication attendra la validation de l'administration.
  if (statutFinal === "soumis") {
    await publierNotesAuxEtudiants(evaluationId);
  }

  const lignes = await db.noteEvaluation.findMany({ where: { evaluationId } });
  const idVersNumero = new Map<string, string>();
  for (const r of reels.values()) idVersNumero.set(r.id, r.number);
  const notes: Record<string, number | null> = {};
  for (const l of lignes) {
    notes[idVersNumero.get(l.etudiantId) ?? l.etudiantId] = l.valeur;
  }
  return { statut: statutFinal, notes };
}

export function enregistrerFeuilleEnseignant(teacherId: string, evaluationId: string, valeurs: Record<string, number | null>) {
  return ecrireFeuille(teacherId, evaluationId, valeurs, "enregistre");
}

export function soumettreFeuilleEnseignant(teacherId: string, evaluationId: string, valeurs: Record<string, number | null>) {
  return ecrireFeuille(teacherId, evaluationId, valeurs, "soumis");
}

/** L'enseignant est-il chargé d'une affectation active sur cette UE ? */
export async function enseignantAffecteUe(teacherId: string, codeUe: string): Promise<boolean> {
  const affectation = await db.teachingAssignment.findFirst({
    where: { teacherId, status: "ACTIVE", course: { code: codeUe } },
    select: { id: true },
  });
  return Boolean(affectation);
}
