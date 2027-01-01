import { beforeEach, describe, expect, it, vi } from "vitest";

const { teacherFindFirst, studentFindFirst, verifyPassword, createTeacherSession, cookieSet, createStudentSession, revokeCurrentStudentSession } =
  vi.hoisted(() => ({
    teacherFindFirst: vi.fn(),
    studentFindFirst: vi.fn(),
    verifyPassword: vi.fn(),
    createTeacherSession: vi.fn(),
    cookieSet: vi.fn(),
    createStudentSession: vi.fn(),
    revokeCurrentStudentSession: vi.fn(),
  }));

vi.mock("@/lib/db", () => ({
  db: {
    teacher: { findFirst: teacherFindFirst },
    student: { findFirst: studentFindFirst },
  },
}));
vi.mock("@/lib/password", () => ({
  verifyPassword,
  verifyPasswordAsync: verifyPassword,
  hashPasswordAsync: vi.fn(),
}));
vi.mock("@/lib/teacher-session", () => ({
  createTeacherSession,
  revokeCurrentTeacherSession: vi.fn(),
}));
vi.mock("@/lib/session", () => ({
  getCurrentStudent: vi.fn(),
  SESSION_COOKIE: "sid",
  isSecureRequest: vi.fn(async () => false),
  createStudentSession,
  revokeCurrentStudentSession,
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ set: cookieSet, delete: vi.fn() })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/brand", () => ({
  getBrand: vi.fn(async () => ({ profilEtablissement: "UNIVERSITE_LMD" })),
}));
vi.mock("@/lib/announcements", () => ({
  getStudentAnnouncements: vi.fn(),
  markAllAnnouncementsRead: vi.fn(),
  markAnnouncementRead: vi.fn(),
}));
vi.mock("@/lib/vocabulaire", () => ({
  vocabulaire: () => ({ identifiantAide: "Saisissez votre identifiant." }),
}));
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

describe("loginAction — portail unique, compte enseignant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    studentFindFirst.mockResolvedValue(null);
  });

  it("succès : crée la session et redirige vers l'espace enseignant", async () => {
    teacherFindFirst.mockResolvedValueOnce({
      id: "t1",
      teacherNumber: "ENS001",
      passwordHash: "hash",
    });
    verifyPassword.mockReturnValueOnce(true);
    createTeacherSession.mockResolvedValueOnce(undefined);
    await expect(
      loginAction({}, form({ identifiant: "ens001", motDePasse: "secret" })),
    ).rejects.toThrow("NEXT_REDIRECT:/enseignant");
    expect(createTeacherSession).toHaveBeenCalledWith("t1", false);
  });

  it("échec : identifiants incorrects, sans bouton Réessayer", async () => {
    teacherFindFirst.mockResolvedValueOnce({
      id: "t2",
      teacherNumber: "ENS002",
      passwordHash: "hash",
    });
    verifyPassword.mockReturnValueOnce(false);
    const state = await loginAction(
      {},
      form({ identifiant: "ens002", motDePasse: "mauvais" }),
    );
    expect(state.error).toBe("Identifiant ou mot de passe incorrect.");
    expect(state.retry).toBeUndefined();
    expect(createTeacherSession).not.toHaveBeenCalled();
  });

  it("erreur serveur simulée : message service indisponible et Réessayer", async () => {
    teacherFindFirst.mockRejectedValueOnce(new Error("base indisponible"));
    const state = await loginAction(
      {},
      form({ identifiant: "ens003", motDePasse: "secret" }),
    );
    expect(state.error).toContain("momentanément indisponible");
    expect(state.retry).toBe(true);
  });

  it("trop de tentatives : message dédié", async () => {
    teacherFindFirst.mockResolvedValue({ id: "t3", teacherNumber: "ENS003", passwordHash: "hash" });
    verifyPassword.mockReturnValue(false);
    let state = await loginAction({}, form({ identifiant: "ens-lock", motDePasse: "x" }));
    for (let i = 0; i < 5; i++) {
      state = await loginAction({}, form({ identifiant: "ens-lock", motDePasse: "x" }));
    }
    expect(state.error).toContain("Trop de tentatives");
  });
});

describe("loginAction (étudiant)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    teacherFindFirst.mockResolvedValue(null);
  });

  it("succès : pose le cookie et redirige vers le tableau de bord", async () => {
    studentFindFirst.mockResolvedValueOnce({
      id: "s1",
      passwordHash: "hash",
      enrollmentStatus: "INSCRIT",
      level: "Licence 2",
    });
    verifyPassword.mockReturnValueOnce(true);
    await expect(
      loginAction({}, form({ identifiant: "etudiant1", motDePasse: "secret" })),
    ).rejects.toThrow("NEXT_REDIRECT:/tableau-de-bord");
    expect(createStudentSession).toHaveBeenCalledWith("s1", false);
    expect(revokeCurrentStudentSession).toHaveBeenCalled();
  });

  it("compte créé par le central : connexion réussie", async () => {
    studentFindFirst.mockResolvedValueOnce({
      id: "stu-central",
      passwordHash: "hash-central",
      enrollmentStatus: "INSCRIT",
      level: "Licence 2",
    });
    verifyPassword.mockReturnValueOnce(true);
    await expect(
      loginAction({}, form({ identifiant: "stu-central", motDePasse: "secret" })),
    ).rejects.toThrow("NEXT_REDIRECT:/tableau-de-bord");
    expect(createStudentSession).toHaveBeenCalledWith("stu-central", false);
  });

  it("compte désactivé : connexion refusée", async () => {
    studentFindFirst.mockResolvedValueOnce({
      id: "stu-desactive",
      passwordHash: "hash",
      enrollmentStatus: "DESACTIVE",
      level: "Licence 2",
    });
    verifyPassword.mockReturnValueOnce(true);
    const state = await loginAction(
      {},
      form({ identifiant: "stu-desactive", motDePasse: "secret" }),
    );
    expect(state.error).toContain("en attente de validation");
    expect(createStudentSession).not.toHaveBeenCalled();
  });

  it("échec : identifiants incorrects", async () => {
    studentFindFirst.mockResolvedValueOnce({
      id: "s2",
      passwordHash: "hash",
      enrollmentStatus: "INSCRIT",
      level: "Licence 2",
    });
    verifyPassword.mockReturnValueOnce(false);
    const state = await loginAction(
      {},
      form({ identifiant: "etudiant2", motDePasse: "mauvais" }),
    );
    expect(state.error).toBe("Identifiant ou mot de passe incorrect.");
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it("erreur serveur simulée : message service indisponible et Réessayer", async () => {
    studentFindFirst.mockRejectedValueOnce(new Error("base indisponible"));
    const state = await loginAction(
      {},
      form({ identifiant: "etudiant3", motDePasse: "secret" }),
    );
    expect(state.error).toContain("momentanément indisponible");
    expect(state.retry).toBe(true);
  });

  it("aucun compte en dur : un identifiant de démo absent de la base est refusé", async () => {
    studentFindFirst.mockResolvedValueOnce(null);
    teacherFindFirst.mockResolvedValueOnce(null);
    const state = await loginAction(
      {},
      form({ identifiant: "ETU2400001", motDePasse: "unused-demo-test-password" }),
    );
    expect(state.error).toBe("Identifiant ou mot de passe incorrect.");
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(cookieSet).not.toHaveBeenCalled();
  });
});
