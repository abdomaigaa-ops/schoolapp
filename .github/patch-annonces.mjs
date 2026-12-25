import fs from 'fs';

const ensure = `import { db } from "@/lib/db";

/**
 * Rend la base compatible avec les annonces par public (enseignant,
 * doctorant, etudiant) sans changement de schema Prisma ni db:push.
 * Idempotent : ne fait rien si la colonne et les tables existent deja.
 */
let pret: Promise<void> | null = null;

export function ensureAnnouncementSchema(): Promise<void> {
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
`;
fs.writeFileSync('src/lib/ensure-announcement-schema.ts', ensure);

let p = 'src/lib/announcements.ts';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) throw new Error('NOT FOUND: ' + a.slice(0, 80));
  s = s.replace(a, b);
};
rep('import { db } from "@/lib/db";', 'import { db } from "@/lib/db";\nimport { ensureAnnouncementSchema } from "@/lib/ensure-announcement-schema";');
rep('export async function getTeacherAnnouncements(teacher: { id: string }): Promise<AnnouncementView[]> {\n  const rows', 'export async function getTeacherAnnouncements(teacher: { id: string }): Promise<AnnouncementView[]> {\n  await ensureAnnouncementSchema();\n  const rows');
rep('export async function getDoctorantAnnouncements(student: { id: string }): Promise<AnnouncementView[]> {\n  const rows', 'export async function getDoctorantAnnouncements(student: { id: string }): Promise<AnnouncementView[]> {\n  await ensureAnnouncementSchema();\n  const rows');
rep('export async function markTeacherAnnouncementRead(teacherId: string, announcementId: string): Promise<boolean> {\n  const targeted', 'export async function markTeacherAnnouncementRead(teacherId: string, announcementId: string): Promise<boolean> {\n  await ensureAnnouncementSchema();\n  const targeted');
rep('export async function markDoctorantAnnouncementRead(studentId: string, announcementId: string): Promise<boolean> {\n  const targeted', 'export async function markDoctorantAnnouncementRead(studentId: string, announcementId: string): Promise<boolean> {\n  await ensureAnnouncementSchema();\n  const targeted');
fs.writeFileSync(p, s);

p = 'prisma/harmoniser.mjs';
let h = fs.readFileSync(p, 'utf8');
const ancre = 'async function main() {';
if (!h.includes(ancre)) throw new Error('NOT FOUND main');
const bloc = ancre + `
  // 0. Base compatible avec les annonces par public (colonne audience et
  //    tables de lecture enseignant / doctorant), sans db:push.
  const colonnesAnnonce = await db.$queryRawUnsafe("PRAGMA table_info(Announcement)");
  if (!colonnesAnnonce.some((c) => c.name === "audience")) {
    await db.$executeRawUnsafe("ALTER TABLE Announcement ADD COLUMN audience TEXT NOT NULL DEFAULT 'STUDENT'");
  }
  await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS Announcement_audience_publishedAt_idx ON Announcement(audience, publishedAt)");
  await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS AnnouncementReadTeacher (id TEXT NOT NULL PRIMARY KEY, announcementId TEXT NOT NULL, teacherId TEXT NOT NULL, readAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT AnnouncementReadTeacher_announcementId_fkey FOREIGN KEY (announcementId) REFERENCES Announcement(id) ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT AnnouncementReadTeacher_teacherId_fkey FOREIGN KEY (teacherId) REFERENCES Teacher(id) ON DELETE CASCADE ON UPDATE CASCADE)");
  await db.$executeRawUnsafe("CREATE UNIQUE INDEX IF NOT EXISTS AnnouncementReadTeacher_announcementId_teacherId_key ON AnnouncementReadTeacher(announcementId, teacherId)");
  await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS AnnouncementReadTeacher_teacherId_idx ON AnnouncementReadTeacher(teacherId)");
  await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS AnnouncementReadDoctorant (id TEXT NOT NULL PRIMARY KEY, announcementId TEXT NOT NULL, studentId TEXT NOT NULL, readAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT AnnouncementReadDoctorant_announcementId_fkey FOREIGN KEY (announcementId) REFERENCES Announcement(id) ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT AnnouncementReadDoctorant_studentId_fkey FOREIGN KEY (studentId) REFERENCES Student(id) ON DELETE CASCADE ON UPDATE CASCADE)");
  await db.$executeRawUnsafe("CREATE UNIQUE INDEX IF NOT EXISTS AnnouncementReadDoctorant_announcementId_studentId_key ON AnnouncementReadDoctorant(announcementId, studentId)");
  await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS AnnouncementReadDoctorant_studentId_idx ON AnnouncementReadDoctorant(studentId)");`;
h = h.replace(ancre, bloc);
fs.writeFileSync(p, h);
console.log('ok');
