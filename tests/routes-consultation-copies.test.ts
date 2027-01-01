import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const PDF = new TextEncoder().encode("%PDF-1.7\ncopie-locale");
const TEXTE = new TextEncoder().encode("support local");
const DIGEST_PDF = createHash("sha256").update(PDF).digest("hex");
const DIGEST_TEXTE = createHash("sha256").update(TEXTE).digest("hex");

const m = vi.hoisted(() => {
  const state: {
    copies: any[];
    students: Record<string, any>;
    convocations: any[];
    sanctions: any[];
    announcements: any[];
    requests: any[];
    supportItems: any[];
    assignments: any[];
    courses: any[];
    fichiers: any[];
    affectations: any[];
  } = {
    copies: [],
    students: {},
    convocations: [],
    sanctions: [],
    announcements: [],
    requests: [],
    supportItems: [],
    assignments: [],
    courses: [],
    fichiers: [],
    affectations: [],
  };
  return {
    state,
    getStudentId: vi.fn(),
    getCurrentStudent: vi.fn(),
    getCurrentTeacher: vi.fn(),
    acteurConnecte: vi.fn(),
    fetchSpy: vi.fn(),
    relayer: vi.fn(),
    copieFindFirst: vi.fn(async (args: any) => {
      let rows = state.copies.filter(
        (c) => c.entite === args?.where?.entite && c.idCentral === args?.where?.idCentral,
      );
      if (args?.where?.studentId) rows = rows.filter((c) => c.studentId === args.where.studentId);
      rows = [...rows].sort((a, b) => b.version - a.version);
      return rows[0] ?? null;
    }),
    copieFindUnique: vi.fn(async (args: any) => {
      const k = args?.where?.entite_idCentral_version;
      return (
        state.copies.find(
          (c) => c.entite === k?.entite && c.idCentral === k?.idCentral && c.version === k?.version,
        ) ?? null
      );
    }),
    studentFindUnique: vi.fn(async (args: any) => state.students[args?.where?.id] ?? null),
    convocationFindFirst: vi.fn(async (args: any) => {
      const w = args?.where;
      return (
        state.convocations.find(
          (c) =>
            (!w?.studentId || c.studentId === w.studentId) &&
            (w?.OR ?? [{ id: w?.id }]).some((o: any) => o.id === c.id || o.reference === c.reference),
        ) ?? null
      );
    }),
    sanctionFindFirst: vi.fn(async (args: any) => {
      const w = args?.where;
      return (
        state.sanctions.find(
          (c) =>
            (!w?.studentId || c.studentId === w.studentId) &&
            (w?.OR ?? [{ id: w?.id }]).some((o: any) => o.id === c.id || o.reference === c.reference),
        ) ?? null
      );
    }),
    announcementFindUnique: vi.fn(
      async (args: any) => state.announcements.find((a) => a.id === args?.where?.id) ?? null,
    ),
    documentRequestFindUnique: vi.fn(
      async (args: any) => state.requests.find((d) => d.id === args?.where?.id) ?? null,
    ),
    supportItemFindUnique: vi.fn(
      async (args: any) => state.supportItems.find((s) => s.id === args?.where?.id) ?? null,
    ),
    teachingAssignmentFindMany: vi.fn(async (args: any) => {
      const w = args?.where ?? {};
      return state.assignments.filter(
        (a) =>
          (!w.courseId || a.courseId === w.courseId) &&
          (!w.teacherId || a.teacherId === w.teacherId) &&
          (!w.groupCode || a.groupCode === w.groupCode),
      );
    }),
    scheduleSlotFindMany: vi.fn(async () => []),
    courseFindUnique: vi.fn(
      async (args: any) => state.courses.find((c) => c.id === args?.where?.id) ?? null,
    ),
    fichierMessageFindUnique: vi.fn(
      async (args: any) => state.fichiers.find((f) => f.id === args?.where?.id) ?? null,
    ),
    conversationFindMany: vi.fn(async () => []),
    affectationFindMany: vi.fn(async (args: any) =>
      state.affectations
        .filter((a) => a.studentId === args?.where?.studentId)
        .map((a) => ({ ue: a.ue, statut: a.statut })),
    ),
  };
});

