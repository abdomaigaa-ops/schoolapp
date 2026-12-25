"use server";

import { randomUUID } from "node:crypto";
import { forbidden, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStudent } from "@/lib/session";
import { ErreurApi } from "@/features/encadrement/server/http";
import { repondreFil } from "@/features/encadrement/server/mail-service";
import { deposerVersionEtudiant } from "@/features/encadrement/server/documents-service";
import { echapperHtml } from "@/features/encadrement/domain/sanitize";
import { publierNotesAuxEtudiants } from "@/lib/publication-notes";
import {
  enregistrerNotesTp,
  soumettreNotesTp,
  enregistrerPresencesSurveillance,
  repondreReunion,
  signalerIncident,
  estDoctorant,
} from "@/features/doctorant/server/moi";

/** Isolation : ces actions sont réservées aux doctorants. */
async function requireDoctorant() {
  const etudiant = await requireStudent();
  if (!estDoctorant(etudiant)) forbidden();
  return etudiant;
}

function messageErreur(e: unknown, defaut: string): string {
  return e instanceof ErreurApi ? e.message : defaut;
}

export async function enregistrerNotesAction(evaluationId: string, formData: FormData) {
  const student = await requireDoctorant();
  const notes: Record<string, number | null> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("note_")) continue;
    const brut = String(v).trim();
    notes[k.slice(5)] = brut === "" ? null : Number(brut.replace(",", "."));
  }
  let erreur = "";
  try {
    await enregistrerNotesTp(student, evaluationId, notes);
  } catch (e) {
    erreur = messageErreur(e, "Enregistrement impossible.");
  }
  revalidatePath(`/doctorant/notes/${evaluationId}`);
  redirect(
    `/doctorant/notes/${encodeURIComponent(evaluationId)}${erreur ? `?erreur=${encodeURIComponent(erreur)}` : "?ok=1"}`,
  );
}

export async function soumettreNotesAction(evaluationId: string, formData: FormData) {
  const student = await requireDoctorant();
  const notes: Record<string, number | null> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("note_")) continue;
    const brut = String(v).trim();
    notes[k.slice(5)] = brut === "" ? null : Number(brut.replace(",", "."));
  }
  let erreur = "";
  try {
    await soumettreNotesTp(student, evaluationId, notes);
    // Transmission = publication immédiate pour les étudiants (validation
    // administrative simulée). À terme, la publication attendra la validation.
    await publierNotesAuxEtudiants(evaluationId);
  } catch (e) {
    erreur = messageErreur(e, "Transmission impossible.");
  }
  revalidatePath(`/doctorant/notes/${evaluationId}`);
  redirect(
    `/doctorant/notes/${encodeURIComponent(evaluationId)}${erreur ? `?erreur=${encodeURIComponent(erreur)}` : "?soumis=1"}`,
  );
}

export async function repondreReunionAction(reunionId: string, decision: string, formData: FormData) {
  const student = await requireDoctorant();
  const motif = String(formData.get("motif") ?? "");
  let erreur = "";
  try {
    await repondreReunion(student, reunionId, decision === "refuser" ? "refuser" : "confirmer", motif);
  } catch (e) {
    erreur = messageErreur(e, "Réponse impossible.");
  }
  revalidatePath("/doctorant/ma-these/reunions");
  revalidatePath("/doctorant/ma-these");
  redirect(
    `/doctorant/ma-these/reunions${erreur ? `?erreur=${encodeURIComponent(erreur)}` : "?ok=1"}`,
  );
}

export async function enregistrerPresenceAction(surveillanceId: string, formData: FormData) {
  const student = await requireDoctorant();
  const presences: Record<string, "PRESENT" | "ABSENT"> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("presence_")) continue;
    presences[k.slice(9)] = String(v) === "ABSENT" ? "ABSENT" : "PRESENT";
  }
  let erreur = "";
  try {
    await enregistrerPresencesSurveillance(student, surveillanceId, presences);
  } catch (e) {
    erreur = messageErreur(e, "Enregistrement impossible.");
  }
  revalidatePath(`/doctorant/surveillances/${surveillanceId}`);
  redirect(
    `/doctorant/surveillances/${encodeURIComponent(surveillanceId)}/appel${erreur ? `?erreur=${encodeURIComponent(erreur)}` : "?ok=1"}`,
  );
}

export async function signalerIncidentAction(surveillanceId: string, formData: FormData) {
  const student = await requireDoctorant();
  const texte = String(formData.get("texte") ?? "");
  let pieceJointeId: string | null = String(formData.get("piece_jointe_id") ?? "").trim() || null;
  let erreur = "";
  try {
    const piece = formData.get("piece");
    if (piece instanceof File && piece.size > 0) {
      const { enregistrerPieceIncident } = await import("@/features/surveillances/server/surveillances");
      pieceJointeId = await enregistrerPieceIncident(student.id, piece);
    }
    await signalerIncident(student, surveillanceId, texte, pieceJointeId);
  } catch (e) {
    erreur = messageErreur(e, "Signalement impossible.");
  }
  revalidatePath(`/doctorant/surveillances/${surveillanceId}`);
  redirect(
    `/doctorant/surveillances/${encodeURIComponent(surveillanceId)}/incident${erreur ? `?erreur=${encodeURIComponent(erreur)}` : "?incident=1"}`,
  );
}

export async function deposerVersionAction(documentId: string, formData: FormData) {
  const student = await requireDoctorant();
  const fichier = formData.get("fichier");
  const note = String(formData.get("note") ?? "");
  let erreur = "";
  try {
    if (!(fichier instanceof File)) throw new ErreurApi(422, "FICHIER_VIDE", "Choisissez un fichier à déposer.");
    await deposerVersionEtudiant(student, documentId, { file: fichier, noteVersion: note });
  } catch (e) {
    erreur = messageErreur(e, "Dépôt impossible.");
  }
  revalidatePath("/doctorant/ma-these/documents");
  redirect(`/doctorant/ma-these/documents${erreur ? `?erreur=${encodeURIComponent(erreur)}` : "?ok=1"}`);
}

export async function repondreMessageDoctorantAction(filId: string, formData: FormData) {
  const student = await requireDoctorant();
  const texte = String(formData.get("message") ?? "").trim();
  let erreur = "";
  if (!texte) {
    erreur = "Écrivez un message.";
  } else {
    try {
      const corpsHtml = texte
        .split(/\n{2,}/)
        .map((p) => `<p>${echapperHtml(p).replace(/\n/g, "<br>")}</p>`)
        .join("");
      await repondreFil(
        { role: "etudiant", id: student.id, prenom: student.firstName, nom: student.lastName },
        filId,
        { mode: "repondre", corps_html: corpsHtml },
        randomUUID(),
      );
    } catch (e) {
      erreur = messageErreur(e, "Envoi impossible.");
    }
  }
  revalidatePath(`/doctorant/messages/fil/${filId}`);
  redirect(
    `/doctorant/messages/fil/${encodeURIComponent(filId)}${erreur ? `?erreur=${encodeURIComponent(erreur)}` : ""}`,
  );
}
