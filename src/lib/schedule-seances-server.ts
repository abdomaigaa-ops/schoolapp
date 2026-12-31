import "server-only";
import { dateOfSlot } from "@/lib/teacher-schedule";
import {
  toIsoDate,
  type GrilleResponse,
  type SeanceResponse,
  type SeanceStatut,
} from "@/lib/horaires-grid";

type SlotForSeance = {
  id: string;
  week: number;
  day: number;
  start: string;
  end: string;
  kind: string;
  room: string;
  group: string;
  publicLabel: string | null;
  creneauId: string | null;
  cancelled: boolean;
  modified: boolean;
  oldRoom: string | null;
  oldDay: number | null;
  oldStart: string | null;
  oldEnd: string | null;
  changeOrigin: string | null;
  makeupInfo: string | null;
  course: { code: string; title: string };
};

function dateOfScheduleSlot(week: number, day: number): Date | null {
  return dateOfSlot(week, day);
}

function groupLabelFor(kind: string, publicLabel: string | null, group: string): string | null {
  if (kind.trim().toUpperCase() === "CM") return null;
  const raw = (publicLabel || group || "").trim();
  const stripped = raw.replace(/^groupe\s+/i, "").trim();
  return stripped || null;
}

function originFor(changeOrigin: string | null): "enseignant" | "administration" | undefined {
  if (changeOrigin === "ENSEIGNANT") return "enseignant";
  if (changeOrigin === "ADMINISTRATION") return "administration";
  return undefined;
}

function motifFor(changeOrigin: string | null): string | undefined {
  if (changeOrigin === "ENSEIGNANT") return "À la demande de l'enseignant";
  if (changeOrigin === "ADMINISTRATION") return "Décision de l'administration";
  return undefined;
}

/**
 * Transforme les séances d'une période (du..au) au format public de l'API.
 * Le placement vient toujours de creneau_id ; l'heure n'est fournie que
 * pour une séance hors grille.
 */
export function buildSeances(
  slots: SlotForSeance[],
  grille: GrilleResponse | null,
  du: string,
  au: string,
): SeanceResponse[] {
  const creneaux = (grille?.elements ?? []).filter((element) => element.type === "creneau");
  const seances: SeanceResponse[] = [];

  for (const slot of slots) {
    const slotDate = dateOfScheduleSlot(slot.week, slot.day);
    // Sans calendrier central, aucune date n'est inventée : la séance n'est pas placée.
    if (!slotDate) continue;
    const date = toIsoDate(slotDate);
    if (date < du || date > au) continue;

    const creneauId =
      slot.creneauId && creneaux.some((c) => c.id === slot.creneauId)
        ? slot.creneauId
        : (creneaux.find((c) => c.debut === slot.start && c.fin === slot.end)?.id ??
          slot.creneauId ??
          `${slot.start}-${slot.end}`);

    const statut: SeanceStatut = slot.cancelled
      ? "annulee"
      : slot.modified && slot.oldDay !== null
        ? "reportee"
        : slot.modified && slot.oldRoom
          ? "salle_changee"
          : "normale";

    const seance: SeanceResponse = {
      id: slot.id,
      date,
      creneau_id: creneauId,
      matiere_code: slot.course.code,
      matiere_nom: slot.course.title,
      type: slot.kind,
      groupe: groupLabelFor(slot.kind, slot.publicLabel, slot.group),
      salle: slot.room,
      statut,
    };
    if (statut === "salle_changee" && slot.oldRoom) {
      seance.ancienne_salle = slot.oldRoom;
      const motif = motifFor(slot.changeOrigin);
      if (motif) seance.motif = motif;
    }
    if (statut === "annulee") {
      const origin = originFor(slot.changeOrigin);
      if (origin) seance.origine = origin;
      if (slot.makeupInfo) seance.rattrapage = { prevu: true };
    }
    if (statut === "reportee") {
      const motif = motifFor(slot.changeOrigin);
      if (motif) seance.motif = motif;
    }
    if (!creneaux.some((c) => c.id === seance.creneau_id)) {
      seance.horaire = { debut: slot.start, fin: slot.end };
    }
    seances.push(seance);
  }

  const order = new Map((grille?.elements ?? []).map((element) => [element.id, element.ordre]));
  seances.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (order.get(a.creneau_id) ?? 999) - (order.get(b.creneau_id) ?? 999) ||
      a.matiere_code.localeCompare(b.matiere_code),
  );
  return seances;
}
