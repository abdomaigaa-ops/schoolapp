import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { getTeacherWeekSlots } from "@/features/planning/server/planning-service";
import { addDays, isoWeekKey, mondayOfIsoWeek, toIsoDate, type SemaineResponse } from "@/lib/horaires-grid";
import { getGrilleForWeek } from "@/lib/horaires-grille-server";
import { buildSeances } from "@/lib/schedule-seances-server";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { getConfirmedReunionsForWeek } from "@/features/encadrement/server/encadrement-service";
import { getTeacherAssignments } from "@/lib/teacher-assignments";
import type { SeanceResponse } from "@/lib/horaires-grid";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  await getCalendrierPedagogique();
  const assignments = await getTeacherAssignments(teacher.id);
  if (assignments.length === 0) {
    return NextResponse.json({ error: "Aucune affectation active." }, { status: 403 });
  }

  const semaine = new URL(request.url).searchParams.get("semaine");
  if (!semaine) {
    return NextResponse.json({ error: "Paramètre semaine manquant (format attendu : AAAA-Www)." }, { status: 400 });
  }
  const monday = mondayOfIsoWeek(semaine);
  if (!monday) {
    return NextResponse.json({ error: "Paramètre semaine invalide (format attendu : AAAA-Www)." }, { status: 400 });
  }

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

  // Réunions d'encadrement confirmées : type distinct « reunion_encadrement ».
  const reunions = await getConfirmedReunionsForWeek(teacher.id, du, au);
  const creneaux = (grille?.elements ?? []).filter((element) => element.type === "creneau");
  const seancesReunions: SeanceResponse[] = reunions.map((r) => {
    const creneau = creneaux.find((c) => c.debut === r.debut && c.fin === r.fin);
    const seance: SeanceResponse = {
      id: `reunion:${r.id}`,
      date: r.date,
      creneau_id: creneau?.id ?? `${r.debut}-${r.fin}`,
      matiere_code: "ENCADREMENT",
      matiere_nom: r.titre,
      type: "reunion_encadrement",
      groupe: null,
      salle: r.lieu,
      statut: "normale",
      lien: `/enseignant/encadres/${r.encadrement_id}`,
    };
    if (!creneau) seance.horaire = { debut: r.debut, fin: r.fin };
    return seance;
  });
  const ordre = new Map((grille?.elements ?? []).map((element) => [element.id, element.ordre]));
  const toutes = [...seances, ...seancesReunions].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (ordre.get(a.creneau_id) ?? 999) - (ordre.get(b.creneau_id) ?? 999) ||
      a.matiere_code.localeCompare(b.matiere_code),
  );

  const body: SemaineResponse = {
    semaine: isoWeekKey(monday),
    du,
    au,
    grille_version: grille?.version ?? "",
    seances: toutes,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
