import { validateHref } from "./notifications";
import {
  echeanceJustification,
  evaluerAbsences,
  type ModaliteAbsence,
  type PolitiqueAbsences,
  type StatutAbsenceLmd,
} from "./absences-rules";

/** Message affiché quand aucune politique d'absences n'est configurée. */
export const MESSAGE_POLITIQUE_NON_CONFIGUREE = "Politique d'absences non configurée.";
import type { PrismaClient } from "@prisma/client";

/**
 * Traitement LMD des justificatifs (prompt 2/2, étape 3) — SERVEUR seul.
 *
 * Le profil école garde son traitement dans `justifyAbsenceAction`
 * (screen école inchangé). Ici :
 * - dépôt : délai vérifié par le serveur (409 après l'échéance, sauf
 *   dérogation du secrétariat), au moins 1 pièce, motif imposé ;
 * - statut EN_ATTENTE ; la scolarité accepte (JUSTIFIEE) ou refuse
 *   avec motif (REFUSEE) ;
 * - chaque changement recadre les compteurs par (étudiant, ECUE,
 *   modalité) via `evaluerAbsences`, écrit le journal d'audit et
 *   notifie l'étudiant (dedupeKey idempotente par absence + action).
 * Aucune couleur, aucun écran ici : seulement les règles et la base.
 */

export type MotifJustificationLmd = {
  /** Code stocké sur l'absence (justificatifCode), ou AUTRE. */
  code: string;
  label: string;
  /** Code du justificatif recevable correspondant (null pour « Autre »). */
  pieceCode: string | null;
};

/** Motifs imposés de la fenêtre « Justifier » (étape 3). */
export const MOTIFS_JUSTIFICATION_LMD: MotifJustificationLmd[] = [
  { code: "CERTIFICAT_MEDICAL", label: "Maladie (certificat médical)", pieceCode: "CERTIFICAT_MEDICAL" },
  { code: "ACTE_DECES_PARENT_PROCHE", label: "Décès d'un proche (acte de décès)", pieceCode: "ACTE_DECES_PARENT_PROCHE" },
  { code: "CONVOCATION_OFFICIELLE", label: "Convocation officielle", pieceCode: "CONVOCATION_OFFICIELLE" },
  { code: "AUTRE", label: "Autre (examiné par la scolarité)", pieceCode: null },
];

/** Texte sous « Pièces justificatives » (étape 3), délai selon la modalité. */
export function textePiecesLmd(delaiH: number | null): string {
  const base =
    "Certificat médical délivré ou visé par le service médical de l'université ou un centre de santé public ; " +
    "acte de décès d'un parent proche ; convocation officielle.";
  return delaiH !== null ? `${base} À déposer sous ${delaiH} h.` : base;
}

/** Message si la pièce papier originale est exigée (réglage de la politique). */
export function texteOriginalLmd(delaiH: number | null): string {
  return delaiH !== null
    ? `Original à remettre au secrétariat sous ${delaiH} h`
    : "Original à remettre au secrétariat";
}

export type DecisionTraitement =
  | { ok: true; statut: StatutAbsenceLmd; message: string | null }
  | { ok: false; status: number; error: string };

/**
 * Décision PURE du dépôt (testée sans base) :
 * - motif inconnu ou pièce manquante → 400 ;
 * - passé l'échéance serveur et sans dérogation → 409 ;
 * - absence non justifiable (déjà traitée) → 409.
 */
export function decisionDepotLmd(args: {
  statutActuel: StatutAbsenceLmd | null;
  motifCode: string;
  nbPieces: number;
  echeance: Date | null;
  maintenant: Date;
  derogation: boolean;
}): DecisionTraitement {
  if (!MOTIFS_JUSTIFICATION_LMD.some((m) => m.code === args.motifCode)) {
    return { ok: false, status: 400, error: "Motif inconnu." };
  }
  if (args.nbPieces < 1) {
    return { ok: false, status: 400, error: "Ajoutez au moins une pièce justificative." };
  }
  if (args.statutActuel && args.statutActuel !== "NON_JUSTIFIEE") {
    return { ok: false, status: 409, error: "Cette absence a déjà été traitée." };
  }
  if (!args.derogation && args.echeance && args.maintenant.getTime() > args.echeance.getTime()) {
    return {
      ok: false,
      status: 409,
      error: "Délai dépassé : contactez le secrétariat.",
    };
  }
  return { ok: true, statut: "EN_ATTENTE", message: null };
}

