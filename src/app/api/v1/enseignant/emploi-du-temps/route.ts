import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { getTeacherWeekSlots } from "@/features/planning/server/planning-service";
import { addDays, isoWeekKey, mondayOfIsoWeek, toIsoDate, type SemaineResponse } from "@/lib/horaires-grid";
import { getGrilleForWeek } from "@/lib/horaires-grille-server";
import { buildSeances } from "@/lib/schedule-seances-server";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { getTeacherAssignments } from "@/lib/teacher-assignments";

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

  // Emploi du temps = cours, TD et TP uniquement (aucune réunion d'encadrement).
  const seances = buildSeances(slots, grille, du, au);

  const body: SemaineResponse = {
    semaine: isoWeekKey(monday),
    du,
    au,
    grille_version: grille?.version ?? "",
    seances,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
