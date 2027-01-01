import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { enqueuerSortant } from "@/features/synchronisation/server/sync-service";
import { ErreurApi } from "@/features/encadrement/server/http";
import type {
  EtatFeuilleEnseignant,
  FeuilleEtudiant,
  FeuilleEvaluation,
  StatutFeuille,
} from "@/app/enseignant/notes/types";

export type { EtatFeuilleEnseignant, FeuilleEtudiant, FeuilleEvaluation, StatutFeuille };

function statutRow(s: string): StatutFeuille {
  return s === "soumis" ? "soumis" : s === "enregistre" ? "enregistre" : "a_saisir";
}

const STATUTS_CENTRAUX_VERROU = new Set([
  "en_controle",
  "validee",
  "publiee",
  "annulee",
]);

function statutCentralDe(row: { statutCentral: string | null }): string | null {
  return row.statutCentral?.trim() || null;
}

export function estRejetee(statutCentral: string | null): boolean {
  return statutCentral === "rejetee";
}

/** La saisie est verrouillée dès en_controle (ou validé/publié), sauf rejet. */
export function feuilleVerrouillee(row: {
  statut: string;
  statutCentral: string | null;
}): boolean {
  const central = statutCentralDe(row);
  if (estRejetee(central)) return false;
  return row.statut === "soumis" || (central !== null && STATUTS_CENTRAUX_VERROU.has(central));
}

type EtudiantBrut = { id?: unknown; idCentral?: unknown; matricule?: unknown; nom?: unknown; prenom?: unknown };

function parseLegacyEtudiants(raw: string): EtudiantBrut[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EtudiantBrut[]) : [];
  } catch {
    return [];
  }
}

function splitNom(nom: string): { lastName: string; firstName: string } {
  const parts = nom.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { lastName: nom.trim(), firstName: "" };
  return { lastName: parts[parts.length - 1], firstName: parts.slice(0, -1).join(" ") };
}

function etudiantDepuisBrut(e: EtudiantBrut): FeuilleEtudiant {
  const nomBrut = typeof e.nom === "string" ? e.nom : "";
  if (typeof e.prenom === "string" && e.prenom.trim()) {
    return {
      id: String(e.idCentral ?? e.id ?? e.matricule ?? ""),
      number: String(e.matricule ?? ""),
      lastName: nomBrut.trim(),
      firstName: e.prenom.trim(),
    };
  }
  const { lastName, firstName } = splitNom(nomBrut);
  return {
    id: String(e.idCentral ?? e.id ?? e.matricule ?? ""),
    number: String(e.matricule ?? ""),
    lastName,
    firstName,
  };
}

/**
 * Étudiants d'une évaluation : relation EvaluationEtudiant d'abord, sinon
 * liste JSON reçue du central (jamais de liste de démonstration).
 */
export async function getEtudiantsFeuille(evaluationId: string): Promise<FeuilleEtudiant[]> {
  const rows = await db.evaluationEtudiant.findMany({
    where: { evaluationId },
    include: { student: true },
    orderBy: [{ student: { studentNumber: "asc" } }, { id: "asc" }],
  });
  if (rows.length > 0) {
    return rows.map((r) => ({
      id: r.student.id,
      number: r.student.studentNumber,
      lastName: r.student.lastName,
      firstName: r.student.firstName,
    }));
  }
  const evaluation = await db.evaluationCentrale.findUnique({ where: { id: evaluationId } });
  if (!evaluation) return [];
  const bruts = parseLegacyEtudiants(evaluation.etudiants);
  if (bruts.length === 0) return [];
  const ids = bruts.map((e) => String(e.idCentral ?? e.id ?? "")).filter(Boolean);
  const matricules = bruts.map((e) => String(e.matricule ?? "")).filter(Boolean);
  const reels = await db.student.findMany({
    where: {
      OR: [
        ...(ids.length ? [{ id: { in: ids } }] : []),
        ...(matricules.length ? [{ studentNumber: { in: matricules } }] : []),
      ],
    },
    select: { id: true, studentNumber: true, firstName: true, lastName: true },
  });
  const parId = new Map(reels.map((s) => [s.id, s]));
  const parMatricule = new Map(reels.map((s) => [s.studentNumber, s]));
  return bruts.map((e) => {
    const brut = etudiantDepuisBrut(e);
    const reel =
      parId.get(brut.id) ?? parMatricule.get(brut.number) ?? null;
    if (reel) {
      return {
        id: reel.id,
        number: reel.studentNumber,
        lastName: reel.lastName,
        firstName: reel.firstName,
      };
    }
    return brut;
  });
}

