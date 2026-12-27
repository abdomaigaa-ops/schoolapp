import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  getBrand: vi.fn(),
  documentRequestFind: vi.fn(),
  documentDownloadCreate: vi.fn(),
  studentFind: vi.fn(),
  getConvocationEtudiant: vi.fn(),
  getSanctionEtudiant: vi.fn(),
  getIdentiteEtudiant: vi.fn(),
  modeCentral: vi.fn(() => "local"),
}));

vi.mock("@/lib/db", () => ({
  db: {
    documentRequest: { findUnique: m.documentRequestFind, update: vi.fn() },
    documentDownload: { create: m.documentDownloadCreate },
    student: { findUnique: m.studentFind },
  },
}));
vi.mock("@/lib/session", () => ({
  getStudentId: m.getStudentId,
  getCurrentStudent: vi.fn(async () => null),
  SESSION_COOKIE: "schoolapp_student",
  isSecureRequest: vi.fn(async () => false),
}));
vi.mock("@/lib/brand", () => ({ getBrand: m.getBrand }));
vi.mock("@/lib/central/config", () => ({ modeCentral: m.modeCentral }));
vi.mock("@/lib/documents", () => ({ documentDetail: vi.fn(() => "2026/2027"), pdfFilename: vi.fn(() => "doc.pdf") }));
vi.mock("@/lib/adapter", () => ({ adapter: { getGrades: vi.fn(async () => []) } }));
vi.mock("@/lib/structure", () => ({ structureEtudiant: vi.fn(() => ({ faculte: { nom: "F", code: "F" }, niveau: { libelle: "L1" }, parcours: { libelle: "P", code: "P" } })) }));
vi.mock("@/features/discipline/server/discipline-service", () => ({
  getConvocationEtudiant: m.getConvocationEtudiant,
  getSanctionEtudiant: m.getSanctionEtudiant,
  getIdentiteEtudiant: m.getIdentiteEtudiant,
}));

import { GET as getDocumentPdf } from "@/app/api/documents/[id]/pdf/route";
import { GET as getConvocationPdf } from "@/app/api/convocations/[id]/pdf/route";
import { GET as getSanctionPdf } from "@/app/api/sanctions/[id]/pdf/route";

const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  m.modeCentral.mockReturnValue("local");
  m.getBrand.mockResolvedValue({ schoolName: "Ecole", appName: "App", profilEtablissement: "ECOLE", extra: {} });
  m.getIdentiteEtudiant.mockResolvedValue({ firstName: "A", lastName: "B", studentNumber: "001", program: "P" });
});

describe("etape 7 - copie absente", () => {
  it("document non disponible : 503 COPIE_ABSENTE", async () => {
    m.getStudentId.mockResolvedValue("etu-1");
    m.documentRequestFind.mockResolvedValue({
      id: "doc-1",
      studentId: "etu-1",
      type: "RELEVE_NOTES",
      status: "EN_ATTENTE",
      createdAt: new Date(),
      processedAt: null,
      deliveredAt: null,
    });
    const res = await getDocumentPdf(req(), params("doc-1"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("COPIE_ABSENTE");
    expect(m.documentDownloadCreate).not.toHaveBeenCalled();
  });
});

describe("etape 7 - annulation 410", () => {
  it("convocation annulee : 410", async () => {
    m.getStudentId.mockResolvedValue("etu-1");
    m.getConvocationEtudiant.mockResolvedValue({ id: "c1", status: "Annulée", reference: "ref" });
    const res = await getConvocationPdf(req(), params("c1"));
    expect(res.status).toBe(410);
  });

  it("sanction annulee : 410", async () => {
    m.getStudentId.mockResolvedValue("etu-1");
    m.getSanctionEtudiant.mockResolvedValue({ id: "s1", status: "Annulée", reference: "ref", motif: "m", decision: "d", date: new Date() });
    const res = await getSanctionPdf(req(), params("s1"));
    expect(res.status).toBe(410);
  });
});

describe("etape 7 - en-tetes et empreinte", () => {
  it("document disponible : en-tetes private no-store, nosniff, Content-Length, X-Content-SHA256", async () => {
    m.getStudentId.mockResolvedValue("etu-1");
    m.documentRequestFind.mockResolvedValue({
      id: "doc-2",
      studentId: "etu-1",
      type: "ATTESTATION_SCOLARITE",
      status: "DISPONIBLE",
      period: "2026/2027",
      createdAt: new Date(),
      processedAt: null,
      deliveredAt: null,
    });
    m.studentFind.mockResolvedValue({ id: "etu-1", firstName: "A", lastName: "B", studentNumber: "001", program: "P", level: "L1", group: "G" });
    const res = await getDocumentPdf(req(), params("doc-2"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(res.headers.get("Content-Length")).toBe(String(buf.length));
    const { createHash } = await import("node:crypto");
    expect(res.headers.get("X-Content-SHA256")).toBe(createHash("sha256").update(buf).digest("hex"));
  });
});
