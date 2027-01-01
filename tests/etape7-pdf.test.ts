import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  copieFindFirst: vi.fn(),
  copieFindUnique: vi.fn(),
  convocationFindFirst: vi.fn(),
  sanctionFindFirst: vi.fn(),
  documentRequestFind: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    copieLocale: { findFirst: m.copieFindFirst, findUnique: m.copieFindUnique },
    convocation: { findFirst: m.convocationFindFirst },
    sanction: { findFirst: m.sanctionFindFirst },
    documentRequest: { findUnique: m.documentRequestFind },
  },
}));
vi.mock("@/lib/session", () => ({
  getStudentId: m.getStudentId,
  getCurrentStudent: vi.fn(async () => null),
  SESSION_COOKIE: "schoolapp_student",
  isSecureRequest: vi.fn(async () => false),
}));
vi.mock("@/lib/teacher-session", () => ({
  getCurrentTeacher: vi.fn(async () => null),
}));

import { GET as getDocumentPdf } from "@/app/api/documents/[id]/pdf/route";
import { GET as getConvocationPdf } from "@/app/api/convocations/[id]/pdf/route";
import { GET as getSanctionPdf } from "@/app/api/sanctions/[id]/pdf/route";

const PDF = new TextEncoder().encode("%PDF-1.7\ncopie-locale");
const DIGEST = createHash("sha256").update(PDF).digest("hex");
const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

function copie(entite: string, idCentral: string, extra: Record<string, unknown> = {}) {
  return {
    entite,
    idCentral,
    version: 1,
    nomFichier: `${entite.toLowerCase()}-${idCentral}.pdf`,
    typeMime: "application/pdf",
    taille: PDF.length,
    sha256: DIGEST,
    contenu: Buffer.from(PDF),
    statut: "ACTIF",
    studentId: "etu-1",
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.getStudentId.mockResolvedValue("etu-1");
  m.copieFindFirst.mockResolvedValue(null);
  m.copieFindUnique.mockResolvedValue(null);
  m.convocationFindFirst.mockResolvedValue(null);
  m.sanctionFindFirst.mockResolvedValue(null);
  m.documentRequestFind.mockResolvedValue(null);
});

describe("etape 7 - copie absente", () => {
  it("document non disponible : 503 COPIE_ABSENTE", async () => {
    m.documentRequestFind.mockResolvedValue({ id: "doc-1", studentId: "etu-1" });
    const res = await getDocumentPdf(req(), params("doc-1"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("COPIE_ABSENTE");
  });

  it("convocation et sanction sans copie locale : 503", async () => {
    m.convocationFindFirst.mockResolvedValue({ id: "c1", status: "Programmée" });
    m.sanctionFindFirst.mockResolvedValue({ id: "s1", status: "Active" });
    expect((await getConvocationPdf(req(), params("c1"))).status).toBe(503);
    expect((await getSanctionPdf(req(), params("s1"))).status).toBe(503);
  });
});

describe("etape 7 - annulation 410", () => {
  it("convocation annulee : 410", async () => {
    m.convocationFindFirst.mockResolvedValue({ id: "c1", status: "Annulée" });
    expect((await getConvocationPdf(req(), params("c1"))).status).toBe(410);
  });

  it("sanction annulee : 410", async () => {
    m.sanctionFindFirst.mockResolvedValue({ id: "s1", status: "Annulée" });
    expect((await getSanctionPdf(req(), params("s1"))).status).toBe(410);
  });

  it("copie locale annulee : 410 pour le document et la convocation", async () => {
    m.copieFindFirst.mockResolvedValue(copie("DOCUMENT", "doc-can", { statut: "ANNULE" }));
    expect((await getDocumentPdf(req(), params("doc-can"))).status).toBe(410);
    m.convocationFindFirst.mockResolvedValue({ id: "c-can", status: "Programmée" });
    m.copieFindFirst.mockResolvedValue(copie("CONVOCATION", "c-can", { statut: "ANNULE" }));
    expect((await getConvocationPdf(req(), params("c-can"))).status).toBe(410);
  });
});

describe("etape 7 - en-tetes et empreinte", () => {
  it("document disponible : en-tetes private no-store, nosniff, Content-Length, X-Content-SHA256", async () => {
    m.copieFindFirst.mockResolvedValue(copie("DOCUMENT", "doc-2"));
    const res = await getDocumentPdf(req(), params("doc-2"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf).toEqual(Buffer.from(PDF));
    expect(res.headers.get("Content-Length")).toBe(String(buf.length));
    expect(res.headers.get("X-Content-SHA256")).toBe(DIGEST);
  });

  it("un autre etudiant est refuse en 404", async () => {
    m.getStudentId.mockResolvedValue("etu-2");
    m.copieFindFirst.mockResolvedValue(copie("DOCUMENT", "doc-2"));
    m.documentRequestFind.mockResolvedValue({ id: "doc-2", studentId: "etu-1" });
    expect((await getDocumentPdf(req(), params("doc-2"))).status).toBe(404);
    m.copieFindFirst.mockResolvedValue(null);
    m.convocationFindFirst.mockResolvedValue(null);
    expect((await getConvocationPdf(req(), params("c1"))).status).toBe(404);
  });
});
