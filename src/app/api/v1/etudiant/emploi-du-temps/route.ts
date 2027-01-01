import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { chargerSemaineEtudiant } from "@/lib/emploi-du-temps-semaine-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const semaine = new URL(request.url).searchParams.get("semaine");
  if (!semaine) {
    return NextResponse.json({ error: "Paramètre semaine manquant (format attendu : AAAA-Www)." }, { status: 400 });
  }
  const data = await chargerSemaineEtudiant(student, semaine);
  if (!data) {
    return NextResponse.json({ error: "Paramètre semaine invalide (format attendu : AAAA-Www)." }, { status: 400 });
  }
  return NextResponse.json(data.semaine, { headers: { "Cache-Control": "private, no-store" } });
}
