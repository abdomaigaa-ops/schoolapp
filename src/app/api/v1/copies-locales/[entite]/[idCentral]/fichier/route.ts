import { NextResponse } from "next/server";
import { getStudentId } from "@/lib/session";
import { getCurrentTeacher } from "@/lib/teacher-session";
import {
  CopieLocaleErreur,
  accesCopieLocale,
  estEntiteCopieLocale,
  obtenirCopieLocale,
} from "@/features/documents/server/copie-locale";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ entite: string; idCentral: string }> },
) {
  const { entite: entiteBrute, idCentral } = await params;
  const entite = entiteBrute.toUpperCase();
  if (!estEntiteCopieLocale(entite)) {
    return NextResponse.json({ erreur: "ENTITE_INVALIDE" }, { status: 400 });
  }
  const teacher = await getCurrentTeacher();
  const studentId = teacher ? null : await getStudentId();
  if (!teacher && !studentId) {
    return NextResponse.json({ erreur: "NON_AUTORISE" }, { status: 401 });
  }
  const refus = await accesCopieLocale(entite, idCentral, {
    teacherId: teacher?.id ?? null,
    studentId: studentId ?? null,
  });
  if (refus !== null) {
    return NextResponse.json(
      { erreur: refus === 404 ? "INTROUVABLE" : "ACCES_REFUSE" },
      { status: refus },
    );
  }

  const url = new URL(request.url);
  const versionTexte = url.searchParams.get("version");
  let version: number | undefined;
  if (versionTexte !== null) {
    version = Number(versionTexte);
    if (!Number.isSafeInteger(version) || version < 1) {
      return NextResponse.json({ erreur: "VERSION_INVALIDE" }, { status: 400 });
    }
  }

  try {
    const copie = await obtenirCopieLocale(entite, idCentral, version);
    if (!copie) {
      return NextResponse.json(
        { erreur: "COPIE_ABSENTE", message: "La copie locale de ce fichier n'est pas disponible." },
        { status: 503 },
      );
    }
    const contenu = new Uint8Array(copie.contenu as Uint8Array);
    return new Response(contenu, {
      status: 200,
      headers: {
        "Content-Type": copie.typeMime,
        "Content-Length": String(contenu.byteLength),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(copie.nomFichier)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Content-SHA256": copie.sha256,
      },
    });
  } catch (error) {
    if (error instanceof CopieLocaleErreur) {
      return NextResponse.json({ erreur: error.code, message: error.message }, { status: error.status });
    }
    throw error;
  }
}
