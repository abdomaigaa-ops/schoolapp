"use server";

import { requireTeacher } from "@/lib/teacher-session";
import { ErreurApi } from "@/features/encadrement/server/http";
import {
  enregistrerFeuilleEnseignant,
  soumettreFeuilleEnseignant,
  type StatutFeuille,
} from "./notes-persistance";

export type ResultatNote = { ok: true; statut: StatutFeuille } | { ok: false; erreur: string };

function versNotes(grades: Record<string, string>): Record<string, number | null> {
  const notes: Record<string, number | null> = {};
  for (const [k, brut] of Object.entries(grades)) {
    const v = brut.trim();
    notes[k] = v === "" ? null : Number(v.replace(",", "."));
  }
  return notes;
}

export async function enregistrerNotesEnseignantAction(
  evaluationId: string,
  grades: Record<string, string>,
): Promise<ResultatNote> {
  const teacher = await requireTeacher();
  try {
    const etat = await enregistrerFeuilleEnseignant(teacher.id, evaluationId, versNotes(grades));
    return { ok: true, statut: etat.statut };
  } catch (e) {
    return { ok: false, erreur: e instanceof ErreurApi ? e.message : "Enregistrement impossible." };
  }
}

export async function soumettreNotesEnseignantAction(
  evaluationId: string,
  grades: Record<string, string>,
): Promise<ResultatNote> {
  const teacher = await requireTeacher();
  try {
    const etat = await soumettreFeuilleEnseignant(teacher.id, evaluationId, versNotes(grades));
    return { ok: true, statut: etat.statut };
  } catch (e) {
    return { ok: false, erreur: e instanceof ErreurApi ? e.message : "Transmission impossible." };
  }
}
