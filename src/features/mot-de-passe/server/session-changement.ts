import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { isSecureRequest } from "@/lib/session";
import type { ActeurType } from "./service";

export const CHANGEMENT_COOKIE = "schoolapp_pwd_change";
const DUREE_MINUTES = 15;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Session courte accordée après une connexion avec mot de passe provisoire :
 * elle n'ouvre QUE la page de changement obligatoire (aucune autre page ni
 * API ne lit ce cookie). Retourne le jeton pour les tests appelants.
 */
export async function creerSessionChangement(acteurType: ActeurType, acteurId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DUREE_MINUTES * 60 * 1000);
  await db.sessionChangementMotDePasse.create({
    data: { tokenHash: hashToken(token), acteurType, acteurId, expiresAt },
  });
  const store = await cookies();
  store.set(CHANGEMENT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
    maxAge: DUREE_MINUTES * 60,
  });
  return token;
}

export async function lireSessionChangement(): Promise<{
  id: string;
  acteurType: ActeurType;
  acteurId: string;
} | null> {
  const store = await cookies();
  const token = store.get(CHANGEMENT_COOKIE)?.value;
  if (!token) return null;
  const session = await db.sessionChangementMotDePasse.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;
  return {
    id: session.id,
    acteurType: session.acteurType as ActeurType,
    acteurId: session.acteurId,
  };
}

export async function supprimerSessionChangement(): Promise<void> {
  const store = await cookies();
  const token = store.get(CHANGEMENT_COOKIE)?.value;
  if (token) {
    await db.sessionChangementMotDePasse.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(CHANGEMENT_COOKIE);
}
