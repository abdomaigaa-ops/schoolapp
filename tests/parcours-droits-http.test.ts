import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  relayerOuErreur: vi.fn(),
  modeCentral: vi.fn(() => "http"),
  announcementFind: vi.fn(),
  studentFind: vi.fn(),
  copieFindFirst: vi.fn(),
  copieFindUnique: vi.fn(),
  convocationFindFirst: vi.fn(),
  sanctionFindFirst: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    announcement: { findUnique: m.announcementFind },
    student: { findUnique: m.studentFind },
    copieLocale: { findFirst: m.copieFindFirst, findUnique: m.copieFindUnique },
    convocation: { findFirst: m.convocationFindFirst },
    sanction: { findFirst: m.sanctionFindFirst },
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
vi.mock("@/lib/teacher-session", () => ({
  getCurrentTeacher: vi.fn(async () => null),
  createTeacherSession: vi.fn(),
  revokeCurrentTeacherSession: vi.fn(),
}));

import { GET as getConvocationPdf } from "@/app/api/convocations/[id]/pdf/route";
import { GET as getSanctionPdf } from "@/app/api/sanctions/[id]/pdf/route";
import { GET as getAnnoncePdf } from "@/app/api/annonces/[id]/pdf/route";

const PDF = new TextEncoder().encode("%PDF-1.7\ncopie-locale");
const DIGEST = createHash("sha256").update(PDF).digest("hex");
const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

function copie(entite: string, idCentral: string) {
  return {
    entite,
    idCentral,
    version: 1,
    nomFichier: "copie.pdf",
    typeMime: "application/pdf",
    taille: PDF.length,
    sha256: DIGEST,
    contenu: Buffer.from(PDF),
    statut: "ACTIF",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.modeCentral.mockReturnValue("http");
  m.copieFindFirst.mockResolvedValue(null);
  m.convocationFindFirst.mockResolvedValue(null);
  m.sanctionFindFirst.mockResolvedValue(null);
  m.announcementFind.mockResolvedValue({
    id: "a1",
    audience: "STUDENT",
    program: "Licence 2 MPI",
    level: "Licence 2",
    group: null,
  });
  m.studentFind.mockResolvedValue({
    id: "etu-B",
    program: "Licence 2 MPI",
    level: "Licence 2",
    group: "G1",
  });
});

describe("mode http : consultation servie par la copie locale, sans appel au central", () => {
  it("convocation PDF : sans session → 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getConvocationPdf(req(), params("c1"));
    expect(res.status).toBe(401);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("convocation PDF : copie locale servie, aucun appel central", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.convocationFindFirst.mockResolvedValue({ id: "c1", status: "Programmée" });
    m.copieFindFirst.mockResolvedValue(copie("CONVOCATION", "c1"));
    const res = await getConvocationPdf(req(), params("c1"));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("%PDF-1.7\ncopie-locale");
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("convocation PDF : copie absente → 503, sans appel central", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.convocationFindFirst.mockResolvedValue({ id: "c1", status: "Programmée" });
    const res = await getConvocationPdf(req(), params("c1"));
    expect(res.status).toBe(503);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("sanction PDF : sans session → 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getSanctionPdf(req(), params("s1"));
    expect(res.status).toBe(401);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("sanction PDF : copie locale servie, aucun appel central", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.sanctionFindFirst.mockResolvedValue({ id: "s1", status: "Active" });
    m.copieFindFirst.mockResolvedValue(copie("SANCTION", "s1"));
    const res = await getSanctionPdf(req(), params("s1"));
    expect(res.status).toBe(200);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("annonce PDF : sans session → 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getAnnoncePdf(req(), params("a1"));
    expect(res.status).toBe(401);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("annonce PDF : copie locale servie, aucun appel central", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.copieFindFirst.mockResolvedValue(copie("ANNONCE", "a1"));
    const res = await getAnnoncePdf(req(), params("a1"));
    expect(res.status).toBe(200);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });

  it("annonce PDF : ciblant un autre groupe → 403, sans appel central", async () => {
    m.announcementFind.mockResolvedValue({
      id: "a1",
      audience: "STUDENT",
      program: "Licence 2 MPI",
      level: "Licence 2",
      group: "G2",
    });
    m.getStudentId.mockResolvedValue("etu-B");
    const res = await getAnnoncePdf(req(), params("a1"));
    expect(res.status).toBe(403);
    expect(m.relayerOuErreur).not.toHaveBeenCalled();
  });
});
