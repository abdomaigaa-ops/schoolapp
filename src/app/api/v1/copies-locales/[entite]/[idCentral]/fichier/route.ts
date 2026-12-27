import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentStudent, getStudentId } from "@/lib/session";
import { getCurrentTeacher } from "@/lib/teacher-session";
import {
  CopieLocaleErreur,
  estEntiteCopieLocale,
  obtenirCopieLocale,
  type EntiteCopieLocale,
} from "@/features/documents/server/copie-locale";
import { verifierAccesAnnonce } from "@/features/annonces/server/annonce-service";
import {
  assertFileForDoctorantAccess,
  assertFileForStudentAccess,
  assertFileForTeacherAccess,
} from "@/features/support-cours/server/support-access";
import { estDoctorant } from "@/features/doctorant/server/moi";

export const dynamic = "force-dynamic";

async function accesAutorise(
  entite: EntiteCopieLocale,
  idCentral: string,
  session: { teacherId: string | null; studentId: string | null; doctorant: boolean },
): Promise<number | null> {
  if (entite === "CONVOCATION" || entite === "SANCTION") {
    if (!session.studentId) return 403;
    const where = {
      studentId: session.studentId,
      OR: [{ id: idCentral }, { reference: idCentral }],
    };
    const trouve =
      entite === "CONVOCATION"
        ? await db.convocation.findFirst({ where, select: { id: true } })
        : await db.sanction.findFirst({ where, select: { id: true } });
    return trouve ? null : 404;
  }
  if (entite === "DOCUMENT") {
    if (!session.studentId) return 403;
    const doc = await db.documentOfficiel.findUnique({
      where: { id: idCentral },
      select: { studentId: true },
    });
    return doc && doc.studentId === session.studentId ? null : 404;
  }
  if (entite === "ANNONCE") {
    const acteur = session.teacherId
      ? { type: "ENSEIGNANT" as const, id: session.teacherId }
      : session.studentId
        ? { type: "ETUDIANT" as const, id: session.studentId }
        : null;
    if (!acteur) return 401;
    const acces = await verifierAccesAnnonce(acteur, idCentral);
    return acces.ok ? null : acces.status;
  }
  try {
    if (session.teacherId) {
      await assertFileForTeacherAccess(session.teacherId, idCentral);
    } else if (session.studentId) {
      if (session.doctorant) await assertFileForDoctorantAccess(session.studentId, idCentral);
      else await assertFileForStudentAccess(session.studentId, idCentral);
    } else {
      return 401;
    }
    return null;
  } catch {
    return 404;
  }
}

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
  const student = !teacher && studentId ? await getCurrentStudent() : null;
  const refus = await accesAutorise(entite, idCentral, {
    teacherId: teacher?.id ?? null,
    studentId: studentId ?? null,
    doctorant: student ? estDoctorant(student) : false,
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
