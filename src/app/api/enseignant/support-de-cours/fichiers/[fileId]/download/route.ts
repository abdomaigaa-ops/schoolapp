import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { modeCentral } from "@/lib/central/config";
import { relayerOuErreur } from "@/lib/central/relais";
import { apiErrorResponse, problem } from "@/features/support-cours/server/http";
import {
  contentDispositionAttachment,
  getFileForDownload,
} from "@/features/support-cours/server/support-service";
import { assertFileForTeacherAccess } from "@/features/support-cours/server/support-access";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const teacher = await getCurrentTeacher();
  if (!teacher) {
    return problem(
      401,
      "NON_AUTHENTIFIE",
      "Non authentifié",
      "Vous devez être connecté pour télécharger ce fichier.",
      randomUUID(),
    );
  }
  const { fileId } = await params;
  if (modeCentral() === "http") {
    // Le web vérifie lui-même l'accès avant de relayer le contenu central.
    try {
      await assertFileForTeacherAccess(teacher.id, fileId);
    } catch (error) {
      return apiErrorResponse(error);
    }
    const reponse = await relayerOuErreur(
      `/fichiers/${encodeURIComponent(fileId)}/contenu`,
      undefined,
      { type: "ENSEIGNANT", id: teacher.id },
    );
    return reponse ?? problem(404, "ELEMENT_INTROUVABLE", "Élément introuvable", "Ce fichier n'existe plus.", randomUUID());
  }
  try {
    const file = await getFileForDownload(teacher.id, fileId);
    const body = new Uint8Array(file.content as Uint8Array);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType || "application/octet-stream",
        "Content-Disposition": contentDispositionAttachment(file.name),
        "Content-Length": String(body.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
