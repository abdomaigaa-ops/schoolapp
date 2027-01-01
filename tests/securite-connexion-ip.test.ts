import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  teacherFindFirst: vi.fn(),
  studentFindFirst: vi.fn(),
  verifyPassword: vi.fn(),
  createTeacherSession: vi.fn(),
  cookieSet: vi.fn(),
  createStudentSession: vi.fn(),
  revokeCurrentStudentSession: vi.fn(),
  ip: { valeur: "203.0.113.7" },
}));

vi.mock("@/lib/db", () => ({
  db: {
    teacher: { findFirst: m.teacherFindFirst },
    student: { findFirst: m.studentFindFirst },
  },
}));
vi.mock("@/lib/password", () => ({ verifyPassword: m.verifyPassword }));
vi.mock("@/lib/teacher-session", () => ({
  createTeacherSession: m.createTeacherSession,
  revokeCurrentTeacherSession: vi.fn(),
}));
vi.mock("@/lib/session", () => ({
  getCurrentStudent: vi.fn(),
  SESSION_COOKIE: "sid",
  isSecureRequest: vi.fn(async () => false),
  createStudentSession: m.createStudentSession,
  revokeCurrentStudentSession: m.revokeCurrentStudentSession,
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ set: m.cookieSet, delete: vi.fn() })),
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": m.ip.valeur })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/brand", () => ({ getBrand: vi.fn(async () => ({ profilEtablissement: "UNIVERSITE_LMD" })) }));
vi.mock("@/lib/announcements", () => ({
  getStudentAnnouncements: vi.fn(),
  markAllAnnouncementsRead: vi.fn(),
  markAnnouncementRead: vi.fn(),
}));
vi.mock("@/lib/vocabulaire", () => ({ vocabulaire: () => ({ identifiantAide: "Saisissez votre identifiant." }) }));
vi.mock("@/lib/adapter", () => ({ adapter: {} }));
vi.mock("@/lib/cache", () => ({ cached: vi.fn() }));
vi.mock("@/lib/notifications", () => ({
  createNotification: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
  restoreNotificationsRead: vi.fn(),
}));
vi.mock("@/lib/documents", () => ({
  DOCUMENT_TYPES: [],
  DOCUMENT_TYPE_LABELS: {},
  documentDetail: vi.fn(),
  toDocumentRow: vi.fn(),
}));

import { loginAction } from "@/app/actions";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

async function echouer(prefixe: string, n: number) {
  let etat: { error?: string } = {};
  for (let i = 0; i < n; i++) {
    etat = await loginAction({}, form({ identifiant: `${prefixe}-${i}`, motDePasse: "mauvais" }));
  }
  return etat;
}

beforeEach(() => {
  vi.clearAllMocks();
  m.studentFindFirst.mockResolvedValue(null);
  m.teacherFindFirst.mockResolvedValue(null);
  m.verifyPassword.mockReturnValue(false);
});

describe("connexion — limite par adresse cliente", () => {
  it("20 échecs depuis une même IP bloquent la 21e tentative avant toute lecture de compte", async () => {
    m.ip.valeur = "198.51.100.10";
    const etat = await echouer("ip-bloquee", 20);
    expect(etat.error).toBe("Identifiant ou mot de passe incorrect.");
    m.studentFindFirst.mockClear();
    m.teacherFindFirst.mockClear();
    const bloque = await loginAction({}, form({ identifiant: "ip-bloquee-x", motDePasse: "mauvais" }));
    expect(bloque.error).toContain("Trop de tentatives depuis cette connexion");
    expect(m.studentFindFirst).not.toHaveBeenCalled();
    expect(m.teacherFindFirst).not.toHaveBeenCalled();
  });

  it("une autre IP n'est pas bloquée par les échecs de la première", async () => {
    m.ip.valeur = "198.51.100.11";
    await echouer("ip-a", 20);
    expect((await loginAction({}, form({ identifiant: "ip-a-bloque", motDePasse: "x" }))).error).toContain(
      "depuis cette connexion",
    );
    m.ip.valeur = "198.51.100.12";
    const etat = await loginAction({}, form({ identifiant: "ip-b-ok", motDePasse: "x" }));
    expect(etat.error).toBe("Identifiant ou mot de passe incorrect.");
    expect(m.studentFindFirst).toHaveBeenCalled();
  });

  it("une connexion réussie remet le compteur de l'IP à zéro", async () => {
    m.ip.valeur = "198.51.100.13";
    await echouer("ip-c", 15);

    m.studentFindFirst.mockResolvedValueOnce({
      id: "s-ip-c",
      passwordHash: "hash",
      enrollmentStatus: "INSCRIT",
      level: "Licence 2",
    });
    m.verifyPassword.mockReturnValueOnce(true);
    await expect(
      loginAction({}, form({ identifiant: "etudiant-reussi", motDePasse: "secret" })),
    ).rejects.toThrow("NEXT_REDIRECT:/tableau-de-bord");

    const etat = await echouer("ip-c-apres", 15);
    expect(etat.error).toBe("Identifiant ou mot de passe incorrect.");
  });
});
