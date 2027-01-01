import "server-only";
import { db } from "@/lib/db";

/**
 * Service de domaine « comptes » : tentatives de connexion (persistées en
 * base avec repli mémoire), recherche des comptes étudiant/enseignant et
 * marquage global des notifications lues.
 */

const attempts = new Map<string, { count: number; until: number }>();

export async function getTentativeConnexion(key: string): Promise<{ count: number; until: number } | null> {
  if (db.loginAttempt?.findUnique) {
    const r = await db.loginAttempt.findUnique({ where: { key } });
    if (!r) return null;
    return { count: r.count, until: r.until ? r.until.getTime() : 0 };
  }
  return attempts.get(key) ?? null;
}

/** Au-delà de cette durée sans mise à jour, une ligne non verrouillée est purgée (identifiants inconnus). */
export const FENETRE_TENTATIVE_MS = 24 * 60 * 60 * 1000;

export async function enregistrerTentativeConnexion(key: string, count: number, until: number): Promise<void> {
  if (db.loginAttempt?.upsert) {
    await db.loginAttempt.upsert({
      where: { key },
      create: { key, count, until: until > 0 ? new Date(until) : null },
      update: { count, until: until > 0 ? new Date(until) : null },
    });
    // Plafond des lignes : un identifiant inconnu essayé crée une ligne ; on purge
    // les verrous expirés et les lignes non verrouillées anciennes des autres clés.
    if (db.loginAttempt.deleteMany) {
      const maintenant = new Date();
      await db.loginAttempt
        .deleteMany({
          where: {
            key: { not: key },
            OR: [
              { until: { lt: maintenant } },
              { until: null, updatedAt: { lt: new Date(maintenant.getTime() - FENETRE_TENTATIVE_MS) } },
            ],
          },
        })
        .catch(() => {});
    }
  } else {
    attempts.set(key, { count, until });
  }
}

export async function effacerTentativeConnexion(key: string): Promise<void> {
  if (db.loginAttempt?.delete) {
    await db.loginAttempt.delete({ where: { key } }).catch(() => {});
  } else {
    attempts.delete(key);
  }
}

export async function chercherComptesConnexion(identifiant: string, key: string, keyUpper: string) {
  return Promise.all([
    db.student.findFirst({
      where: {
        OR: [{ email: key }, { studentNumber: identifiant }, { studentNumber: keyUpper }],
      },
      select: { id: true, passwordHash: true, enrollmentStatus: true, level: true, mustChangePassword: true, passwordExpiresAt: true },
    }),
    db.teacher.findFirst({
      where: {
        OR: [{ email: key }, { teacherNumber: keyUpper }],
        profileDonnees: "UNIVERSITE_LMD",
        roleCode: "ENSEIGNANT",
        accountStatus: "ACTIF",
      },
      select: { id: true, teacherNumber: true, passwordHash: true, mustChangePassword: true, passwordExpiresAt: true },
    }),
  ]);
}

export async function marquerToutesNotificationsLues(studentId: string): Promise<void> {
  await db.notification.updateMany({
    where: { studentId, readAt: null },
    data: { readAt: new Date() },
  });
}