/**
 * Décision PURE de la scolarité (testée sans base) :
 * - accepte → JUSTIFIEE (le recalcul lève la sanction si le seuil retombe) ;
 * - refuse sans motif → 400 ; refuse → REFUSEE ;
 * - absence pas en attente → 409.
 */
export function decisionScolariteLmd(args: {
  statutActuel: StatutAbsenceLmd | null;
  decision: "ACCEPTE" | "REFUSE";
  motifRefus: string;
}): DecisionTraitement {
  if (args.statutActuel !== "EN_ATTENTE") {
    return { ok: false, status: 409, error: "Aucun justificatif en attente pour cette absence." };
  }
  if (args.decision === "ACCEPTE") {
    return { ok: true, statut: "JUSTIFIEE", message: null };
  }
  const motif = args.motifRefus.trim();
  if (!motif) {
    return { ok: false, status: 400, error: "Indiquez le motif du refus." };
  }
  return { ok: true, statut: "REFUSEE", message: motif };
}

/** Compteur existant → forme d'évaluation (pour comparer avant/après). */
export type CompteurStocke = {
  ecueCode: string;
  modalite: string;
  tolerance: number | null;
  consequence: string | null;
};

/** Avant/après d'un recalcul : la sanction est levée si la conséquence disparaît. */
export function sanctionLevee(
  avant: { consequence: string | null } | null | undefined,
  apres: { consequence: string | null } | null | undefined,
): boolean {
  const a = avant?.consequence;
  const b = apres?.consequence;
  return !!a && a !== "AUCUNE" && (!b || b === "AUCUNE");
}

/** Notification via la base passée (même règles que src/lib/notifications.ts). */
async function notifier(
  db: Db,
  args: {
    studentId: string;
    type: string;
    title: string;
    body: string;
    link?: string;
    important?: boolean;
    dedupeKey: string;
  },
): Promise<void> {
  try {
    await db.notification.create({
      data: {
        studentId: args.studentId,
        type: args.type,
        title: args.title,
        body: args.body,
        link: validateHref(args.link ?? null),
        important: args.important ?? false,
        dedupeKey: args.dedupeKey,
      },
    });
  } catch {
    return; // dedupeKey déjà présente : idempotent.
  }
  await db.student.update({
    where: { id: args.studentId },
    data: { unreadNotifs: { increment: 1 } },
  });
}

type Db = PrismaClient;

type LigneAbsence = {
  id: string;
  ecueCode: string | null;
  modalite: string | null;
  statutLmd: string | null;
  enregistreeLe: Date | null;
  date: Date;
};

/**
 * Recalcule et stocke les compteurs de TOUTES les absences LMD de
 * l'étudiant (l'évaluation de la politique, côté serveur, à l'écriture),
 * puis retourne si la sanction est levée.
 * `consequenceAvantOverride` : conséquence lue AVANT cette absence
 * (si elle comptait encore). Sert à l'acceptation : l'absence EN_ATTENTE
 * ne compte déjà plus, donc sans cette valeur la levée serait invisible.
 */
