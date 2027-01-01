import { NextResponse } from "next/server";
import {
  CurseurInconnu,
  FILE_SORTANTE_MAX,
  listerPageSortante,
  acquitterSortant,
  marquerEnvoyeSortant,
} from "@/features/synchronisation/server/sync-service";

function cleValide(req: Request): boolean {
  const header = req.headers.get("authorization") ?? req.headers.get("x-central-key") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  const attendue = process.env.CENTRAL_API_KEY ?? process.env.CENTRAL_SYNC_KEY;
  return Boolean(attendue) && token === attendue;
}

/**
 * File sortante paginée (rétrocompatible) : sans paramètre, renvoie jusqu'à
 * 200 éléments et le curseur `prochain`. `limite` (1 à 1000) et `apres`
 * (identifiant du dernier élément reçu) permettent de parcourir toute la file.
 */
export async function GET(req: Request) {
  if (!cleValide(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(req.url);
  const limiteBrute = url.searchParams.get("limite");
  let limite: number | undefined;
  if (limiteBrute !== null) {
    if (!/^\d+$/.test(limiteBrute)) {
      return NextResponse.json({ error: "Limite invalide" }, { status: 400 });
    }
    limite = Number(limiteBrute);
    if (limite < 1 || limite > FILE_SORTANTE_MAX) {
      return NextResponse.json({ error: `Limite hors bornes (1 à ${FILE_SORTANTE_MAX})` }, { status: 400 });
    }
  }
  const apres = url.searchParams.get("apres")?.trim() || null;
  try {
    const { elements, prochain } = await listerPageSortante({ limite, apres });
    return NextResponse.json({ elements, prochain });
  } catch (erreur) {
    if (erreur instanceof CurseurInconnu || (apres && (erreur as { code?: string }).code === "P2025")) {
      return NextResponse.json({ error: "Curseur inconnu" }, { status: 400 });
    }
    throw erreur;
  }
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
