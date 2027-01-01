import { NextResponse } from "next/server";
import { cleCentraleValide } from "@/features/mot-de-passe/server/auth-centrale";
import { deciderDemande, type DecisionReinitialisation } from "@/features/mot-de-passe/server/service";

export const dynamic = "force-dynamic";

/**
 * Décision du central sur une demande : accepter (le central génère ensuite
 * le mot de passe provisoire et le transmet par synchronisation) ou refuser.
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
  const cles = Object.keys(b);
  if (cles.some((k) => !["decision", "traiteePar"].includes(k))) {
    return NextResponse.json({ erreur: "CHAMP_INCONNU" }, { status: 400 });
  }
  const decision = b.decision;
  if (decision !== "accepter" && decision !== "refuser") {
    return NextResponse.json({ erreur: "DECISION_INVALIDE" }, { status: 400 });
  }
  if (b.traiteePar !== undefined && (typeof b.traiteePar !== "string" || b.traiteePar.length > 160)) {
    return NextResponse.json({ erreur: "VALIDATION" }, { status: 400 });
  }
  const { id } = await context.params;
  if (!id || id.length > 200) {
    return NextResponse.json({ erreur: "VALIDATION" }, { status: 400 });
  }
  const resultat = await deciderDemande(
    id,
    decision as DecisionReinitialisation,
    typeof b.traiteePar === "string" ? b.traiteePar : null,
  );
  if (!resultat.ok) {
    return NextResponse.json(
      { erreur: resultat.code },
      { status: resultat.code === "INTROUVABLE" ? 404 : 409 },
    );
  }
  return NextResponse.json({ demande: resultat.demande });
}