async function recalculerCompteursLmd(
  db: Db,
  studentId: string,
  politique: PolitiqueAbsences | null,
  couple: { ecueCode: string; modalite: ModaliteAbsence },
  maintenant: Date,
  consequenceAvantOverride?: string | null,
): Promise<{ levee: boolean }> {
  // Sans configuration : aucune sanction n'est calculée et aucun compteur,
  // aucune absence ni sanction existante n'est supprimé ou modifié.
  if (!politique) return { levee: false };
  const lignes: LigneAbsence[] = await db.absence.findMany({
    where: { studentId, annule: false, statutLmd: { not: null } },
    select: { id: true, ecueCode: true, modalite: true, statutLmd: true, enregistreeLe: true, date: true },
  });
  const recues = lignes
    .filter((r) => r.ecueCode && r.modalite)
    .map((r) => ({
      ecueCode: r.ecueCode as string,
      modalite: r.modalite as ModaliteAbsence,
      statut: r.statutLmd as StatutAbsenceLmd,
      enregistreeLe: r.enregistreeLe ?? r.date,
    }));
  const avant = await db.compteurAbsence.findUnique({
    where: {
      studentId_ecueCode_modalite: {
        studentId,
        ecueCode: couple.ecueCode,
        modalite: couple.modalite,
      },
    },
  });
  const evaluation = evaluerAbsences(recues, politique, {}, maintenant);
  for (const c of evaluation.compteurs) {
    await db.compteurAbsence.upsert({
      where: {
        studentId_ecueCode_modalite: {
          studentId,
          ecueCode: c.ecueCode,
          modalite: c.modalite,
        },
      },
      update: {
        codeModule: c.codeModule,
        tolerance: c.tolerance,
        nonJustifiees: c.nonJustifiees,
        comptees: c.comptees,
        enAttente: c.enAttente,
        justifiees: c.justifiees,
        refusees: c.refusees,
        consequence: c.consequence,
        defaillant: c.defaillant,
        bloqueValidationMatiere: c.bloqueValidationMatiere,
        bloqueModule: c.bloqueModule,
        bloqueCompensation: c.bloqueCompensation,
        echeanceJustif: c.echeanceJustif,
        delaiDepasse: c.delaiDepasse,
        niveau: c.niveau,
        majLe: maintenant,
      },
      create: {
        studentId,
        ecueCode: c.ecueCode,
        codeModule: c.codeModule,
        modalite: c.modalite,
        tolerance: c.tolerance,
        nonJustifiees: c.nonJustifiees,
        comptees: c.comptees,
        enAttente: c.enAttente,
        justifiees: c.justifiees,
        refusees: c.refusees,
        consequence: c.consequence,
        defaillant: c.defaillant,
        bloqueValidationMatiere: c.bloqueValidationMatiere,
        bloqueModule: c.bloqueModule,
        bloqueCompensation: c.bloqueCompensation,
        echeanceJustif: c.echeanceJustif,
        delaiDepasse: c.delaiDepasse,
        niveau: c.niveau,
        majLe: maintenant,
      },
    });
  }
  // Couple sans compteur après recalcul (tout est justifié) : on le retire.
  const reste = evaluation.compteurs.some(
    (c) => c.ecueCode === couple.ecueCode && c.modalite === couple.modalite,
  );
  if (!reste && avant) {
    await db.compteurAbsence.delete({ where: { id: avant.id } });
  }
  const apres = evaluation.compteurs.find(
    (c) => c.ecueCode === couple.ecueCode && c.modalite === couple.modalite,
  );
  return { levee: sanctionLevee(consequenceAvantOverride !== undefined ? { consequence: consequenceAvantOverride } : avant, apres) };
}

/** Journal d'audit : une ligne par changement de statut LMD. */
async function journaliser(
  db: Db,
  args: {
    absenceId: string;
    studentId: string;
    action: string;
    ancienStatut: string | null;
    nouveauStatut: string;
    motif: string | null;
    par: string;
  },
): Promise<void> {
  await db.auditJustificatif.create({
    data: {
      absenceId: args.absenceId,
      studentId: args.studentId,
      action: args.action,
      ancienStatut: args.ancienStatut,
      nouveauStatut: args.nouveauStatut,
      motif: args.motif,
      par: args.par,
    },
  });
}

