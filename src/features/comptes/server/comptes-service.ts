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

export async function enregistrerTentativeConnexion(key: string, count: number, until: number): Promise<void> {
  if (db.loginAttempt?.upsert) {
    await db.loginAttempt.upsert({
      where: { key },
      create: { key, count, until: until > 0 ? new Date(until) : null },
      update: { count, until: until > 0 ? new Date(until) : null },
    });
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
