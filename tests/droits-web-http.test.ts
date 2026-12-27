import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  acteurConnecte: vi.fn(),
  announcementFind: vi.fn(),
  studentFind: vi.fn(),
  fichierFind: vi.fn(),
  conversationFindMany: vi.fn(),
  copieFindFirst: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    announcement: { findUnique: m.announcementFind },
    student: { findUnique: m.studentFind },
    fichierMessage: { findUnique: m.fichierFind },
    conversation: { findMany: m.conversationFindMany },
    copieLocale: { findFirst: m.copieFindFirst },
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
vi.mock("@/features/encadrement/server/auth-route", () => ({
  acteurConnecte: m.acteurConnecte,
  enseignantConnecte: vi.fn(),
}));

import { GET as getAnnoncePdf } from "@/app/api/annonces/[id]/pdf/route";
import { GET as getFichier } from "@/app/api/v1/fichiers/[id]/contenu/route";

const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

/** Central simulé qui accepte tout et sert un PDF à chaque requête. */
let serveur: ReturnType<typeof createServer>;
let base = "";
const requetesCentral: string[] = [];

beforeAll(async () => {
  serveur = createServer((recherche, reponse) => {
    requetesCentral.push(recherche.url ?? "");
    reponse.writeHead(200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="central.pdf"',
    });
    reponse.end(Buffer.from("%PDF-1.4 central accepte tout"));
  });
  await new Promise<void>((resolve) => serveur.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => serveur.close(() => resolve()));
});

beforeEach(() => {
  vi.clearAllMocks();
  requetesCentral.length = 0;
  m.copieFindFirst.mockReset();
  process.env.CENTRAL_CLIENT = "http";
  process.env.CENTRAL_API_URL = base;
  process.env.CENTRAL_API_KEY = "cle-test";
  m.getStudentId.mockResolvedValue("etu-B");
  m.studentFind.mockResolvedValue({
    id: "etu-B",
    program: "Licence 2 MPI",
    level: "Licence 2",
    group: "G1",
  });
  m.acteurConnecte.mockResolvedValue({
    role: "etudiant",
    id: "etu-B",
    prenom: "B",
    nom: "Test",
  });
});

afterEach(() => {
  delete process.env.CENTRAL_CLIENT;
  delete process.env.CENTRAL_API_URL;
  delete process.env.CENTRAL_API_KEY;
});

describe("mode http : le web vérifie lui-même les droits, même si le central accepte tout", () => {
  it("annonce ciblant un autre groupe : refus 403 et aucun appel au central", async () => {
    m.announcementFind.mockResolvedValue({
      id: "a1",
      audience: "STUDENT",
      program: "Licence 2 MPI",
      level: "Licence 2",
      group: "G2",
    });
    const res = await getAnnoncePdf(req(), params("a1"));
    expect(res.status).toBe(403);
    expect(requetesCentral).toEqual([]);
  });

  it("pièce jointe d'un autre étudiant : refus 403 et aucun appel au central", async () => {
    m.fichierFind.mockResolvedValue({
      id: "f1",
      type: "PDF",
      nom: "prive.pdf",
      content: null,
      uploadedPar: "etudiant:etu-A",
    });
    m.conversationFindMany.mockResolvedValue([]);
    const res = await getFichier(req("http://localhost/api/v1/fichiers/f1/contenu"), params("f1"));
    expect(res.status).toBe(403);
    expect(requetesCentral).toEqual([]);
  });

  it("annonce autorisée : servie par la copie locale, sans aucun appel au central", async () => {
    m.announcementFind.mockResolvedValue({
      id: "a2",
      audience: "STUDENT",
      program: "Licence 2 MPI",
      level: "Licence 2",
      group: "G1",
    });
    const pdf = Buffer.from("%PDF-1.4 copie locale");
    m.copieFindFirst.mockResolvedValue({
      entite: "ANNONCE",
      idCentral: "a2",
      version: 1,
      nomFichier: "annonce.pdf",
      typeMime: "application/pdf",
      taille: pdf.length,
      sha256: "a".repeat(64),
      contenu: pdf,
      statut: "ACTIF",
    });
    const res = await getAnnoncePdf(req(), params("a2"));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("%PDF-1.4 copie locale");
    expect(requetesCentral).toEqual([]);
  });
});
