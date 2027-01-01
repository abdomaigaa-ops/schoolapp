import { db } from "@/lib/db";

/**
 * Rend la base compatible avec les annonces par public (enseignant,
 * doctorant, etudiant) sans changement de schema Prisma ni db:push.
 * Idempotent : ne fait rien si la colonne et les tables existent deja.
 *
 * Sur PostgreSQL (provider != sqlite) le schéma est appliqué par Prisma
 * (db push / migrations) : cette routine de compatibilité SQLite est
 * désactivée pour éviter les requêtes PRAGMA spécifiques à SQLite.
 */
let pret: Promise<void> | null = null;

export function ensureAnnouncementSchema(): Promise<void> {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.startsWith("file:")) {
    return Promise.resolve();
  }
  if (!pret) {
    pret = appliquer().catch((e) => {
      pret = null;
      throw e;
    });
  }
  return pret;
}

async function appliquer(): Promise<void> {
  const colonnes = await db.$queryRawUnsafe<{ name: string }[]>("PRAGMA table_info(Announcement)");
  if (!colonnes.some((c) => c.name === "audience")) {
    await db.$executeRawUnsafe(
      "ALTER TABLE Announcement ADD COLUMN audience TEXT NOT NULL DEFAULT 'STUDENT'",
    );
  }
  if (!colonnes.some((c) => c.name === "pinned")) {
    await db.$executeRawUnsafe(
      "ALTER TABLE Announcement ADD COLUMN pinned BOOLEAN NOT NULL DEFAULT false",
    );
  }
  if (!colonnes.some((c) => c.name === "pinnedUntil")) {
    await db.$executeRawUnsafe("ALTER TABLE Announcement ADD COLUMN pinnedUntil DATETIME");
  }
  await db.$executeRawUnsafe(
    "CREATE INDEX IF NOT EXISTS Announcement_pinned_pinnedUntil_idx ON Announcement(pinned, pinnedUntil)",
  );
  await db.$executeRawUnsafe(
    "CREATE INDEX IF NOT EXISTS Announcement_audience_publishedAt_idx ON Announcement(audience, publishedAt)",
  );
  await db.$executeRawUnsafe(
    "CREATE TABLE IF NOT EXISTS AnnouncementReadTeacher (" +
      "id TEXT NOT NULL PRIMARY KEY, " +
      "announcementId TEXT NOT NULL, " +
      "teacherId TEXT NOT NULL, " +
      "readAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
      "CONSTRAINT AnnouncementReadTeacher_announcementId_fkey FOREIGN KEY (announcementId) REFERENCES Announcement(id) ON DELETE CASCADE ON UPDATE CASCADE, " +
      "CONSTRAINT AnnouncementReadTeacher_teacherId_fkey FOREIGN KEY (teacherId) REFERENCES Teacher(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  );
  await db.$executeRawUnsafe(
    "CREATE UNIQUE INDEX IF NOT EXISTS AnnouncementReadTeacher_announcementId_teacherId_key ON AnnouncementReadTeacher(announcementId, teacherId)",
  );
  await db.$executeRawUnsafe(
    "CREATE INDEX IF NOT EXISTS AnnouncementReadTeacher_teacherId_idx ON AnnouncementReadTeacher(teacherId)",
  );
  await db.$executeRawUnsafe(
    "CREATE TABLE IF NOT EXISTS AnnouncementReadDoctorant (" +
      "id TEXT NOT NULL PRIMARY KEY, " +
      "announcementId TEXT NOT NULL, " +
      "studentId TEXT NOT NULL, " +
      "readAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
      "CONSTRAINT AnnouncementReadDoctorant_announcementId_fkey FOREIGN KEY (announcementId) REFERENCES Announcement(id) ON DELETE CASCADE ON UPDATE CASCADE, " +
      "CONSTRAINT AnnouncementReadDoctorant_studentId_fkey FOREIGN KEY (studentId) REFERENCES Student(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  );
  await db.$executeRawUnsafe(
    "CREATE UNIQUE INDEX IF NOT EXISTS AnnouncementReadDoctorant_announcementId_studentId_key ON AnnouncementReadDoctorant(announcementId, studentId)",
  );
  await db.$executeRawUnsafe(
    "CREATE INDEX IF NOT EXISTS AnnouncementReadDoctorant_studentId_idx ON AnnouncementReadDoctorant(studentId)",
  );
}

export default ensureAnnouncementSchema;