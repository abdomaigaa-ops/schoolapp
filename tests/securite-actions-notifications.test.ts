import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getCurrentStudent: vi.fn(),
  marquerToutesNotificationsLues: vi.fn(async () => undefined),
  revalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() })) }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/session", () => ({
  getCurrentStudent: m.getCurrentStudent,
  SESSION_COOKIE: "sid",
  isSecureRequest: vi.fn(async () => false),
  createStudentSession: vi.fn(),
  revokeCurrentStudentSession: vi.fn(),
}));
vi.mock("@/lib/teacher-session", () => ({
  createTeacherSession: vi.fn(),
  getCurrentTeacher: vi.fn(async () => null),
  revokeCurrentTeacherSession: vi.fn(),
}));
vi.mock("@/lib/password", () => ({ verifyPassword: vi.fn(() => false) }));
vi.mock("@/features/comptes/server/comptes-service", () => ({
  chercherComptesConnexion: vi.fn(async () => [null, null]),
  effacerTentativeConnexion: vi.fn(),
  enregistrerTentativeConnexion: vi.fn(),
  getTentativeConnexion: vi.fn(async () => null),
  marquerToutesNotificationsLues: m.marquerToutesNotificationsLues,
}));
vi.mock("@/features/etudiants/server/etudiant-service", () => ({
  creerDemandeDocument: vi.fn(),
  getAbsenceEtudiant: vi.fn(),
  getDemandesDocumentEnAttente: vi.fn(async () => []),
  getEtudiantParId: vi.fn(),
  mettreAJourJustificatifAbsence: vi.fn(),
  referenceDocumentExiste: vi.fn(async () => false),
}));
vi.mock("@/features/mot-de-passe/server/session-changement", () => ({ creerSessionChangement: vi.fn() }));
vi.mock("@/features/mot-de-passe/server/service", () => ({ provisoireValide: vi.fn(() => true) }));
vi.mock("@/lib/adapter", () => ({ adapter: {} }));
vi.mock("@/lib/cache", () => ({ cached: vi.fn() }));
vi.mock("@/lib/announcements", () => ({
  getDoctorantAnnouncements: vi.fn(),
  getStudentAnnouncements: vi.fn(),
  getTeacherAnnouncements: vi.fn(),
  markAllAnnouncementsRead: vi.fn(),
  markAnnouncementRead: vi.fn(),
  markDoctorantAnnouncementRead: vi.fn(),
  markTeacherAnnouncementRead: vi.fn(),
}));
vi.mock("@/lib/notifications", () => ({
  createNotification: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
  restoreNotificationsRead: vi.fn(),
}));

import { markAllReadAction } from "@/app/actions";

/** Un appelant malveillant peut envoyer n'importe quels arguments à une action serveur exportée. */
const actionAppelableAvecArguments = markAllReadAction as unknown as (
  formData?: FormData,
) => Promise<{ success: boolean }>;

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  m.getCurrentStudent.mockReset();
  m.marquerToutesNotificationsLues.mockClear();
  m.revalidatePath.mockClear();
});

describe("markAllReadAction — aucune écriture sans session, aucune écriture pour autrui", () => {
  it("sans session : refuse et n'écrit rien, même avec un studentId dans le formulaire", async () => {
    m.getCurrentStudent.mockResolvedValue(null);
    const res = await actionAppelableAvecArguments(form({ studentId: "etudiant-victime" }));
    expect(res.success).toBe(false);
    expect(m.marquerToutesNotificationsLues).not.toHaveBeenCalled();
  });

  it("avec session : utilise l'identité de la session et ignore le studentId forgé", async () => {
    m.getCurrentStudent.mockResolvedValue({ id: "etudiant-session" });
    const res = await actionAppelableAvecArguments(form({ studentId: "etudiant-victime" }));
    expect(res.success).toBe(true);
    expect(m.marquerToutesNotificationsLues).toHaveBeenCalledTimes(1);
    expect(m.marquerToutesNotificationsLues).toHaveBeenCalledWith("etudiant-session");
  });

  it("avec session : fonctionne sans argument (appel depuis l'interface)", async () => {
    m.getCurrentStudent.mockResolvedValue({ id: "etudiant-session" });
    const res = await markAllReadAction();
    expect(res.success).toBe(true);
    expect(m.marquerToutesNotificationsLues).toHaveBeenCalledWith("etudiant-session");
  });
});
