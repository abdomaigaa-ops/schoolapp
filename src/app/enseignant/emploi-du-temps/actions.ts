"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentTeacher } from "@/lib/teacher-session";
import {
  creerDemandeChangement,
  enregistrerPresencesSeance,
  getEtudiantsLmdInscritsGroupe,
  getSlotEnseignant,
  marquerCoursEffectue,
} from "@/features/planning/server/planning-service";
import { isSlotFuture, isSlotToday } from "@/lib/teacher-schedule";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";

export type AppelActionState = { ok?: boolean; message?: string; error?: string };

const STATUTS_VALIDES = new Set(["PRESENT", "ABSENT"]);

async function teacherForAction() {
  return getCurrentTeacher();
}

/** Enregistre l'appel d'une séance du jour, pour l'enseignant propriétaire uniquement. */
export async function enregistrerAppelAction(
  _previous: AppelActionState,
  formData: FormData,
): Promise<AppelActionState> {
  const teacher = await teacherForAction();
  if (!teacher) return { error: "Votre session a expiré. Reconnectez-vous." };
  await getCalendrierPedagogique();

  const slotId = String(formData.get("slotId") ?? "").trim();
  const raw = String(formData.get("presences") ?? "");
  if (!slotId) return { error: "Séance introuvable." };

  const slot = await getSlotEnseignant(slotId, teacher.id);
  if (!slot) return { error: "Séance introuvable." };
  if (slot.cancelled) {
    return { error: "Cette séance a été annulée : l'appel n'est pas possible." };
  }
  if (!isSlotToday(slot.week, slot.day)) {
    return { error: "L'appel n'est possible que le jour de la séance." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "Appel illisible. Rechargez la page et réessayez." };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: "Appel illisible. Rechargez la page et réessayez." };
  }

  const students = await getEtudiantsLmdInscritsGroupe(slot.group);
  const allowed = new Set(students.map((student) => student.id));
  const entries: { studentId: string; status: string }[] = [];
  for (const [studentId, status] of Object.entries(parsed as Record<string, unknown>)) {
    if (!allowed.has(studentId)) continue;
    if (typeof status !== "string" || !STATUTS_VALIDES.has(status)) {
      return { error: "Statut de présence invalide." };
    }
    entries.push({ studentId, status });
  }
  if (entries.length === 0) return { error: "Aucun étudiant à enregistrer." };

  await enregistrerPresencesSeance(slotId, teacher.id, entries);

  revalidatePath(`/enseignant/emploi-du-temps/${slotId}/appel`);
  revalidatePath(`/enseignant/emploi-du-temps/${slotId}`);
  revalidatePath("/enseignant/emploi-du-temps");
  return { ok: true, message: "Appel enregistré." };
}

/** Valide que le cours du jour a été effectué. */
export async function validerCoursAction(formData: FormData): Promise<void> {
  const teacher = await teacherForAction();
  if (!teacher) redirect("/connexion");
  await getCalendrierPedagogique();

  const slotId = String(formData.get("slotId") ?? "").trim();
  if (!slotId) return;

  const slot = await getSlotEnseignant(slotId, teacher.id);
  if (!slot) return;
  if (slot.cancelled) return;
  if (!isSlotToday(slot.week, slot.day)) return;
  if (slot.conductedAt) return;

  await marquerCoursEffectue(slot.id, teacher.id);

  revalidatePath(`/enseignant/emploi-du-temps/${slotId}`);
  revalidatePath("/enseignant/emploi-du-temps");
}

export type SignalementState = {
  error?: string;
  field?: "type" | "motif" | "salle" | "creneau" | "makeup" | null;
};

