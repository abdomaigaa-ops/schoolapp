import "server-only";
import { db } from "@/lib/db";

/**
 * Service de domaine « annonces » : contrôle d'accès d'une annonce pour un
 * acteur authentifié. Le web vérifie lui-même l'audience, même en mode http :
 * les en-têtes X-Acteur transmis au central ne remplacent pas ce contrôle.
 */

export type ActeurAnnonce = { type: "ETUDIANT" | "ENSEIGNANT"; id: string };

async function chargerAnnonce(id: string) {
  const annonce = await db.announcement.findUnique({ where: { id } });
  return annonce && !annonce.annule ? annonce : null;
}

export type AnnonceRow = NonNullable<Awaited<ReturnType<typeof chargerAnnonce>>>;

export type AccesAnnonce =
  | { ok: true; annonce: AnnonceRow }
  | { ok: false; status: 403 | 404 };

function estDoctorant(student: { level: string }): boolean {
  return /^doctorat/i.test(student.level.trim());
}

export async function verifierAccesAnnonce(acteur: ActeurAnnonce, id: string): Promise<AccesAnnonce> {
  const annonce = await chargerAnnonce(id);
  if (!annonce) return { ok: false, status: 404 };

  if (acteur.type === "ENSEIGNANT") {
    return annonce.audience === "TEACHER" ? { ok: true, annonce } : { ok: false, status: 403 };
  }

  const student = await db.student.findUnique({ where: { id: acteur.id } });
  if (!student) return { ok: false, status: 404 };

  let allowed = false;
  if (annonce.audience === "DOCTORANT") {
    allowed = estDoctorant(student);
  } else if (annonce.audience === "STUDENT") {
    allowed =
      (!annonce.program || annonce.program === student.program) &&
      (!annonce.level || annonce.level === student.level) &&
      (!annonce.group || annonce.group === student.group);
  }
  return allowed ? { ok: true, annonce } : { ok: false, status: 403 };
}

/**
 * Épinglage d'une annonce par l'administration : présence dans l'en-tête du
 * tableau de bord et durée de vie (pinnedUntil, null = jusqu'au dépointage).
 * Renvoie null si l'annonce est introuvable ou annulée.
 */
export async function definirEpinglageAnnonce(
  id: string,
  pinned: boolean,
  pinnedUntil: Date | null,
): Promise<{ id: string; pinned: boolean; pinnedUntil: string | null } | null> {
  const annonce = await db.announcement.findUnique({
    where: { id },
    select: { id: true, annule: true },
  });
  if (!annonce || annonce.annule) return null;
  const mise = await db.announcement.update({
    where: { id },
    data: { pinned, pinnedUntil: pinned ? pinnedUntil : null },
    select: { id: true, pinned: true, pinnedUntil: true },
  });
  return {
    id: mise.id,
    pinned: mise.pinned,
    pinnedUntil: mise.pinnedUntil ? mise.pinnedUntil.toISOString() : null,
  };
}
