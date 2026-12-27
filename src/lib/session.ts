import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

export const SESSION_COOKIE = "schoolapp_student";

const DEFAULT_SESSION_SECONDS = 60 * 60 * 8;
const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function isSecureRequest(): Promise<boolean> {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  let host = "";
  let proto = "";
  try {
    const h = await headers();
    host = h.get("host") ?? "";
    proto = (h.get("x-forwarded-proto") ?? "").toLowerCase();
  } catch {
    // headers() indisponible hors contexte de requête
  }
  if (proto === "https") return true;
  if (proto === "http") return false;
  const hostname = host.split(":")[0].toLowerCase();
  const isLocal =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  if (isLocal) return false;
  return process.env.NODE_ENV === "production";
}

export async function getStudentId(): Promise<string | null> {
  const student = await getCurrentStudent();
  return student?.id ?? null;
}

export async function getCurrentStudent() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.studentSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { student: true },
  });

  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
    return null;
  }
  if (session.student.enrollmentStatus !== "INSCRIT") {
    await db.studentSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }

  return session.student;
}

export async function requireStudent() {
  const student = await getCurrentStudent();
  if (!student) redirect("/connexion");
  return student;
}

export async function createStudentSession(studentId: string, remember: boolean) {
  const token = randomBytes(32).toString("base64url");
  const maxAge = remember ? REMEMBER_SESSION_SECONDS : DEFAULT_SESSION_SECONDS;
  const expiresAt = new Date(Date.now() + maxAge * 1000);

  await db.studentSession.create({
    data: { studentId, tokenHash: hashToken(token), expiresAt },
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
    maxAge,
  });
}

export async function revokeCurrentStudentSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.studentSession.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  store.delete(SESSION_COOKIE);
}
