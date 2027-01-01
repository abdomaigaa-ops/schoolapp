import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";

async function main() {
  const db = new PrismaClient();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await db.studentSession.create({ data: { studentId: "ETU2400001", tokenHash: hash, expiresAt } });
  console.log(token);
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
