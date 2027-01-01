import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { hashPasswordAsync, verifyPasswordAsync } from "@/lib/password";

export type ActeurType = "ETUDIANT" | "ENSEIGNANT";
export type DecisionReinitialisation = "accepter" | "refuser";

/** Réponse unique aux demandes « mot de passe oublié » (compte existant ou non). */
export const MESSAGE_DEMANDE_ENREGISTREE =
  "Si les informations correspondent à un compte, votre demande est enregistrée. L'administration vérifiera votre identité. Aucun mot de passe n'est envoyé automatiquement.";

export const LONGUEUR_MIN_MOT_DE_PASSE = 10;
const LIMITE_DEMANDES_PAR_HEURE = 5;
const EXPIRATION_PROVISOIRE_DEFAUT_MS = 48 * 60 * 60 * 1000;

function normEmail(value: string): string {
  return value.trim().toLowerCase();
}

function emailValide(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export type CompteTrouve = {
  acteurType: ActeurType;
  acteurId: string;
  identifiant: string;
  nom: string;
  prenom: string;
  email: string;
  personalEmail: string | null;
};

/**
 * Retrouve un compte étudiant (matricule, e-mail) ou enseignant (numéro, e-mail).
 * Le mot de passe n'est jamais retourné ici.
 */
export async function trouverCompte(identifiant: string): Promise<CompteTrouve | null> {
  const brut = identifiant.trim();
  if (!brut) return null;
  const lower = brut.toLowerCase();
  const upper = brut.toUpperCase();
  const student = await db.student.findFirst({
    where: { OR: [{ studentNumber: brut }, { studentNumber: upper }, { email: lower }] },
    select: {
      id: true,
      studentNumber: true,
      firstName: true,
      lastName: true,
      email: true,
      personalEmail: true,
    },
  });
  if (student) {
    return {
      acteurType: "ETUDIANT",
      acteurId: student.id,
      identifiant: student.studentNumber,
      nom: student.lastName,
      prenom: student.firstName,
      email: student.email,
      personalEmail: student.personalEmail,
    };
  }
  const teacher = await db.teacher.findFirst({
    where: { OR: [{ teacherNumber: upper }, { teacherNumber: brut }, { email: lower }] },
    select: {
      id: true,
      teacherNumber: true,
      firstName: true,
      lastName: true,
      email: true,
      personalEmail: true,
    },
  });
  if (teacher) {
    return {
      acteurType: "ENSEIGNANT",
      acteurId: teacher.id,
      identifiant: teacher.teacherNumber,
      nom: teacher.lastName,
      prenom: teacher.firstName,
      email: teacher.email,
      personalEmail: teacher.personalEmail,
    };
  }
  return null;
}

export type DemandeReinitialisationInput = {
  nom: string;
  prenom: string;
  identifiant: string;
  emailAcademique: string;
  emailPersonnel: string;
};

export type ResultatDemande = { ok: true; message: string } | { ok: false; message: string };

/**
 * F3/F4/F8 : enregistre la demande dans la file d'attente. Le web n'envoie
 * et ne réinitialise RIEN. La réponse est toujours identique (compte existant
 * ou non). Le signalement compare l'e-mail personnel saisi à celui enregistré
 * à l'inscription par le central ; l'adresse enregistrée n'est jamais affichée.
 */
export async function demanderReinitialisation(
  input: DemandeReinitialisationInput,
): Promise<ResultatDemande> {
  const nom = input.nom.trim();
  const prenom = input.prenom.trim();
  const identifiant = input.identifiant.trim();
  const emailAcademique = input.emailAcademique.trim();
  const emailPersonnel = input.emailPersonnel.trim();

  if (!nom || !prenom || !identifiant) {
    return { ok: false, message: "Renseignez votre nom, votre prénom et votre identifiant ou matricule." };
  }
  if (nom.length > 120 || prenom.length > 120 || identifiant.length > 160) {
    return { ok: false, message: "Informations trop longues." };
  }
  if (!emailValide(emailAcademique) || !emailValide(emailPersonnel)) {
    return { ok: false, message: "Saisissez deux adresses e-mail valides." };
  }

  // Demandes limitées : 5 par heure pour un même identifiant (réponse identique).
  const depuis = new Date(Date.now() - 60 * 60 * 1000);
  const recentes = await db.demandeReinitialisationMotDePasse.count({
    where: { identifiant: { equals: identifiant, mode: "insensitive" }, creeLe: { gte: depuis } },
  });
  if (recentes >= LIMITE_DEMANDES_PAR_HEURE) {
    return { ok: true, message: MESSAGE_DEMANDE_ENREGISTREE };
  }

  const compte = await trouverCompte(identifiant);
  let signalement = false;
  const motifs: string[] = [];
  if (compte) {
    const personnelDiverge =
      !compte.personalEmail || normEmail(emailPersonnel) !== normEmail(compte.personalEmail);
    const academiqueDiverge = normEmail(emailAcademique) !== normEmail(compte.email);
    const identiteDiverge =
      normEmail(nom) !== normEmail(compte.nom) || normEmail(prenom) !== normEmail(compte.prenom);
    if (!compte.personalEmail) motifs.push("aucun e-mail personnel enregistré à l'inscription");
    else if (personnelDiverge) motifs.push("e-mail personnel saisi différent de celui enregistré");
    if (academiqueDiverge) motifs.push("e-mail académique différent du dossier");
    if (identiteDiverge) motifs.push("nom ou prénom différent du dossier");
    signalement = personnelDiverge || academiqueDiverge || identiteDiverge;
  }

  await db.demandeReinitialisationMotDePasse.create({
    data: {
      identifiant,
      nom,
      prenom,
      emailAcademique,
      emailPersonnel,
      acteurType: compte?.acteurType ?? null,
      acteurId: compte?.acteurId ?? null,
      statut: "en_attente",
      signalement,
      signalementMotif: motifs.length ? motifs.join(" ; ") : null,
    },
  });

  return { ok: true, message: MESSAGE_DEMANDE_ENREGISTREE };
}

export type DemandeView = {
  id: string;
  identifiant: string;
  nom: string;
  prenom: string;
  emailAcademique: string;
  /** E-mail personnel SAISI dans le formulaire (jamais celui enregistré). */
  emailPersonnel: string;
  statut: "en_attente" | "acceptee" | "refusee";
  signalement: boolean;
  signalementMotif: string | null;
  creeLe: string;
  traiteeLe: string | null;
};

function versDemandeView(d: {
  id: string;
  identifiant: string;
  nom: string;
  prenom: string;
  emailAcademique: string;
  emailPersonnel: string;
  statut: string;
  signalement: boolean;
  signalementMotif: string | null;
  creeLe: Date;
  traiteeLe: Date | null;
}): DemandeView {
  return {
    id: d.id,
    identifiant: d.identifiant,
    nom: d.nom,
    prenom: d.prenom,
    emailAcademique: d.emailAcademique,
    emailPersonnel: d.emailPersonnel,
    statut: d.statut as DemandeView["statut"],
    signalement: d.signalement,
    signalementMotif: d.signalementMotif,
    creeLe: d.creeLe.toISOString(),
    traiteeLe: d.traiteeLe ? d.traiteeLe.toISOString() : null,
  };
}

/** File d'attente lue par le central (point d'accès authentifié). */
export async function listerDemandes(statut?: string | null): Promise<DemandeView[]> {
  const rows = await db.demandeReinitialisationMotDePasse.findMany({
    where: statut && ["en_attente", "acceptee", "refusee"].includes(statut) ? { statut } : undefined,
    orderBy: { creeLe: "asc" },
    take: 200,
  });
  return rows.map(versDemandeView);
}

/** Décision du central : accepter (sans réinitialiser ici) ou refuser. */
export async function deciderDemande(
  id: string,
  decision: DecisionReinitialisation,
  traiteePar: string | null = null,
): Promise<{ ok: true; demande: DemandeView } | { ok: false; code: "INTROUVABLE" | "DEJA_TRAITEE" }> {
  const d = await db.demandeReinitialisationMotDePasse.findUnique({ where: { id } });
  if (!d) return { ok: false, code: "INTROUVABLE" };
  if (d.statut !== "en_attente") return { ok: false, code: "DEJA_TRAITEE" };
  const maj = await db.demandeReinitialisationMotDePasse.update({
    where: { id },
    data: {
      statut: decision === "accepter" ? "acceptee" : "refusee",
      traiteeLe: new Date(),
      traiteePar,
    },
  });
  return { ok: true, demande: versDemandeView(maj) };
}

/**
 * F5/F6 : applique un mot de passe provisoire transmis par le central.
 * Le mot de passe est haché immédiatement (jamais stocké en clair), les
 * sessions sont fermées et le changement redevient obligatoire.
 */
export async function reinitialiserMotDePasse(
  acteurType: ActeurType,
  acteurId: string,
  motDePasseProvisoire: string,
  expireLe: Date,
): Promise<void> {
  if (motDePasseProvisoire.length < LONGUEUR_MIN_MOT_DE_PASSE || motDePasseProvisoire.length > 200) {
    throw new Error("Mot de passe provisoire invalide.");
  }
  if (Number.isNaN(expireLe.getTime())) throw new Error("Expiration invalide.");
  const hash = await hashPasswordAsync(motDePasseProvisoire);
  if (acteurType === "ETUDIANT") {
    await db.student.update({
      where: { id: acteurId },
      data: { passwordHash: hash, mustChangePassword: true, passwordExpiresAt: expireLe },
    });
    await db.studentSession.updateMany({
      where: { studentId: acteurId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } else {
    await db.teacher.update({
      where: { id: acteurId },
      data: { passwordHash: hash, mustChangePassword: true, passwordExpiresAt: expireLe },
    });
    await db.teacherSession.updateMany({
      where: { teacherId: acteurId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  await db.sessionChangementMotDePasse.deleteMany({ where: { acteurType, acteurId } });
}

export type ResultatChangement =
  | { ok: true }
  | { ok: false; message: string };

/**
 * F2 : changement obligatoire du mot de passe provisoire.
 * Nouveau + confirmation, 10 caractères minimum, différent du provisoire.
 */
export async function changerMotDePasse(
  acteurType: ActeurType,
  acteurId: string,
  nouveau: string,
  confirmation: string,
): Promise<ResultatChangement> {
  if (nouveau.length < LONGUEUR_MIN_MOT_DE_PASSE) {
    return { ok: false, message: `Le nouveau mot de passe doit contenir au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.` };
  }
  if (nouveau.length > 200) {
    return { ok: false, message: "Le nouveau mot de passe est trop long." };
  }
  if (nouveau !== confirmation) {
    return { ok: false, message: "Le nouveau mot de passe et sa confirmation ne correspondent pas." };
  }
  const compte =
    acteurType === "ETUDIANT"
      ? await db.student.findUnique({ where: { id: acteurId }, select: { id: true, passwordHash: true, mustChangePassword: true } })
      : await db.teacher.findUnique({ where: { id: acteurId }, select: { id: true, passwordHash: true, mustChangePassword: true } });
  if (!compte) return { ok: false, message: "Compte introuvable." };
  if (!compte.mustChangePassword) {
    return { ok: false, message: "Aucun changement de mot de passe n'est en cours pour ce compte." };
  }
  if (await verifyPasswordAsync(nouveau, compte.passwordHash)) {
    return { ok: false, message: "Le nouveau mot de passe doit être différent du mot de passe provisoire." };
  }
  const hash = await hashPasswordAsync(nouveau);
  if (acteurType === "ETUDIANT") {
    await db.student.update({
      where: { id: acteurId },
      data: { passwordHash: hash, mustChangePassword: false, passwordExpiresAt: null },
    });
    await db.studentSession.updateMany({
      where: { studentId: acteurId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } else {
    await db.teacher.update({
      where: { id: acteurId },
      data: { passwordHash: hash, mustChangePassword: false, passwordExpiresAt: null },
    });
    await db.teacherSession.updateMany({
      where: { teacherId: acteurId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  await db.sessionChangementMotDePasse.deleteMany({ where: { acteurType, acteurId } });
  return { ok: true };
}

/** Expiration du provisoire : renvoie true si le provisoire est encore valide. */
export function provisoireValide(expiresAt: Date | null, maintenant: Date = new Date()): boolean {
  if (!expiresAt) return true;
  return expiresAt.getTime() > maintenant.getTime();
}

/**
 * Central simulé en démonstration (F7). Uniquement hors mode central HTTP.
 * Accepte/refuse la demande ; si acceptée, génère un provisoire aléatoire,
 * l'applique (haché), envoie l'e-mail UNIQUEMENT à l'e-mail personnel
 * enregistré à l'inscription, prévient l'adresse académique, et ne conserve
 * jamais le mot de passe en clair en base ni dans le journal simulé.
 * Le provisoire généré est retourné uniquement en mémoire (tests/démo).
 */
export async function simulerDecisionCentrale(
  id: string,
  decision: DecisionReinitialisation,
): Promise<
  | { ok: true; statut: "acceptee" | "refusee"; provisoire?: string; expiration?: string; emailEnvoye?: boolean }
  | { ok: false; code: "INTROUVABLE" | "DEJA_TRAITEE" | "INDISPONIBLE" }
> {
  if (process.env.NODE_ENV === "production") {
    return { ok: false, code: "INDISPONIBLE" };
  }
  if ((process.env.CENTRAL_CLIENT ?? "local") === "http") {
    return { ok: false, code: "INDISPONIBLE" };
  }
  const d = await db.demandeReinitialisationMotDePasse.findUnique({ where: { id } });
  if (!d) return { ok: false, code: "INTROUVABLE" };
  if (d.statut !== "en_attente") return { ok: false, code: "DEJA_TRAITEE" };

  const decisionPrise = await deciderDemande(id, decision, "central-simule");
  if (!decisionPrise.ok) return { ok: false, code: decisionPrise.code };
  if (decision === "refuser") return { ok: true, statut: "refusee" };

  if (!d.acteurType || !d.acteurId) return { ok: true, statut: "acceptee", emailEnvoye: false };
  const acteurType = d.acteurType as ActeurType;

  // Adresse d'envoi : uniquement l'e-mail personnel enregistré à l'inscription
  // (jamais celui saisi dans le formulaire).
  const compte =
    acteurType === "ETUDIANT"
      ? await db.student.findUnique({ where: { id: d.acteurId }, select: { email: true, personalEmail: true } })
      : await db.teacher.findUnique({ where: { id: d.acteurId }, select: { email: true, personalEmail: true } });
  if (!compte) return { ok: true, statut: "acceptee", emailEnvoye: false };

  const provisoire = randomBytes(9).toString("base64url");
  const expiration = new Date(Date.now() + EXPIRATION_PROVISOIRE_DEFAUT_MS);
  await reinitialiserMotDePasse(acteurType, d.acteurId, provisoire, expiration);

  let emailEnvoye = false;
  if (compte.personalEmail) {
    await db.emailSimule.create({
      data: {
        destinataire: compte.personalEmail,
        objet: "Nouveau mot de passe provisoire",
        corps:
          "Le central a généré un nouveau mot de passe provisoire. Le contenu secret n'est jamais conservé en base. Changez-le à votre prochaine connexion.",
        type: "mot_de_passe_provisoire",
      },
    });
    emailEnvoye = true;
  } else {
    // Pas d'e-mail personnel enregistré : aucun envoi, signalement administration.
    await db.demandeReinitialisationMotDePasse.update({
      where: { id },
      data: {
        signalement: true,
        signalementMotif: "aucun e-mail personnel enregistré : envoi impossible",
      },
    });
  }
  await db.emailSimule.create({
    data: {
      destinataire: compte.email,
      objet: "Réinitialisation de votre mot de passe",
      corps:
        "Un nouveau mot de passe provisoire a été envoyé à l'adresse personnelle enregistrée à votre inscription. Aucun mot de passe n'est transmis à cette adresse académique.",
      type: "information",
    },
  });
  return { ok: true, statut: "acceptee", provisoire, expiration: expiration.toISOString(), emailEnvoye };
}
