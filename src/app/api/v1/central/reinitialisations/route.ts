import { NextResponse } from "next/server";
import { cleCentraleValide } from "@/features/mot-de-passe/server/auth-centrale";
import { listerDemandes } from "@/features/mot-de-passe/server/service";

export const dynamic = "force-dynamic";

/**
 * File d'attente « mot de passe oublié » lue par le central (F4).
 * Le central vient chercher les demandes ; le web n'appelle jamais le central.
 */
export async function GET(request: Request) {
  if (!cleCentraleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const statut = new URL(request.url).searchParams.get("statut");
  const demandes = await listerDemandes(statut);
  return NextResponse.json({ demandes }, { headers: { "Cache-Control": "no-store" } });
}
