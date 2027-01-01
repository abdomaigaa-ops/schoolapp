import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  getBrand: vi.fn(),
  documentRequestFind: vi.fn(),
  copieFindFirst: vi.fn(),
  copieFindUnique: vi.fn(),
  documentDownloadCreate: vi.fn(),
  announcementFind: vi.fn(),
  studentFind: vi.fn(),
  fichierFind: vi.fn(),
  acteurConnecte: vi.fn(),
  fichierAccessible: vi.fn(),
  enseignantConnecte: vi.fn(),
  doctorantConnecteApi: vi.fn(),
  getEvaluationsTp: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    documentRequest: { findUnique: m.documentRequestFind, update: vi.fn() },
    copieLocale: { findFirst: m.copieFindFirst, findUnique: m.copieFindUnique },
    documentDownload: { create: m.documentDownloadCreate },
    announcement: { findUnique: m.announcementFind },
    student: { findUnique: m.studentFind },
    fichierMessage: { findUnique: m.fichierFind },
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
  createTeacherSession: vi.fn(),
  revokeCurrentTeacherSession: vi.fn(),
}));
vi.mock("@/lib/brand", () => ({ getBrand: m.getBrand }));
vi.mock("@/lib/adapter", () => ({ adapter: {} }));
vi.mock("@/lib/documents", () => ({ documentDetail: vi.fn(), pdfFilename: vi.fn(() => "doc.pdf") }));
vi.mock("@/features/encadrement/server/auth-route", () => ({
  acteurConnecte: m.acteurConnecte,
  enseignantConnecte: m.enseignantConnecte,
}));
vi.mock("@/features/encadrement/server/mail-service", () => ({ fichierAccessible: m.fichierAccessible }));
vi.mock("@/features/doctorant/server/auth-route", () => ({ doctorantConnecteApi: m.doctorantConnecteApi }));
vi.mock("@/features/doctorant/server/moi", () => ({
  getEvaluationsTp: m.getEvaluationsTp,
  estDoctorant: (s: { level?: string } | null) => /^doctorat/i.test(s?.level ?? ""),
}));

import { ErreurApi } from "@/features/encadrement/server/http";
import { GET as getDocumentPdf } from "@/app/api/documents/[id]/pdf/route";
import { GET as getAnnoncePdf } from "@/app/api/annonces/[id]/pdf/route";
import { GET as getFichier } from "@/app/api/v1/fichiers/[id]/contenu/route";
import { GET as getEncadrements } from "@/app/api/v1/enseignant/encadrements/route";
import { GET as getEvaluationsTp } from "@/app/api/v1/enseignant/evaluations/route";
import { capacitesDoctorant, capacitesEnseignant, peut } from "@/features/doctorant/domain/capacites";

const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("droits : un utilisateur n'accède pas aux données d'un autre", () => {
  it("PDF de document : le document d'un autre étudiant répond 404, sans journal de téléchargement", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.copieFindFirst.mockResolvedValue(null);
    m.documentRequestFind.mockResolvedValue({ id: "doc-1", studentId: "etu-A" });
    const res = await getDocumentPdf(req(), { params: Promise.resolve({ id: "doc-1" }) });
    expect(res.status).toBe(404);
    expect(m.documentDownloadCreate).not.toHaveBeenCalled();
  });

  it("PDF de document : sans session, réponse 401", async () => {
    m.getStudentId.mockResolvedValue(null);
    const res = await getDocumentPdf(req(), { params: Promise.resolve({ id: "doc-1" }) });
    expect(res.status).toBe(401);
  });

  it("PDF d'annonce : une annonce ciblant un autre groupe répond 403", async () => {
    m.getStudentId.mockResolvedValue("etu-B");
    m.studentFind.mockResolvedValue({ id: "etu-B", level: "Licence 2", program: "Licence 2 MPI", group: "G1" });
    m.announcementFind.mockResolvedValue({
      id: "a1",
      audience: "STUDENT",
      program: "Licence 2 MPI",
      level: "Licence 2",
      group: "G2",
    });
    const res = await getAnnoncePdf(req(), { params: Promise.resolve({ id: "a1" }) });
    expect(res.status).toBe(403);
  });

  it("pièce jointe : refus 403 si le fichier n'appartient pas à l'utilisateur", async () => {
    m.acteurConnecte.mockResolvedValue({ role: "etudiant", id: "etu-B" });
    m.fichierFind.mockResolvedValue({ id: "f1", type: "PDF", nom: "x.pdf", content: null });
    m.fichierAccessible.mockResolvedValue(false);
    const res = await getFichier(req("http://localhost/api/v1/fichiers/f1/contenu"), params("f1"));
    expect(res.status).toBe(403);
  });

  it("pièce jointe : 404 si le fichier n'existe pas", async () => {
    m.acteurConnecte.mockResolvedValue({ role: "etudiant", id: "etu-B" });
    m.fichierFind.mockResolvedValue(null);
    const res = await getFichier(req("http://localhost/api/v1/fichiers/f1/contenu"), params("f1"));
    expect(res.status).toBe(404);
  });
});

describe("parcours par rôle : chaque API exige le bon rôle", () => {
  it("API enseignant : non connecté → 401 normalisé", async () => {
    m.enseignantConnecte.mockRejectedValue(new ErreurApi(401, "NON_AUTHENTIFIE", "Session expirée."));
    const res = await getEncadrements(req("http://localhost/api/v1/enseignant/encadrements"));
    expect(res.status).toBe(401);
    expect((await res.json()).erreur.code).toBe("NON_AUTHENTIFIE");
  });

  it("API évaluations TP : un non-doctorant → 403", async () => {
    m.doctorantConnecteApi.mockRejectedValue(new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cette page."));
    const res = await getEvaluationsTp(new Request("http://localhost/api/v1/enseignant/evaluations"));
    expect(res.status).toBe(403);
    expect(m.getEvaluationsTp).not.toHaveBeenCalled();
  });

  it("API évaluations TP : le doctorant autorisé ne reçoit que ses évaluations", async () => {
    m.doctorantConnecteApi.mockResolvedValue({ id: "etu-D" });
    m.getEvaluationsTp.mockResolvedValue([{ id: "eval_tp_1", ue: "INF303", type: "TP", groupe: "1" }]);
    const res = await getEvaluationsTp(new Request("http://localhost/api/v1/enseignant/evaluations?ue=INF303"));
    expect(res.status).toBe(200);
    expect((await res.json()).donnees).toHaveLength(1);
    expect(m.getEvaluationsTp).toHaveBeenCalledWith({ id: "etu-D" });
  });

  it("capacités : un doctorant n'obtient pas les droits d'un enseignant, et l'inverse", () => {
    const ens = capacitesEnseignant();
    const doct = capacitesDoctorant([], []);
    expect(peut(ens, "notes.enregistrer")).toBe(true);
    expect(peut(ens, "ma_these.acceder")).toBe(false);
    expect(peut(doct, "notes.enregistrer")).toBe(false);
    expect(peut(doct, "ma_these.acceder")).toBe(true);
  });
});
