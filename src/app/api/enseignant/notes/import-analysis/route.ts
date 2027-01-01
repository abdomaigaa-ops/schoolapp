import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getEtudiantsFeuille, getFeuilleEnseignant } from "@/app/enseignant/notes/notes-persistance";
import { analyzeCsv, MAX_REFUSED_LINES_LISTED } from "@/lib/notes-csv";
import { buildErrorReportFileName } from "@/lib/notes-error-report";
import { importAnalysisStore } from "@/lib/notes-import-store";
import { getCurrentTeacher } from "@/lib/teacher-session";

/**
 * Analyse d'un fichier CSV de notes (multipart, sans écriture).
 * L'enseignant doit être connecté ; toute feuille inconnue ou non affectée
 * répond 404. Les erreurs suivent ProblemDetails avec code stable et traceId.
 */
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
  const teacher = await getCurrentTeacher();
  if (!teacher) {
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
  const evaluation = await getFeuilleEnseignant(teacher.id, evaluationId);
  if (!evaluation) {
    return problem(404, "FEUILLE_INTROUVABLE", "Feuille introuvable", "La feuille demandée n'existe pas.", traceId);
  }
  const etudiants = await getEtudiantsFeuille(evaluation.id);

  const fichier = form.get("fichier");
  if (!fichier || typeof fichier === "string") {
    return problem(400, "FICHIER_ABSENT", "Fichier absent", "Aucun fichier n'a été envoyé.", traceId);
  }

  const codeFeuille = evaluation.code;
  const text = await fichier.text();
  const preview = analyzeCsv(
    text,
    codeFeuille,
    etudiants.map((s) => s.number),
    fichier.name,
    fichier.size,
    statut === "verrouillee",
  );

  if (preview.fileError) {
    return problem(422, "FICHIER_NON_ACCEPTE", "Fichier non accepté", preview.fileError, traceId, { preview });
  }

  // À partir du seuil, la liste n'est plus renvoyée : seule l'analyse serveur
  // conserve les lignes pour générer le rapport d'erreurs à la demande.
  if (preview.rejectedCount > MAX_REFUSED_LINES_LISTED) {
    const reportFileName = buildErrorReportFileName(evaluation.code, evaluation.evaluation);
    const analysis = importAnalysisStore.save({
      teacherId: teacher.id,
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
