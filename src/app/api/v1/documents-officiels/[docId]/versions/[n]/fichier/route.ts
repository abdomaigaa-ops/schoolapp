import { NextResponse } from "next/server";
import {
  DocumentOfficielErreur,
  obtenirFichierDocumentOfficiel,
} from "@/features/documents/server/document-officiel";
import { getStudentId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ docId: string; n: string }> },
) {
  const studentId = await getStudentId();
  if (!studentId) {
    return NextResponse.json({ erreur: "NON_AUTORISE" }, { status: 401 });
  }
  const { docId, n } = await params;
  const numero = Number(n);
  if (!Number.isSafeInteger(numero) || numero < 1) {
    return NextResponse.json({ erreur: "VERSION_INVALIDE" }, { status: 400 });
  }

  try {
    const version = await obtenirFichierDocumentOfficiel(studentId, docId, numero);
    if (version.contenu === null) {
      return NextResponse.json(
        { erreur: "COPIE_ABSENTE", message: "La copie locale de cette version n'est pas disponible." },
        { status: 503 },
      );
    }
    const contenu = new Uint8Array(version.contenu);
    return new Response(contenu, {
      status: 200,
      headers: {
        "Content-Type": version.typeMime,
        "Content-Length": String(contenu.byteLength),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(version.nomFichier)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Content-SHA256": version.sha256,
      },
    });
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
