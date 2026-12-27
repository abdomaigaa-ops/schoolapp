import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  acteurConnecte: vi.fn(),
  relayerOuErreur: vi.fn(),
  modeCentral: vi.fn(() => "http"),
  announcementFind: vi.fn(),
  studentFind: vi.fn(),
  fichierFind: vi.fn(),
  conversationFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    announcement: { findUnique: m.announcementFind },
    student: { findUnique: m.studentFind },
    fichierMessage: { findUnique: m.fichierFind },
    conversation: { findMany: m.conversationFindMany },
  },
}));
vi.mock("@/lib/central/config", () => ({ modeCentral: m.modeCentral }));
vi.mock("@/lib/central/relais", () => ({ relayerOuErreur: m.relayerOuErreur }));
vi.mock("@/lib/session", () => ({
  getStudentId: m.getStudentId,
  getCurrentStudent: vi.fn(async () => null),
  SESSION_COOKIE: "schoolapp_student",
  isSecureRequest: vi.fn(async () => false),
}));
vi.mock("@/features/encadrement/server/auth-route", () => ({
  acteurConnecte: m.acteurConnecte,
  enseignantConnecte: vi.fn(),
}));
vi.mock("@/lib/teacher-session", () => ({
  getCurrentTeacher: vi.fn(async () => null),
  createTeacherSession: vi.fn(),
  revokeCurrentTeacherSession: vi.fn(),
}));

import { GET as getConvocationPdf } from "@/app/api/convocations/[id]/pdf/route";
import { GET as getSanctionPdf } from "@/app/api/sanctions/[id]/pdf/route";
import { GET as getAnnoncePdf } from "@/app/api/annonces/[id]/pdf/route";
import { GET as getFichier } from "@/app/api/v1/fichiers/[id]/contenu/route";

const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  m.modeCentral.mockReturnValue("http");
  m.announcementFind.mockResolvedValue({
    id: "a1",
    audience: "STUDENT",
    program: null,
    level: null,
    group: null,
  });
  m.studentFind.mockResolvedValue({
    id: "etu-B",
    program: "Licence 2 MPI",
    level: "Licence 2",
    group: "G1",
  });
});

describe("mode http : accès croisés et authentification", () => {
  it("convocation PDF : sans session → 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getConvocationPdf(req(), params("c1"));
    expect(res.status).toBe(401);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("convocation PDF : le chemin central est porté par l'étudiant authentifié", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.relayerOuErreur.mockResolvedValue(new Response("pdf", { status: 200 }));
    const res = await getConvocationPdf(req(), params("c1"));
    expect(res.status).toBe(200);
    // La convocation d'un autre étudiant ne peut pas être demandée : l'id de
    // session est dans le chemin et dans l'identité transmise au central.
    expect(m.relayerOuErreur).toHaveBeenCalledWith(
      "/etudiants/etu-B/convocations/c1/pdf",
      undefined,
      { type: "ETUDIANT", id: "etu-B" },
    );
  });

  it("sanction PDF : sans session → 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getSanctionPdf(req(), params("s1"));
    expect(res.status).toBe(401);
  });

  it("sanction PDF : le chemin central est porté par l'étudiant authentifié", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.relayerOuErreur.mockResolvedValue(new Response("pdf", { status: 200 }));
    const res = await getSanctionPdf(req(), params("s1"));
    expect(res.status).toBe(200);
    expect(m.relayerOuErreur).toHaveBeenCalledWith(
      "/etudiants/etu-B/sanctions/s1/pdf",
      undefined,
      { type: "ETUDIANT", id: "etu-B" },
    );
  });

  it("annonce PDF : sans session → 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getAnnoncePdf(req(), params("a1"));
    expect(res.status).toBe(401);
  });

  it("annonce PDF : transmet l'étudiant authentifié au central", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.relayerOuErreur.mockResolvedValue(new Response("pdf", { status: 200 }));
    const res = await getAnnoncePdf(req(), params("a1"));
    expect(res.status).toBe(200);
    expect(m.relayerOuErreur).toHaveBeenCalledWith(
      "/annonces/a1/pdf",
      undefined,
      { type: "ETUDIANT", id: "etu-B" },
    );
  });

  it("pièce jointe : sans acteur → 401", async () => {
    m.acteurConnecte.mockRejectedValue(new Error("non auth"));
    const res = await getFichier(req("http://localhost/api/v1/fichiers/f1/contenu"), params("f1"));
    expect(res.status).not.toBe(200);
  });
});