vi.mock("@/lib/db", () => ({
  db: {
    copieLocale: { findFirst: m.copieFindFirst, findUnique: m.copieFindUnique },
    student: { findUnique: m.studentFindUnique },
    convocation: { findFirst: m.convocationFindFirst },
    sanction: { findFirst: m.sanctionFindFirst },
    announcement: { findUnique: m.announcementFindUnique },
    documentRequest: { findUnique: m.documentRequestFindUnique },
    supportItem: { findUnique: m.supportItemFindUnique },
    teachingAssignment: { findMany: m.teachingAssignmentFindMany },
    scheduleSlot: { findMany: m.scheduleSlotFindMany },
    course: { findUnique: m.courseFindUnique },
    fichierMessage: { findUnique: m.fichierMessageFindUnique },
    conversation: { findMany: m.conversationFindMany },
    affectationCentrale: { findMany: m.affectationFindMany },
  },
}));
vi.mock("@/lib/session", () => ({
  getStudentId: m.getStudentId,
  getCurrentStudent: m.getCurrentStudent,
  SESSION_COOKIE: "schoolapp_student",
  isSecureRequest: vi.fn(async () => false),
}));
vi.mock("@/lib/teacher-session", () => ({
  getCurrentTeacher: m.getCurrentTeacher,
  createTeacherSession: vi.fn(),
  revokeCurrentTeacherSession: vi.fn(),
}));
vi.mock("@/features/encadrement/server/auth-route", () => ({
  acteurConnecte: m.acteurConnecte,
  enseignantConnecte: vi.fn(),
}));
vi.mock("@/lib/central/relais", () => ({
  relayerOuErreur: m.relayer,
  lireFichierCentral: m.relayer,
}));
vi.mock("@/features/doctorant/server/moi", () => ({
  estDoctorant: (s: { level?: string } | null) => /^doctorat/i.test(s?.level ?? ""),
}));

import { GET as getDocumentPdf } from "@/app/api/documents/[id]/pdf/route";
import { GET as getConvocationPdf } from "@/app/api/convocations/[id]/pdf/route";
import { GET as getSanctionPdf } from "@/app/api/sanctions/[id]/pdf/route";
import { GET as getAnnoncePdf } from "@/app/api/annonces/[id]/pdf/route";
import { GET as getEtudiantSupport } from "@/app/api/etudiant/support-de-cours/fichiers/[fileId]/download/route";
import { GET as getEnseignantSupport } from "@/app/api/enseignant/support-de-cours/fichiers/[fileId]/download/route";
import { GET as getDoctorantSupport } from "@/app/api/doctorant/support-de-cours/fichiers/[fileId]/download/route";
import { GET as getFichierMessage } from "@/app/api/v1/fichiers/[id]/contenu/route";

const req = (url = "http://localhost/api/test") => new Request(url);
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const paramsFichier = (id: string) => ({ params: Promise.resolve({ fileId: id }) });

function copie(
  entite: string,
  idCentral: string,
  options: { statut?: string; contenu?: Buffer | null; studentId?: string } = {},
) {
  const contenu = options.contenu === undefined ? Buffer.from(PDF) : options.contenu;
  return {
    entite,
    idCentral,
    version: 1,
    nomFichier: entite === "FICHIER_COURS" ? "notes.txt" : "copie.pdf",
    typeMime: entite === "FICHIER_COURS" ? "text/plain" : "application/pdf",
    taille: contenu?.length ?? 0,
    sha256: entite === "FICHIER_COURS" ? DIGEST_TEXTE : DIGEST_PDF,
    contenu,
    statut: options.statut ?? "ACTIF",
    studentId: options.studentId ?? null,
  };
}

