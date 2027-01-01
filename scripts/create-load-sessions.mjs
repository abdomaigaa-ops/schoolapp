import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";

const db = new PrismaClient();

async function main() {
  const student = await db.student.findFirst({ where: { studentNumber: "ETU2400001" } });
  if (!student) throw new Error("Étudiant de démonstration introuvable.");
  const teacher = await db.teacher.findFirst({ where: { teacherNumber: "ENS240001" } });
  if (!teacher) throw new Error("Enseignant de démonstration introuvable.");

  const make = async () => {
    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    return { token, expiresAt, hash };
  };

  const s = await make();
  await db.studentSession.create({
    data: { studentId: student.id, tokenHash: s.hash, expiresAt: s.expiresAt },
  });

  const t = await make();
  await db.teacherSession.create({
    data: { teacherId: teacher.id, tokenHash: t.hash, expiresAt: t.expiresAt },
  });

  console.log(`STUDENT_SESSION=${s.token}`);
  console.log(`TEACHER_SESSION=${t.token}`);

  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