/**
 * Dépôt d'un justificatif LMD (fenêtre « Justifier »).
 * Vérifie le délai côté serveur (409 hors délai), passe l'absence en
 * attente, recalcule les compteurs, journalise et notifie.
 */
export async function deposerJustificatifLmd(
  db: Db,
  args: {
    studentId: string;
    absenceId: string;
    motifCode: string;
    nbPieces: number;
    politique: PolitiqueAbsences | null;
    maintenant?: Date;
    /** Dérogation du secrétariat : autorise un dépôt hors délai. */
    derogation?: boolean;
    /** Qui dépose : numéro d'étudiant (audit). Défaut : « étudiant ». */
    par?: string;
  },
): Promise<{ ok: boolean; status: number; error?: string }> {
  const maintenant = args.maintenant ?? new Date();
  if (!args.politique) {
    return { ok: false, status: 409, error: MESSAGE_POLITIQUE_NON_CONFIGUREE };
  }
  const absence = await db.absence.findUnique({ where: { id: args.absenceId } });
  if (!absence || absence.annule || absence.studentId !== args.studentId || !absence.ecueCode || !absence.modalite) {
    return { ok: false, status: 404, error: "Absence introuvable." };
  }
  const modalite = absence.modalite as ModaliteAbsence;
  const regle = args.politique.modalites[modalite];
  const echeance = echeanceJustification(absence.enregistreeLe ?? absence.date, regle);
  const decision = decisionDepotLmd({
    statutActuel: (absence.statutLmd as StatutAbsenceLmd | null) ?? null,
    motifCode: args.motifCode,
    nbPieces: args.nbPieces,
    echeance,
    maintenant,
    derogation: args.derogation ?? false,
  });
  if (!decision.ok) return { ok: false, status: decision.status, error: decision.error };

  const motif = MOTIFS_JUSTIFICATION_LMD.find((m) => m.code === args.motifCode);
  await db.absence.update({
    where: { id: absence.id },
    data: {
      statutLmd: "EN_ATTENTE",
      pending: true,
      justified: false,
      justificatifCode: motif?.code ?? null,
      reason: motif ? motif.label : absence.reason,
    },
  });
  await journaliser(db, {
    absenceId: absence.id,
    studentId: args.studentId,
    action: "DEPOT",
    ancienStatut: absence.statutLmd,
    nouveauStatut: "EN_ATTENTE",
    motif: motif?.label ?? null,
    par: args.par ?? "étudiant",
  });
  await recalculerCompteursLmd(db, args.studentId, args.politique, { ecueCode: absence.ecueCode, modalite }, maintenant);
  await notifier(db, {
    studentId: args.studentId,
    type: "ABSENCE",
    title: "Justificatif déposé",
    body: `Votre justificatif pour l'absence du ${absence.date.toLocaleDateString("fr-FR")} a été transmis à la scolarité.`,
    link: "/absences",
    dedupeKey: `justif-depot:${absence.id}`,
  });
  return { ok: true, status: 200 };
}

/**
 * Décision de la scolarité : accepte (JUSTIFIEE) ou refuse avec motif
 * (REFUSEE). Recalcule les compteurs, journalise, notifie l'étudiant ;
 * en cas d'acceptation qui lève la sanction, une notification « sanction
 * levée » part aussi. CC justifié : neutralisation indiquée dans le motif.
 */
