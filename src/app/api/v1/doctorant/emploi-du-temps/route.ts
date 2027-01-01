import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { getMoi } from "@/features/doctorant/server/moi";
import { peut } from "@/features/doctorant/domain/capacites";
import { chargerSemaineDoctorant } from "@/lib/emploi-du-temps-semaine-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  // Vérifier que c'est un doctorant.
  if (!/^doctorat/i.test(student.level.trim())) {
    return NextResponse.json({ error: "Accès réservé aux doctorants." }, { status: 403 });
  }

  const semaine = new URL(request.url).searchParams.get("semaine");
  if (!semaine) {
    return NextResponse.json({ error: "Paramètre semaine manquant (format attendu : AAAA-Www)." }, { status: 400 });
  }
  const data = await chargerSemaineDoctorant(student, semaine);
  if (!data) {
    return NextResponse.json({ error: "Paramètre semaine invalide (format attendu : AAAA-Www)." }, { status: 400 });
  }

  const moi = await getMoi(student);
  // Pas d'affectation active : pas d'emploi du temps.
  if (!peut(moi.capacites, "seances.voir")) {
    return NextResponse.json({ error: "Aucune affectation active." }, { status: 403 });
  }
  return NextResponse.json(data.semaine, { headers: { "Cache-Control": "private, no-store" } });
}
