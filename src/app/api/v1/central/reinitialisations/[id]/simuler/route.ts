import { NextResponse } from "next/server";
import { cleCentraleValide } from "@/features/mot-de-passe/server/auth-centrale";
import { simulerDecisionCentrale, type DecisionReinitialisation } from "@/features/mot-de-passe/server/service";

export const dynamic = "force-dynamic";

/**
 * Démonstration uniquement : central simulé. Refuse de répondre en mode
 * central HTTP (le vrai central fait le travail). Ne retourne jamais le mot
 * de passe provisoire : celui-ci est envoyé à l'e-mail personnel enregistré.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!cleCentraleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json({ erreur: "TYPE_CONTENU_INVALIDE" }, { status: 415 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  if (Object.keys(b).some((k) => k !== "decision")) {
    return NextResponse.json({ erreur: "CHAMP_INCONNU" }, { status: 400 });
  }
  if (b.decision !== "accepter" && b.decision !== "refuser") {
    return NextResponse.json({ erreur: "DECISION_INVALIDE" }, { status: 400 });
  }
  const { id } = await context.params;
  if (!id || id.length > 200) {
    return NextResponse.json({ erreur: "VALIDATION" }, { status: 400 });
  }
  const resultat = await simulerDecisionCentrale(id, b.decision as DecisionReinitialisation);
  if (!resultat.ok) {
    const status = resultat.code === "INTROUVABLE" ? 404 : resultat.code === "DEJA_TRAITEE" ? 409 : 403;
    return NextResponse.json({ erreur: resultat.code }, { status });
  }
  return NextResponse.json({
    statut: resultat.statut,
    emailEnvoye: resultat.emailEnvoye ?? false,
  });
}