export async function traiterJustificatifLmd(
  db: Db,
  args: {
    absenceId: string;
    decision: "ACCEPTE" | "REFUSE";
    motifRefus?: string;
    politique: PolitiqueAbsences | null;
    maintenant?: Date;
    par?: string;
  },
): Promise<{ ok: boolean; status: number; error?: string; levee?: boolean }> {
  const maintenant = args.maintenant ?? new Date();
  if (!args.politique) {
    return { ok: false, status: 409, error: MESSAGE_POLITIQUE_NON_CONFIGUREE };
  }
  const absence = await db.absence.findUnique({ where: { id: args.absenceId } });
  if (!absence || absence.annule || !absence.ecueCode || !absence.modalite) {
    return { ok: false, status: 404, error: "Absence introuvable." };
  }
  const modalite = absence.modalite as ModaliteAbsence;
  const decision = decisionScolariteLmd({
    statutActuel: (absence.statutLmd as StatutAbsenceLmd | null) ?? null,
    decision: args.decision,
    motifRefus: args.motifRefus ?? "",
  });
  if (!decision.ok) return { ok: false, status: decision.status, error: decision.error };

  const accepte = args.decision === "ACCEPTE";
  const nouveau = decision.statut;
  const detail: string[] = [];
  if (accepte && modalite === "CC") detail.push("Neutralisation ou épreuve de remplacement.");
  if (accepte && args.politique.justificatifOriginalRequis) {
    const regle = args.politique.modalites[modalite];
    detail.push(texteOriginalLmd(regle.delaiJustifH));
  }
  await db.absence.update({
    where: { id: absence.id },
    data: {
      statutLmd: nouveau,
      justified: accepte,
      pending: false,
      reason: accepte
        ? [absence.reason, ...detail].filter(Boolean).join(" — ") || absence.reason
        : `Refusée : ${decision.message}`,
    },
  });
  await journaliser(db, {
    absenceId: absence.id,
    studentId: absence.studentId,
    action: accepte ? "ACCEPTE" : "REFUSE",
    ancienStatut: absence.statutLmd,
    nouveauStatut: nouveau,
    motif: accepte ? null : decision.message,
    par: args.par ?? "scolarité",
  });
  // Levée à l'acceptation : comparer à la conséquence si cette absence
  // comptait encore (refusée) — en attente elle ne compte déjà plus.
  let consequenceSiComptait: string | null | undefined;
  if (accepte) {
    const lignesAvant: LigneAbsence[] = await db.absence.findMany({
      where: { studentId: absence.studentId, annule: false, statutLmd: { not: null } },
      select: { id: true, ecueCode: true, modalite: true, statutLmd: true, enregistreeLe: true, date: true },
    });
    const recuesAvant = lignesAvant
      .filter((r) => r.ecueCode && r.modalite)
      .map((r) => ({
        ecueCode: r.ecueCode as string,
        modalite: r.modalite as ModaliteAbsence,
        statut: (r.id === absence.id ? "REFUSEE" : r.statutLmd) as StatutAbsenceLmd,
        enregistreeLe: r.enregistreeLe ?? r.date,
      }));
    const evAvant = evaluerAbsences(recuesAvant, args.politique, {}, maintenant);
    consequenceSiComptait =
      evAvant.compteurs.find((c) => c.ecueCode === absence.ecueCode && c.modalite === modalite)?.consequence ?? null;
  }
  const { levee } = await recalculerCompteursLmd(
    db,
    absence.studentId,
    args.politique,
    { ecueCode: absence.ecueCode, modalite },
    maintenant,
    consequenceSiComptait,
  );
  const dateTxt = absence.date.toLocaleDateString("fr-FR");
  await notifier(db, {
    studentId: absence.studentId,
    type: "ABSENCE",
    title: accepte ? "Justificatif accepté" : "Justificatif refusé",
    body: accepte
      ? `Votre justificatif pour l'absence du ${dateTxt} a été accepté.${detail.length ? ` ${detail.join(" ")}` : ""}`
      : `Votre justificatif pour l'absence du ${dateTxt} a été refusé : ${decision.message}`,
    link: "/absences",
    important: !accepte,
    dedupeKey: `justif:${accepte ? "accepte" : "refuse"}:${absence.id}`,
  });
  if (levee) {
    await notifier(db, {
      studentId: absence.studentId,
      type: "SANCTION",
      title: "Sanction levée",
      body: `La sanction liée à l'absence du ${dateTxt} est levée.`,
      link: "/absences",
      dedupeKey: `justif-levee:${absence.id}`,
    });
  }
  return { ok: true, status: 200, levee };
}
