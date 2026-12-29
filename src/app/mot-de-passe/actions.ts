"use server";

import { redirect } from "next/navigation";
import { createStudentSession, revokeCurrentStudentSession } from "@/lib/session";
import { createTeacherSession, revokeCurrentTeacherSession } from "@/lib/teacher-session";
import {
  changerMotDePasse,
  demanderReinitialisation,
  MESSAGE_DEMANDE_ENREGISTREE,
} from "@/features/mot-de-passe/server/service";
import {
  lireSessionChangement,
  supprimerSessionChangement,
} from "@/features/mot-de-passe/server/session-changement";

export type EtatDemande = { ok?: boolean; message?: string };

/** F3 : formulaire « Mot de passe oublié ? » → file d'attente (réponse identique). */
export async function demanderReinitialisationAction(
  _prev: EtatDemande,
  formData: FormData,
): Promise<EtatDemande> {
  const resultat = await demanderReinitialisation({
    nom: String(formData.get("nom") ?? ""),
    prenom: String(formData.get("prenom") ?? ""),
    identifiant: String(formData.get("identifiant") ?? ""),
    emailAcademique: String(formData.get("emailAcademique") ?? ""),
    emailPersonnel: String(formData.get("emailPersonnel") ?? ""),
  });
  // Message unique, que le compte existe ou non.
  return { ok: resultat.ok, message: resultat.ok ? MESSAGE_DEMANDE_ENREGISTREE : resultat.message };
}

export type EtatChangement = { error?: string };

/** F2 : changement obligatoire du mot de passe provisoire. */
export async function changerMotDePasseAction(
  _prev: EtatChangement,
  formData: FormData,
): Promise<EtatChangement> {
  const session = await lireSessionChangement();
  if (!session) {
    return { error: "Session expirée. Reconnectez-vous pour changer votre mot de passe." };
  }
  const nouveau = String(formData.get("nouveau") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  const resultat = await changerMotDePasse(session.acteurType, session.acteurId, nouveau, confirmation);
  if (!resultat.ok) return { error: resultat.message };

  await supprimerSessionChangement();
  const remember = false;
  if (session.acteurType === "ENSEIGNANT") {
    await revokeCurrentStudentSession();
    await createTeacherSession(session.acteurId, remember);
    redirect("/enseignant");
  }
  await revokeCurrentTeacherSession();
  await createStudentSession(session.acteurId, remember);
  const { db } = await import("@/lib/db");
  const etudiant = await db.student.findUnique({
    where: { id: session.acteurId },
    select: { level: true },
  });
  redirect(etudiant && /^doctorat/i.test(etudiant.level.trim()) ? "/doctorant" : "/tableau-de-bord");
}

/** Quitte la page de changement obligatoire et revient à la connexion. */
export async function abandonnerChangementAction(): Promise<void> {
  await supprimerSessionChangement();
  redirect("/connexion");
}