const INCLUDE_PERIODE_FEUILLE = {
  annee: { select: { code: true } },
  semestre: { select: { code: true, libelle: true } },
  ecue: {
    select: {
      ue: { select: { semestre: { select: { code: true, libelle: true, annee: { select: { code: true } } } } } },
    },
  },
} as const;

function versFeuille(
  row: {
    id: string;
    ue: string;
    ueTitre: string;
    intitule: string;
    groupe: string;
    annee?: { code: string } | null;
    semestre?: { code: string; libelle: string } | null;
    ecue?: { ue: { semestre: { code: string; libelle: string; annee: { code: string } } } } | null;
  },
  nbEtudiants: number,
): FeuilleEvaluation {
  const semestreCentral = row.semestre ?? row.ecue?.ue.semestre ?? null;
  return {
    id: row.id,
    code: row.ue,
    course: row.ueTitre,
    evaluation: row.intitule,
    session: /rattrapage/i.test(row.intitule) ? "Rattrapage" : "Ordinaire",
    group: row.groupe,
    students: nbEtudiants,
    year: row.annee?.code ?? row.ecue?.ue.semestre.annee.code ?? null,
    semester: semestreCentral ? (semestreCentral.libelle || semestreCentral.code) : null,
  };
}

/**
 * Nombre d'étudiants par feuille en une requête groupée (pas une requête par
 * feuille). Si la relation EvaluationEtudiant est vide pour une évaluation,
 * on retombe sur la liste JSON legacy, comme getEtudiantsFeuille.
 */
async function compterEtudiantsFeuilles(
  rows: { id: string; etudiants: string }[],
): Promise<Map<string, number>> {
  const ids = rows.map((r) => r.id);
  const groupes = ids.length
    ? await db.evaluationEtudiant.groupBy({
        by: ["evaluationId"],
        where: { evaluationId: { in: ids } },
        _count: { _all: true },
      })
    : [];
  const parEvaluation = new Map(groupes.map((g) => [g.evaluationId, g._count._all]));
  const resultat = new Map<string, number>();
  for (const row of rows) {
    const relation = parEvaluation.get(row.id) ?? 0;
    resultat.set(
      row.id,
      relation > 0 ? relation : parseLegacyEtudiants(row.etudiants).length,
    );
  }
  return resultat;
}

/** Feuilles de l'enseignant connecté (évaluations reçues du central). */
export async function getFeuillesEnseignant(teacherId: string): Promise<FeuilleEvaluation[]> {
  const rows = await db.evaluationCentrale.findMany({
    where: { responsableId: teacherId, annule: false },
    include: INCLUDE_PERIODE_FEUILLE,
    orderBy: { id: "asc" },
  });
  if (rows.length === 0) return [];
  const comptes = await compterEtudiantsFeuilles(rows);
  return rows.map((row) => versFeuille(row, comptes.get(row.id) ?? 0));
}

export async function getFeuilleEnseignant(
  teacherId: string,
  evaluationId: string,
): Promise<FeuilleEvaluation | null> {
  const row = await db.evaluationCentrale.findFirst({
    where: { id: evaluationId, responsableId: teacherId, annule: false },
    include: INCLUDE_PERIODE_FEUILLE,
  });
  if (!row) return null;
  const etudiants = await getEtudiantsFeuille(row.id);
  return versFeuille(row, etudiants.length);
}

