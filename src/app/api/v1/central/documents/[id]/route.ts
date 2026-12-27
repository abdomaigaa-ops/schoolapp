import { NextResponse } from "next/server";
import {
  annulerDocumentOfficiel,
  DocumentOfficielErreur,
} from "@/features/documents/server/document-officiel";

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
  { params }: { params: Promise<{ id: string }> },
) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const { id } = await params;
  if (!id.trim() || id.length > 200) {
    return NextResponse.json({ erreur: "IDENTIFIANT_INVALIDE" }, { status: 400 });
  }
  try {
    return NextResponse.json(await annulerDocumentOfficiel(id));
  } catch (error) {
    if (error instanceof DocumentOfficielErreur) {
      return NextResponse.json(
        { erreur: error.code, message: error.message },
        { status: error.status },
      );
    }
    throw error;
  }
}
