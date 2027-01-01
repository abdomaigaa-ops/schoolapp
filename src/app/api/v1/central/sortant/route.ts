import { NextResponse } from "next/server";
import { cleValide } from "@/lib/central/auth";
import {
  listerAReenvoyer,
  acquitterSortant,
  marquerEnvoyeSortant,
} from "@/features/synchronisation/server/sync-service";

export async function GET(req: Request) {
  if (!cleValide(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const elements = await listerAReenvoyer();
  return NextResponse.json({ elements });
}

export async function POST(req: Request) {
  if (!cleValide(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps invalide" }, { status: 400 });
  }
  const cle = String(body?.cle ?? "").trim();
  if (!cle) return NextResponse.json({ error: "Clé manquante" }, { status: 400 });
  if (body?.statut === "envoye") {
    await marquerEnvoyeSortant(cle);
  }
  if (body?.acquitter === true) {
    await acquitterSortant(cle, body?.acquitteLe);
  }
  return NextResponse.json({ ok: true });
}
