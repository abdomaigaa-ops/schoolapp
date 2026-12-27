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
