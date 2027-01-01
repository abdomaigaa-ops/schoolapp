import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { getTeacherAssignments } from "@/lib/teacher-assignments";
import { chargerSemaineEnseignant } from "@/lib/emploi-du-temps-semaine-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  const assignments = await getTeacherAssignments(teacher.id);
  if (assignments.length === 0) {
    return NextResponse.json({ error: "Aucune affectation active." }, { status: 403 });
  }

  const semaine = new URL(request.url).searchParams.get("semaine");
  if (!semaine) {
    return NextResponse.json({ error: "Paramètre semaine manquant (format attendu : AAAA-Www)." }, { status: 400 });
  }
  const data = await chargerSemaineEnseignant(teacher, semaine);
  if (!data) {
    return NextResponse.json({ error: "Paramètre semaine invalide (format attendu : AAAA-Www)." }, { status: 400 });
  }
  return NextResponse.json(data.semaine, { headers: { "Cache-Control": "private, no-store" } });
}
