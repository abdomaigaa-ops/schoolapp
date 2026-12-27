import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { getStudentWeekSlots } from "@/features/planning/server/planning-service";
import { adapter } from "@/lib/adapter";
import { addDays, isoWeekKey, mondayOfIsoWeek, toIsoDate, type SemaineResponse } from "@/lib/horaires-grid";
import { getGrilleForWeek } from "@/lib/horaires-grille-server";
import { studentScope } from "@/lib/horaires-scope";
import { buildSeances } from "@/lib/schedule-seances-server";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  await getCalendrierPedagogique();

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

  const grille = await getGrilleForWeek(await studentScope(student), monday);

  const years = await adapter.getYears(student.id);
  const year = years[0] ?? "2026/2027";

  const slots = await getStudentWeekSlots(student.group, year);

  const body: SemaineResponse = {
    semaine: isoWeekKey(monday),
    du,
    au,
    grille_version: grille?.version ?? "",
    seances: buildSeances(slots, grille, du, au),
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