const TYPES_CHANGEMENT = new Set(["REPORT", "ANNULATION", "SALLE", "HORAIRE", "REMPLACEMENT"]);
const HEURE_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function minutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Envoie une demande de changement ou d'absence à l'administration. */
export async function signalerChangementAction(
  _previous: SignalementState,
  formData: FormData,
): Promise<SignalementState> {
  const teacher = await teacherForAction();
  if (!teacher) return { error: "Votre session a expiré. Reconnectez-vous." };
  await getCalendrierPedagogique();

  const slotId = String(formData.get("slotId") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim().toUpperCase();
  const motif = String(formData.get("motif") ?? "").trim();

  const slot = await getSlotEnseignant(slotId, teacher.id);
  if (!slot) return { error: "Séance introuvable." };
  if (!isSlotFuture(slot.week, slot.day)) {
    return { error: "Le jour même, le signalement d'un changement ou d'une absence n'est plus possible (délai de 24 h)." };
  }
  if (!TYPES_CHANGEMENT.has(type)) {
    return { error: "Choisissez un type de changement.", field: "type" };
  }
  if (motif.length < 3) {
    return { error: "Indiquez le motif du changement (3 caractères minimum).", field: "motif" };
  }
  if (motif.length > 500) {
    return { error: "Le motif ne doit pas dépasser 500 caractères.", field: "motif" };
  }
  if (slot.cancelled) {
    return { error: "Cette séance est déjà annulée." };
  }

  const proposedRoom = String(formData.get("proposedRoom") ?? "").trim();
  const proposedDayRaw = String(formData.get("proposedDay") ?? "").trim();
  const proposedStart = String(formData.get("proposedStart") ?? "").trim();
  const proposedEnd = String(formData.get("proposedEnd") ?? "").trim();
  const makeupInfo = String(formData.get("makeupInfo") ?? "").trim();
  const proposedDay = proposedDayRaw ? Number(proposedDayRaw) : null;

  let newRoom: string | null = null;
  let newDay: number | null = null;
  let newStart: string | null = null;
  let newEnd: string | null = null;

  if (type === "SALLE") {
    if (proposedRoom.length < 2 || proposedRoom.length > 60) {
      return { error: "Indiquez la nouvelle salle (2 à 60 caractères).", field: "salle" };
    }
    if (proposedRoom === slot.room) {
      return { error: "La nouvelle salle doit être différente de la salle actuelle.", field: "salle" };
    }
    newRoom = proposedRoom;
  }

  if (type === "REPORT" || type === "HORAIRE") {
    if (type === "REPORT" && (!proposedDay || proposedDay < 1 || proposedDay > 6)) {
      return { error: "Choisissez le nouveau jour de la séance.", field: "creneau" };
    }
    if (!HEURE_RE.test(proposedStart) || !HEURE_RE.test(proposedEnd)) {
      return { error: "Indiquez un nouvel horaire valide (HH:MM).", field: "creneau" };
    }
    if (minutes(proposedEnd) <= minutes(proposedStart)) {
      return { error: "L'heure de fin doit être après l'heure de début.", field: "creneau" };
    }
    if (type === "REPORT") {
      newDay = proposedDay;
      if (newDay === slot.day && proposedStart === slot.start && proposedEnd === slot.end) {
        return { error: "Le nouveau créneau doit être différent du créneau actuel.", field: "creneau" };
      }
    } else if (proposedStart === slot.start && proposedEnd === slot.end) {
      return { error: "Le nouvel horaire doit être différent de l'horaire actuel.", field: "creneau" };
    }
    newStart = proposedStart;
    newEnd = proposedEnd;
  }

  if (makeupInfo.length > 160) {
    return { error: "L'information de rattrapage ne doit pas dépasser 160 caractères.", field: "makeup" };
  }

  const reference = `CHG-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
  await creerDemandeChangement({
    reference,
    slotId: slot.id,
    teacherId: teacher.id,
    type,
    motif,
    status: "EN_ATTENTE",
    proposedRoom: newRoom,
    proposedDay: newDay,
    proposedStart: newStart,
    proposedEnd: newEnd,
    makeupInfo: makeupInfo || null,
  });

  revalidatePath("/enseignant/emploi-du-temps");
  redirect(`/enseignant/emploi-du-temps/${slot.id}?demande=${encodeURIComponent(reference)}`);
}