function resetState() {
  const s = m.state;
  s.students = {
    "etu-A": { id: "etu-A", level: "Licence 2", program: "P", group: "G1" },
    "etu-B": { id: "etu-B", level: "Licence 2", program: "P", group: "G2" },
    "etu-D": { id: "etu-D", level: "Doctorat 2", program: "P", group: "G1" },
  };
  s.convocations = [
    { id: "conv-1", reference: "CONV-1", studentId: "etu-A", status: "Programmée" },
    { id: "conv-abs", reference: "CONV-ABS", studentId: "etu-A", status: "Programmée" },
    { id: "conv-can", reference: "CONV-CAN", studentId: "etu-A", status: "Programmée" },
    { id: "conv-annulee", reference: "CONV-ANN", studentId: "etu-A", status: "Annulée" },
  ];
  s.sanctions = [
    { id: "san-1", reference: "SAN-1", studentId: "etu-A", status: "Active" },
    { id: "san-abs", reference: "SAN-ABS", studentId: "etu-A", status: "Active" },
    { id: "san-can", reference: "SAN-CAN", studentId: "etu-A", status: "Active" },
    { id: "san-annulee", reference: "SAN-ANN", studentId: "etu-A", status: "Annulée" },
  ];
  const annonce = (id: string) => ({
    id,
    title: "Annonce",
    body: "Texte",
    audience: "STUDENT",
    program: null,
    level: null,
    group: "G1",
  });
  s.announcements = [annonce("ann-1"), annonce("ann-abs"), annonce("ann-can")];
  s.requests = [
    { id: "doc-abs", studentId: "etu-A" },
    { id: "doc-1", studentId: "etu-A" },
  ];
  s.courses = [{ id: "c1", code: "CODE1" }];
  s.affectations = [{ studentId: "etu-D", ue: "CODE1", statut: "active" }];
  s.supportItems = ["fic-1", "fic-abs", "fic-can"].map((id) => ({
    id,
    courseId: "c1",
    kind: "FILE",
  }));
  s.assignments = [
    {
      id: "a1",
      courseId: "c1",
      teacherId: "t1",
      groupCode: "G1",
      status: "ACTIVE",
      permissionCodes: '["ASSIGNMENT_READ"]',
    },
  ];
  s.fichiers = [
    {
      id: "fich-1",
      type: "PDF",
      nom: "pj.pdf",
      content: Buffer.from(PDF),
      uploadedPar: "etudiant:etu-A",
    },
    {
      id: "fich-abs",
      type: "PDF",
      nom: "pj-abs.pdf",
      content: null,
      uploadedPar: "etudiant:etu-A",
    },
  ];
  s.copies = [
    copie("DOCUMENT", "doc-1", { studentId: "etu-A" }),
    copie("DOCUMENT", "doc-abs", { studentId: "etu-A", contenu: null }),
    copie("DOCUMENT", "doc-can", { studentId: "etu-A", statut: "ANNULE" }),
    copie("CONVOCATION", "conv-1"),
    copie("CONVOCATION", "conv-abs", { contenu: null }),
    copie("CONVOCATION", "conv-can", { statut: "ANNULE" }),
    copie("SANCTION", "san-1"),
    copie("SANCTION", "san-abs", { contenu: null }),
    copie("SANCTION", "san-can", { statut: "ANNULE" }),
    copie("ANNONCE", "ann-1"),
    copie("ANNONCE", "ann-abs", { contenu: null }),
    copie("ANNONCE", "ann-can", { statut: "ANNULE" }),
    copie("FICHIER_COURS", "fic-1", { contenu: Buffer.from(TEXTE) }),
    copie("FICHIER_COURS", "fic-abs", { contenu: null }),
    copie("FICHIER_COURS", "fic-can", { statut: "ANNULE", contenu: Buffer.from(TEXTE) }),
  ];
}

type Session = { etudiant?: string | null; enseignant?: string | null };
function setSession(session: Session) {
  const etu = session.etudiant ?? null;
  const ens = session.enseignant ?? null;
  m.getStudentId.mockResolvedValue(etu);
  m.getCurrentStudent.mockResolvedValue(etu ? m.state.students[etu] ?? null : null);
  m.getCurrentTeacher.mockResolvedValue(ens ? { id: ens } : null);
  m.acteurConnecte.mockImplementation(async () => {
    if (ens) return { role: "enseignant", id: ens };
    if (etu) return { role: "etudiant", id: etu };
    throw new Error("non authentifié");
  });
}

async function appeler(
  route:
    | "document"
    | "convocation"
    | "sanction"
    | "annonce"
    | "support-etudiant"
    | "support-enseignant"
    | "support-doctorant"
    | "fichier",
  id: string,
): Promise<Response> {
  switch (route) {
    case "document":
      return getDocumentPdf(req(), params(id));
    case "convocation":
      return getConvocationPdf(req(), params(id));
    case "sanction":
      return getSanctionPdf(req(), params(id));
    case "annonce":
      return getAnnoncePdf(req(), params(id));
    case "support-etudiant":
      return getEtudiantSupport(req(), paramsFichier(id));
    case "support-enseignant":
      return getEnseignantSupport(req(), paramsFichier(id));
    case "support-doctorant":
      return getDoctorantSupport(req(), paramsFichier(id));
    case "fichier":
      return getFichierMessage(req(), params(id));
  }
}

const ROUTES = [
  "document",
  "convocation",
  "sanction",
  "annonce",
  "support-etudiant",
  "support-enseignant",
  "support-doctorant",
  "fichier",
] as const;

