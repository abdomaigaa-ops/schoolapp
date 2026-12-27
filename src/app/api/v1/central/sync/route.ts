import { NextResponse } from "next/server";
import { recevoirEvenement } from "@/features/synchronisation/server/sync-service";

export const dynamic = "force-dynamic";

function cleValide(request: Request): boolean {
  const envKey = process.env.CENTRAL_API_KEY || process.env.CENTRAL_SYNC_KEY;
  if (!envKey) return false;
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  const headerKey = request.headers.get("x-central-key");
  const fournie = bearer || headerKey;
  return fournie === envKey;
}

export async function POST(request: Request) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
  }
  const requis = ["idEvenement", "entite", "idCentral", "version", "date", "operation", "donnees"];
  for (const champ of requis) {
    if (body?.[champ] === undefined || body?.[champ] === null) {
      return NextResponse.json({ erreur: "CHAMP_MANQUANT", champ }, { status: 400 });
    }
  }
  if (!["creer", "mettre_a_jour", "annuler"].includes(body.operation)) {
    return NextResponse.json({ erreur: "OPERATION_INVALIDE" }, { status: 400 });
  }
  try {
    const resultat = await recevoirEvenement({
      idEvenement: String(body.idEvenement),
      entite: String(body.entite),
      idCentral: String(body.idCentral),
      version: Number(body.version),
      date: String(body.date),
      operation: body.operation,
      donnees: body.donnees ?? {},
      auteur: body.auteur ? String(body.auteur) : undefined,
      annule: body.annule,
    });
    return NextResponse.json(resultat, { status: 200 });
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("DOCUMENT_INVALIDE")) {
      return NextResponse.json({ erreur: "DOCUMENT_INVALIDE", detail: e.message }, { status: 400 });
    }
    return NextResponse.json({ erreur: "ERREUR_SERVEUR" }, { status: 500 });
  }
}
