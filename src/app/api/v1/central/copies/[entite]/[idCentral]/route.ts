import { NextResponse } from "next/server";
import {
  CopieLocaleErreur,
  annulerCopieLocale,
  estEntiteCopieLocale,
} from "@/features/documents/server/copie-locale";

export const dynamic = "force-dynamic";

function cleValide(request: Request): boolean {
  const attendue = process.env.CENTRAL_API_KEY ?? process.env.CENTRAL_SYNC_KEY;
  if (!attendue) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  return (bearer || request.headers.get("x-central-key")) === attendue;
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ entite: string; idCentral: string }> },
) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const { entite: entiteBrute, idCentral } = await params;
  const entite = entiteBrute.toUpperCase();
  if (!estEntiteCopieLocale(entite)) {
    return NextResponse.json({ erreur: "ENTITE_INVALIDE" }, { status: 400 });
  }
  try {
    const result = await annulerCopieLocale(entite, idCentral);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof CopieLocaleErreur) {
      return NextResponse.json({ erreur: error.code, message: error.message }, { status: error.status });
    }
    throw error;
  }
}
