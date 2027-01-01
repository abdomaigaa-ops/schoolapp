"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { enregistrerPresenceSeanceDoctorant } from "@/features/doctorant/server/moi";

export type AppelActionState = { ok?: boolean; message?: string; error?: string };

const STATUTS_VALIDES = new Set(["PRESENT", "ABSENT"]);

export async function enregistrerAppelDoctorantAction(
  _previous: AppelActionState,
  formData: FormData,
): Promise<AppelActionState> {
  const student = await requireStudent();
  if (!student) return { error: "Votre session a expiré. Reconnectez-vous." };

  const seanceId = String(formData.get("slotId") ?? "").trim();
  const raw = String(formData.get("presences") ?? "");
  if (!seanceId) return { error: "Séance introuvable." };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "Appel illisible. Rechargez la page et réessayez." };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: "Appel illisible. Rechargez la page et réessayez." };
  }

  const entries: Record<string, "PRESENT" | "ABSENT"> = {};
  for (const [id, status] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof status !== "string" || !STATUTS_VALIDES.has(status)) continue;
    entries[id] = status as "PRESENT" | "ABSENT";
  }
  if (Object.keys(entries).length === 0) return { error: "Aucun étudiant à enregistrer." };

  await enregistrerPresenceSeanceDoctorant(seanceId, entries, student.id);

  revalidatePath(`/doctorant/emploi-du-temps/${seanceId}/appel`);
  revalidatePath(`/doctorant/emploi-du-temps/${seanceId}`);
  revalidatePath("/doctorant/emploi-du-temps");
  return { ok: true, message: "Appel enregistré." };
}

export type SignalementState = { error?: string; field?: string | null };

export async function signalerChangementDoctorantAction(
  _previous: SignalementState,
  formData: FormData,
): Promise<SignalementState> {
  const student = await requireStudent();
  if (!student) return { error: "Votre session a expiré. Reconnectez-vous." };

  const seanceId = String(formData.get("seanceId") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim().toUpperCase();
  const motif = String(formData.get("motif") ?? "").trim();
  if (!seanceId) return { error: "Séance introuvable." };
  if (!type) return { error: "Choisissez un type de changement.", field: "type" };
  if (motif.length < 3) return { error: "Indiquez le motif (3 caractères minimum).", field: "motif" };

  const reference = `CHG-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  redirect(`/doctorant/emploi-du-temps/${seanceId}?demande=${encodeURIComponent(reference)}`);
  return {};
}

export async function validerSeanceDoctorantAction(formData: FormData): Promise<void> {
  // Pas de persistance de validation pour le doctorant (pas de scheduleSlot).
  // On redirige simplement vers la page de détail.
  const seanceId = String(formData.get("slotId") ?? "").trim();
  if (!seanceId) return;
  revalidatePath(`/doctorant/emploi-du-temps/${seanceId}`);
  revalidatePath("/doctorant/emploi-du-temps");
}