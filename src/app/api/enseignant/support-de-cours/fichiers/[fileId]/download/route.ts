import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { problem } from "@/features/support-cours/server/http";
import { accesCopieLocale, servirCopieLocale } from "@/features/documents/server/copie-locale";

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
  const acces = await accesCopieLocale("FICHIER_COURS", fileId, { teacherId: teacher.id, studentId: null });
  if (acces !== null) {
    return problem(
      acces === 404 ? 404 : acces,
      acces === 404 ? "ELEMENT_INTROUVABLE" : "ACCES_REFUSE",
      acces === 404 ? "Élément introuvable" : "Accès refusé",
      acces === 404 ? "Ce fichier n'existe plus." : "Vous n'avez pas accès à ce fichier.",
      randomUUID(),
    );
  }
  return servirCopieLocale("FICHIER_COURS", fileId);
}
