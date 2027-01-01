import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { analyzeCsv, MAX_REFUSED_LINES_LISTED } from "@/lib/notes-csv";
import { codeFeuilleEvaluation } from "@/lib/code-feuille";
import { buildErrorReportFileName } from "@/lib/notes-error-report";
import { importAnalysisStore } from "@/lib/notes-import-store";
import { getCurrentStudent } from "@/lib/session";
import { getEvaluationTp } from "@/features/doctorant/server/moi";

function problem(
  status: number,
  code: string,
  title: string,
  detail: string,
  traceId: string,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json(
    { type: "about:blank", title, status, code, detail, traceId, ...extra },
    { status, headers: { "Content-Type": "application/problem+json", "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const traceId = randomUUID();
  const student = await getCurrentStudent();
  if (!student) {
    return problem(
      404,
      "FEUILLE_INTROUVABLE",
      "Feuille introuvable",
      "Vous n'êtes pas affecté à cette feuille.",
      traceId,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return problem(400, "REQUETE_INVALIDE", "Requête invalide", "Le fichier n'a pas pu être lu.", traceId);
  }

  const evaluationId = typeof form.get("evaluationId") === "string" ? (form.get("evaluationId") as string) : "";
  const statut = typeof form.get("statut") === "string" ? (form.get("statut") as string) : "brouillon";
  const evaluation = await getEvaluationTp(student, evaluationId);
  if (!evaluation) {
    return problem(404, "FEUILLE_INTROUVABLE", "Feuille introuvable", "La feuille demandée n'existe pas.", traceId);
  }

  const fichier = form.get("fichier");
  if (!fichier || typeof fichier === "string") {
    return problem(400, "FICHIER_ABSENT", "Fichier absent", "Aucun fichier n'a été envoyé.", traceId);
  }

  const codeFeuille = codeFeuilleEvaluation({
    ue: evaluation.ue,
    type: evaluation.type,
    annee: evaluation.annee ?? null,
    semestre: evaluation.semestre ?? null,
  });
  const text = await fichier.text();
  const preview = analyzeCsv(
    text,
    codeFeuille,
    evaluation.etudiants.map((e) => e.matricule),
    fichier.name,
    fichier.size,
    statut === "verrouillee" || evaluation.statut === "soumis",
  );

  if (preview.fileError) {
    return problem(422, "FICHIER_NON_ACCEPTE", "Fichier non accepté", preview.fileError, traceId, { preview });
  }

  if (preview.rejectedCount > MAX_REFUSED_LINES_LISTED) {
    const reportFileName = buildErrorReportFileName(evaluation.ue.replace(/-/g, ""), "Travaux pratiques");
    const analysis = importAnalysisStore.save({
      teacherId: student.id,
      evaluationId: evaluation.id,
      sheetCode: codeFeuille,
      fileName: fichier.name,
      reportFileName,
      rejected: preview.rejected,
    });
    return NextResponse.json(
      { preview: { ...preview, rejected: [] }, analysisId: analysis.analysisId },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { preview, analysisId: null },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