beforeAll(() => {
  process.env.CENTRAL_CLIENT = "http";
  process.env.CENTRAL_API_URL = "http://127.0.0.1:9";
  process.env.CENTRAL_API_KEY = "cle-test";
  vi.stubGlobal(
    "fetch",
    m.fetchSpy.mockImplementation(async () => {
      throw new TypeError("central indisponible");
    }),
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
  delete process.env.CENTRAL_CLIENT;
  delete process.env.CENTRAL_API_URL;
  delete process.env.CENTRAL_API_KEY;
});

beforeEach(() => {
  vi.clearAllMocks();
  resetState();
  setSession({ etudiant: "etu-A" });
});

describe("consultation avec le central indisponible", () => {
  it("sert les 8 routes depuis la copie locale, sans aucun appel au central", async () => {
    const cas: [typeof ROUTES[number], string, Session][] = [
      ["document", "doc-1", { etudiant: "etu-A" }],
      ["convocation", "conv-1", { etudiant: "etu-A" }],
      ["sanction", "san-1", { etudiant: "etu-A" }],
      ["annonce", "ann-1", { etudiant: "etu-A" }],
      ["support-etudiant", "fic-1", { etudiant: "etu-A" }],
      ["support-enseignant", "fic-1", { enseignant: "t1" }],
      ["support-doctorant", "fic-1", { etudiant: "etu-D" }],
      ["fichier", "fich-1", { etudiant: "etu-A" }],
    ];
    for (const [route, id, session] of cas) {
      setSession(session);
      const res = await appeler(route, id);
      expect(res.status, route).toBe(200);
      expect(res.headers.get("Cache-Control"), route).toBe("private, no-store");
      expect(res.headers.get("X-Content-Type-Options"), route).toBe("nosniff");
      expect((await res.arrayBuffer()).byteLength, route).toBeGreaterThan(0);
    }
    expect(m.fetchSpy).not.toHaveBeenCalled();
    expect(m.relayer).not.toHaveBeenCalled();
  });

  it("répond 503 quand la copie locale est absente", async () => {
    const cas: [typeof ROUTES[number], string, Session][] = [
      ["document", "doc-abs", { etudiant: "etu-A" }],
      ["convocation", "conv-abs", { etudiant: "etu-A" }],
      ["sanction", "san-abs", { etudiant: "etu-A" }],
      ["annonce", "ann-abs", { etudiant: "etu-A" }],
      ["support-etudiant", "fic-abs", { etudiant: "etu-A" }],
      ["support-enseignant", "fic-abs", { enseignant: "t1" }],
      ["support-doctorant", "fic-abs", { etudiant: "etu-D" }],
      ["fichier", "fich-abs", { etudiant: "etu-A" }],
    ];
    for (const [route, id, session] of cas) {
      setSession(session);
      const res = await appeler(route, id);
      expect(res.status, route).toBe(503);
      const corps = await res.json();
      expect(corps.error ?? corps.erreur?.code, route).toBe("COPIE_ABSENTE");
    }
    expect(m.fetchSpy).not.toHaveBeenCalled();
    expect(m.relayer).not.toHaveBeenCalled();
  });

  it("répond 410 quand la copie ou le document est annulé", async () => {
    const cas: [typeof ROUTES[number], string, Session][] = [
      ["document", "doc-can", { etudiant: "etu-A" }],
      ["convocation", "conv-can", { etudiant: "etu-A" }],
      ["convocation", "conv-annulee", { etudiant: "etu-A" }],
      ["sanction", "san-can", { etudiant: "etu-A" }],
      ["sanction", "san-annulee", { etudiant: "etu-A" }],
      ["annonce", "ann-can", { etudiant: "etu-A" }],
      ["support-etudiant", "fic-can", { etudiant: "etu-A" }],
      ["support-enseignant", "fic-can", { enseignant: "t1" }],
      ["support-doctorant", "fic-can", { etudiant: "etu-D" }],
    ];
    for (const [route, id, session] of cas) {
      setSession(session);
      const res = await appeler(route, id);
      expect(res.status, `${route}:${id}`).toBe(410);
    }
    expect(m.fetchSpy).not.toHaveBeenCalled();
    expect(m.relayer).not.toHaveBeenCalled();
  });

  it("refuse un autre utilisateur", async () => {
    setSession({ etudiant: "etu-B" });
    expect((await appeler("document", "doc-1")).status).toBe(404);
    expect((await appeler("convocation", "conv-1")).status).toBe(404);
    expect((await appeler("sanction", "san-1")).status).toBe(404);
    expect((await appeler("annonce", "ann-1")).status).toBe(403);
    expect((await appeler("support-etudiant", "fic-1")).status).toBe(404);
    expect((await appeler("fichier", "fich-1")).status).toBe(403);

    setSession({ enseignant: "t2" });
    expect((await appeler("support-enseignant", "fic-1")).status).toBe(404);

    setSession({ etudiant: "etu-D" });
    m.affectationFindMany.mockResolvedValueOnce([]);
    expect((await appeler("support-doctorant", "fic-1")).status).toBe(404);

    expect(m.fetchSpy).not.toHaveBeenCalled();
    expect(m.relayer).not.toHaveBeenCalled();
  });
});
