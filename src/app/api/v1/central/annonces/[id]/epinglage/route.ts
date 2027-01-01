import { NextResponse } from "next/server";
import { definirEpinglageAnnonce } from "@/features/annonces/server/annonce-service";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

function cleValide(request: Request): boolean {
  const attendue = process.env.CENTRAL_API_KEY ?? process.env.CENTRAL_SYNC_KEY;
  if (!attendue) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  return (bearer || request.headers.get("x-central-key")) === attendue;
}

function dateIsoValide(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  const jour = new Date(`${datePart}T00:00:00.000Z`);
  if (!Number.isFinite(jour.getTime()) || jour.toISOString().slice(0, 10) !== datePart) {
    return false;
  }
  return value.length === 10 || Number.isFinite(Date.parse(value));
}

async function lireJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 | 415 }> {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return { ok: false, status: 415 };
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return { ok: false, status: 413 };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

/**
 * Épinglage / dépointage d'une annonce par le système central.
 * Corps : { pinned: boolean, pinnedUntil?: ISO 8601 | null }.
 * pinnedUntil = fin de présence dans l'en-tête (null = jusqu'au dépointage).
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const { id } = await params;
  if (!id.trim() || id.length > 200) {
    return NextResponse.json({ erreur: "IDENTIFIANT_INVALIDE" }, { status: 400 });
  }
  const corps = await lireJson(request);
  if (!corps.ok) {
    const code = corps.status === 415 ? "TYPE_CONTENU_INVALIDE" : corps.status === 413 ? "CORPS_TROP_VOLUMINEUX" : "CORPS_INVALIDE";
    return NextResponse.json({ erreur: code }, { status: corps.status });
  }
  const valeur = corps.value;
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
  }
  const donnees = valeur as Record<string, unknown>;
  if (Object.keys(donnees).some((cle) => !["pinned", "pinnedUntil"].includes(cle))) {
    return NextResponse.json({ erreur: "CHAMP_INCONNU" }, { status: 400 });
  }
  if (typeof donnees.pinned !== "boolean") {
    return NextResponse.json({ erreur: "EPINGLAGE_INVALIDE" }, { status: 400 });
  }
  const pinned = donnees.pinned;
  let pinnedUntil: Date | null = null;
  if (donnees.pinnedUntil !== undefined && donnees.pinnedUntil !== null) {
    if (typeof donnees.pinnedUntil !== "string" || !dateIsoValide(donnees.pinnedUntil)) {
      return NextResponse.json({ erreur: "DATE_INVALIDE" }, { status: 400 });
    }
    pinnedUntil = new Date(donnees.pinnedUntil);
  }
  if (pinned && pinnedUntil && pinnedUntil.getTime() <= Date.now()) {
    return NextResponse.json({ erreur: "DATE_PASSEE" }, { status: 400 });
  }

  const resultat = await definirEpinglageAnnonce(id, pinned, pinnedUntil);
  if (!resultat) {
    return NextResponse.json({ erreur: "ANNONCE_INTROUVABLE" }, { status: 404 });
  }
  return NextResponse.json(resultat);
}