export async function getEtatFeuilleEnseignant(evaluationId: string): Promise<EtatFeuilleEnseignant> {
  const row = await db.evaluationCentrale.findFirst({
    where: { id: evaluationId, annule: false },
  });
  const etudiants = row ? await getEtudiantsFeuille(row.id) : [];
  if (!row) {
    return { statut: "a_saisir", statutCentral: null, verrouillee: false, notes: {}, students: [] };
  }
  const lignes = await db.noteEvaluation.findMany({ where: { evaluationId, annule: false } });
  const idVersNumero = new Map<string, string>();
  for (const e of etudiants) idVersNumero.set(e.id, e.number);
  const notes: Record<string, number | null> = {};
  for (const l of lignes) {
    const cle = idVersNumero.get(l.etudiantId) ?? l.etudiantId;
    notes[cle] = l.valeur;
  }
  return {
    statut: statutRow(row.statut),
    statutCentral: statutCentralDe(row),
    verrouillee: feuilleVerrouillee(row),
    notes,
    students: etudiants,
  };
}

function valeursPropres(
  etudiants: FeuilleEtudiant[],
  valeurs: Record<string, number | null>,
): Record<string, number | null> {
  const res: Record<string, number | null> = {};
  for (const s of etudiants) {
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
  const row = await db.evaluationCentrale.findFirst({ where: { id: evaluationId, annule: false } });
  if (!row) {
    throw new ErreurApi(404, "EVALUATION_INTROUVABLE", "Cette évaluation n'existe pas.");
  }
  if (row.responsableId !== teacherId) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas affecté à cette feuille.");
  }
  if (feuilleVerrouillee(row)) {
    throw new ErreurApi(
      409,
      "EVALUATION_VERROUILLEE",
      "La saisie est verrouillée : cette évaluation est en contrôle ou validée.",
    );
  }
  const etudiants = await getEtudiantsFeuille(evaluationId);
  if (etudiants.length === 0) {
    throw new ErreurApi(
      409,
      "EVALUATION_SANS_ETUDIANT",
      "Aucun étudiant n'est rattaché à cette évaluation. La liste doit venir du central.",
    );
  }
  const propres = valeursPropres(etudiants, valeurs);
  const maintenant = new Date();
  const parNumero = new Map(etudiants.map((e) => [e.number, e]));
  const listeEtudiants = JSON.stringify(
    etudiants.map((s) => ({
      id: s.id,
      matricule: s.number,
      nom: `${s.firstName} ${s.lastName}`.trim(),
    })),
  );
  const ev = { code: row.ue, course: row.ueTitre, evaluation: row.intitule, group: row.groupe };
  const envoi =
    statutFinal === "soumis"
      ? { soumisLe: maintenant, soumisPar: teacherId }
      : { enregistreLe: maintenant, enregistrePar: teacherId };
  await db.$transaction(async (tx) => {
    await tx.evaluationCentrale.update({
      where: { id: evaluationId },
      data: {
        etudiants: listeEtudiants,
        statut: statutFinal,
        ...envoi,
      },
    });
    for (const [numero, valeur] of Object.entries(propres)) {
      const etudiant = parNumero.get(numero);
      if (!etudiant) continue;
      await tx.noteEvaluation.upsert({
        where: { evaluationId_etudiantId: { evaluationId, etudiantId: etudiant.id } },
        create: {
          evaluationId,
          etudiantId: etudiant.id,
          valeur,
          updatedBy: teacherId,
          annule: false,
        },
        update: { valeur, updatedBy: teacherId, annule: false, annuleLe: null },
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
      etudiantId: parNumero.get(numero)?.id ?? numero,
      valeur,
    }));
    await enqueuerSortant(
      {
        cle: `note:${evaluationId}:${randomUUID()}`,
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
          type: row.type,
          version: row.version,
          session: row.session,
          sequence: row.sequence,
          targetType: row.targetType,
          targetId: row.targetId,
          etudiants: listeEtudiants,
          statut: statutFinal === "soumis" ? "en_controle" : "recue",
          notes: notesEnvoyees,
        } as Record<string, unknown>,
      },
      tx,
    );
  });

  const etat = await getEtatFeuilleEnseignant(evaluationId);
  return { ...etat, statut: statutFinal };
}

export function enregistrerFeuilleEnseignant(
  teacherId: string,
  evaluationId: string,
  valeurs: Record<string, number | null>,
) {
  return ecrireFeuille(teacherId, evaluationId, valeurs, "enregistre");
}

export function soumettreFeuilleEnseignant(
  teacherId: string,
  evaluationId: string,
  valeurs: Record<string, number | null>,
) {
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
