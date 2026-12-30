import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getFeuilleEnseignant } from "@/app/enseignant/notes/notes-persistance";
import { buildErrorReportCsv } from "@/lib/notes-error-report";
import { importAnalysisStore } from "@/lib/notes-import-store";
import { getCurrentTeacher } from "@/lib/teacher-session";

/**
 * Rapport des erreurs de la dernière analyse d'un fichier de notes.
 * Généré à la demande, sans écriture dans les notes. Seul l'enseignant qui a
 * lancé l'analyse y accède ; sinon 404. L'analyse expire après 30 minutes.
 */
function problem(
  status: number,
  code: string,
  title: string,
  detail: string,
  traceId: string,
) {
  return NextResponse.json(
    { type: "about:blank", title, status, code, detail, traceId },
    {
      status,
      headers: { "Content-Type": "application/problem+json", "Cache-Control": "no-store" },
    },
  );
}

type RouteContext = { params: Promise<{ evaluationId: string; analysisId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const traceId = randomUUID();
  const teacher = await getCurrentTeacher();
  if (!teacher) {
    return problem(
      404,
      "RAPPORT_INTROUVABLE",
      "Rapport introuvable",
      "Le rapport demandé n'existe pas ou n'est plus disponible.",
      traceId,
    );
  }

  const { evaluationId, analysisId } = await context.params;
  const evaluation = await getFeuilleEnseignant(teacher.id, evaluationId);
  if (!evaluation) {
    return problem(
      404,
      "RAPPORT_INTROUVABLE",
      "Rapport introuvable",
      "Le rapport demandé n'existe pas ou n'est plus disponible.",
      traceId,
    );
  }

  const lookup = importAnalysisStore.get(analysisId, teacher.id, evaluationId);
  if (lookup.status === "not-found") {
    return problem(
      404,
      "RAPPORT_INTROUVABLE",
      "Rapport introuvable",
      "Le rapport demandé n'existe pas ou n'est plus disponible.",
      traceId,
    );
  }
  if (lookup.status === "expired") {
    return problem(
      410,
      "RAPPORT_EXPIRE",
      "Rapport expiré",
      "Le rapport n'est plus disponible. Importez à nouveau le fichier.",
      traceId,
    );
  }

  const csv = buildErrorReportCsv(lookup.analysis.rejected);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${lookup.analysis.reportFileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
