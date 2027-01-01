import "server-only";
import {
  addDays,
  isoWeekKey,
  mondayOfIsoWeek,
  toIsoDate,
  type GrilleResponse,
  type SeanceResponse,
  type SemaineResponse,
} from "@/lib/horaires-grid";
import { getGrilleForWeek } from "@/lib/horaires-grille-server";
import { studentScope } from "@/lib/horaires-scope";
import { buildSeances } from "@/lib/schedule-seances-server";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { getStudentWeekSlots, getTeacherWeekSlots } from "@/features/planning/server/planning-service";
import { adapter } from "@/lib/adapter";
import { getSeancesMoi, type EtudiantSession } from "@/features/doctorant/server/moi";

/**
 * Données d'une semaine d'emploi du temps, partagées par les routes API et
 * les pages serveur (rendu initial sans attente). La semaine est une clé ISO
 * « AAAA-Www ». Renvoie null si la clé est invalide.
 *
 * Emploi du temps = cours, TD, TP et surveillances uniquement : aucune
 * réunion d'encadrement ni de thèse.
 */
export type SemaineComplete = {
  grille: GrilleResponse | null;
  semaine: SemaineResponse;
};

export type EnseignantSemaine = {
  id: string;
  etablissement: string | null;
  faculte: string | null;
  departement: string | null;
  periode: string | null;
};

export type EtudiantSemaine = {
  id: string;
  group: string;
  program: string;
  level: string;
};

export async function chargerSemaineEnseignant(
  teacher: EnseignantSemaine,
  semaine: string,
): Promise<SemaineComplete | null> {
  const monday = mondayOfIsoWeek(semaine);
  if (!monday) return null;
  await getCalendrierPedagogique();

  const du = toIsoDate(monday);
  const au = toIsoDate(addDays(monday, 6));

  const grille = await getGrilleForWeek(
    {
      etablissement: teacher.etablissement,
      faculte: teacher.faculte,
      departement: teacher.departement,
      periode: teacher.periode,
    },
    monday,
  );

  const slots = await getTeacherWeekSlots(teacher.id);
  const seances = buildSeances(slots, grille, du, au);

  return {
    grille,
    semaine: {
      semaine: isoWeekKey(monday),
      du,
      au,
      grille_version: grille?.version ?? "",
      seances,
    },
  };
}

export async function chargerSemaineEtudiant(
  student: EtudiantSemaine,
  semaine: string,
): Promise<SemaineComplete | null> {
  const monday = mondayOfIsoWeek(semaine);
  if (!monday) return null;
  await getCalendrierPedagogique();

  const du = toIsoDate(monday);
  const au = toIsoDate(addDays(monday, 6));

  const grille = await getGrilleForWeek(await studentScope(student), monday);

  const years = await adapter.getYears(student.id);
  const year = years[0] ?? "";

  const slots = await getStudentWeekSlots(student.group, year);

  return {
    grille,
    semaine: {
      semaine: isoWeekKey(monday),
      du,
      au,
      grille_version: grille?.version ?? "",
      seances: buildSeances(slots, grille, du, au),
    },
  };
}

const JOUR_TO_DAY: Record<string, number> = {
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
  dimanche: 7,
};

export async function chargerSemaineDoctorant(
  student: EtudiantSession,
  semaine: string,
): Promise<SemaineComplete | null> {
  const monday = mondayOfIsoWeek(semaine);
  if (!monday) return null;
  await getCalendrierPedagogique();

  const du = toIsoDate(monday);
  const au = toIsoDate(addDays(monday, 6));

  const seances = await getSeancesMoi(student);

  const grille = await getGrilleForWeek(await studentScope(student), monday);
  const creneaux = (grille?.elements ?? []).filter((e) => e.type === "creneau");
  const creneauByKey = new Map(creneaux.map((c) => [`${c.debut}-${c.fin}`, c]));

  const toutes: SeanceResponse[] = [];

  // Séances récurrentes (affectations + surveillances).
  for (const s of seances) {
    const dayNum = JOUR_TO_DAY[s.jour.toLowerCase()] ?? null;
    if (dayNum === null) continue;
    const date = toIsoDate(addDays(monday, dayNum - 1));
    if (date < du || date > au) continue;
    const key = `${s.debut}-${s.fin}`;
    const creneau = creneauByKey.get(key);
    const type = s.role === "charge_tp" ? "TP" : s.role === "charge_td" ? "TD" : s.role === "surveillant" ? "SURVEILLANCE" : "SEANCE";
    const seance: SeanceResponse = {
      id: s.id,
      date,
      creneau_id: creneau?.id ?? key,
      matiere_code: s.ue,
      matiere_nom: s.ueTitre,
      type,
      groupe: s.groupe ?? null,
      salle: s.salle,
      statut: "normale",
      lien: `/doctorant/emploi-du-temps/${s.id}`,
    };
    if (!creneau) seance.horaire = { debut: s.debut, fin: s.fin };
    toutes.push(seance);
  }

  const ordre = new Map((grille?.elements ?? []).map((e) => [e.id, e.ordre ?? 999]));
  toutes.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (ordre.get(a.creneau_id) ?? 999) - (ordre.get(b.creneau_id) ?? 999) ||
      a.matiere_code.localeCompare(b.matiere_code),
  );

  return {
    grille,
    semaine: {
      semaine: isoWeekKey(monday),
      du,
      au,
      grille_version: grille?.version ?? "",
      seances: toutes,
    },
  };
}
