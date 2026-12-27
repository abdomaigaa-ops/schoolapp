import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";

const m = vi.hoisted(() => ({
  getStudentId: vi.fn(),
  getCurrentStudent: vi.fn(),
  getCurrentTeacher: vi.fn(async () => null),
}));

vi.mock("@/lib/session", () => ({
  getStudentId: m.getStudentId,
  getCurrentStudent: m.getCurrentStudent,
}));
vi.mock("@/lib/teacher-session", () => ({
  getCurrentTeacher: m.getCurrentTeacher,
}));

import { POST as recevoir } from "@/app/api/v1/central/copies/route";
import { DELETE as annuler } from "@/app/api/v1/central/copies/[entite]/[idCentral]/route";
import { GET as lire } from "@/app/api/v1/copies-locales/[entite]/[idCentral]/fichier/route";

const API_KEY = "cle-test-copie-locale";
const STUDENT_ID = "student-copie-test";
const AUTRE_ID = "student-copie-autre";
const PDF = new TextEncoder().encode("%PDF-1.7\nconvocation-test");
const TEXTE = new TextEncoder().encode("support de cours local");
const IDS = ["conv-copie-1", "ann-copie-1", "fic-copie-1", "conv-copie-2"];

function digest(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function upload(
  entite: string,
  idCentral: string,
  bytes: Uint8Array,
  options: {
    version?: string;
    sha256?: string;
    typeMime?: string;
    nomFichier?: string;
    authorization?: string;
  } = {},
) {
  const formulaire = new FormData();
  formulaire.set("entite", entite);
  formulaire.set("idCentral", idCentral);
  formulaire.set("version", options.version ?? "1");
  formulaire.set("sha256", options.sha256 ?? digest(bytes));
  formulaire.set(
    "fichier",
    new Blob([new Uint8Array(bytes).buffer], { type: options.typeMime ?? "application/pdf" }),
    options.nomFichier ?? "copie.pdf",
  );
  return new Request("http://localhost/api/v1/central/copies", {
    method: "POST",
    headers: { authorization: options.authorization ?? `Bearer ${API_KEY}` },
    body: formulaire,
  });
}

function params(entite: string, idCentral: string) {
  return { params: Promise.resolve({ entite, idCentral }) };
}

beforeEach(async () => {
  process.env.CENTRAL_API_KEY = API_KEY;
  m.getStudentId.mockReset();
  m.getCurrentStudent.mockReset();
  m.getStudentId.mockResolvedValue(STUDENT_ID);
  m.getCurrentStudent.mockResolvedValue({ id: STUDENT_ID, level: "Licence 2" });
  await db.copieLocale.deleteMany({ where: { idCentral: { in: IDS } } });
  await db.convocation.deleteMany({ where: { reference: "CONV-COPIE-1" } });
  await db.announcement.deleteMany({ where: { id: "ann-copie-1" } });
  await db.supportItem.deleteMany({ where: { nameKey: "notes-copie.txt" } });
  await db.teachingAssignment.deleteMany({ where: { courseId: "c-copie-1" } });
  await db.course.deleteMany({ where: { id: "c-copie-1" } });
  await db.teacher.deleteMany({ where: { id: "t-copie-1" } });

  await db.student.upsert({
    where: { id: STUDENT_ID },
    create: {
      id: STUDENT_ID,
      studentNumber: "COPIE-TEST-1",
      firstName: "Test",
      lastName: "Copie",
      email: "copie-test@example.test",
      passwordHash: "x",
      program: "P",
      level: "Licence 2",
      group: "G1",
      enrollmentStatus: "INSCRIT",
      startYear: "2026",
    },
    update: { group: "G1" },
  });
  await db.student.upsert({
    where: { id: AUTRE_ID },
    create: {
      id: AUTRE_ID,
      studentNumber: "COPIE-TEST-2",
      firstName: "Autre",
      lastName: "Copie",
      email: "copie-autre@example.test",
      passwordHash: "x",
      program: "P",
      level: "Licence 2",
      group: "G2",
      enrollmentStatus: "INSCRIT",
      startYear: "2026",
    },
    update: {},
  });
  await db.convocation.create({
    data: {
      id: "conv-copie-1",
      studentId: STUDENT_ID,
      date: new Date("2026-12-20T09:00:00Z"),
      location: "Amphi",
      reference: "CONV-COPIE-1",
      status: "Programmée",
    },
  });
  await db.announcement.create({
    data: { id: "ann-copie-1", title: "Annonce", body: "Texte", audience: "STUDENT" },
  });
});

describe("copies locales des fichiers officiels", () => {
  it("conserve et sert la copie locale d'une convocation, puis l'annule sans l'effacer", async () => {
    expect((await recevoir(upload("CONVOCATION", "conv-copie-1", PDF))).status).toBe(201);
    expect((await recevoir(upload("CONVOCATION", "conv-copie-1", PDF))).status).toBe(200);

    const res = await lire(
      new Request("http://localhost/api/v1/copies-locales/convocation/conv-copie-1/fichier"),
      params("convocation", "conv-copie-1"),
    );
    expect(res.status).toBe(200);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PDF);
    expect(res.headers.get("X-Content-SHA256")).toBe(digest(PDF));
    expect(res.headers.get("Content-Length")).toBe(String(PDF.length));
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");

    m.getStudentId.mockResolvedValue(AUTRE_ID);
    m.getCurrentStudent.mockResolvedValue({ id: AUTRE_ID, level: "Licence 2" });
    const refuse = await lire(
      new Request("http://localhost/api/v1/copies-locales/convocation/conv-copie-1/fichier"),
      params("convocation", "conv-copie-1"),
    );
    expect(refuse.status).toBe(404);

    const supprime = await annuler(
      new Request("http://localhost/api/v1/central/copies/CONVOCATION/conv-copie-1", {
        method: "DELETE",
        headers: { authorization: `Bearer ${API_KEY}` },
      }),
      params("CONVOCATION", "conv-copie-1"),
    );
    expect(supprime.status).toBe(200);

    m.getStudentId.mockResolvedValue(STUDENT_ID);
    m.getCurrentStudent.mockResolvedValue({ id: STUDENT_ID, level: "Licence 2" });
    const apres = await lire(
      new Request("http://localhost/api/v1/copies-locales/convocation/conv-copie-1/fichier"),
      params("convocation", "conv-copie-1"),
    );
    expect(apres.status).toBe(410);
    expect(await db.copieLocale.count({ where: { idCentral: "conv-copie-1" } })).toBe(1);
  });

  it("refuse une empreinte fausse, une version hors séquence et une clé invalide", async () => {
    expect(
      (await recevoir(upload("CONVOCATION", "conv-copie-2", PDF, { sha256: "0".repeat(64) }))).status,
    ).toBe(400);
    expect(
      (
        await recevoir(
          upload("CONVOCATION", "conv-copie-2", PDF, { version: "2", nomFichier: "copie-2.pdf" }),
        )
      ).status,
    ).toBe(409);
    expect(await db.copieLocale.count({ where: { idCentral: "conv-copie-2" } })).toBe(0);
    expect(
      (await recevoir(upload("CONVOCATION", "conv-copie-2", PDF, { authorization: "Bearer mauvaise" })))
        .status,
    ).toBe(401);
    expect(
      (
        await annuler(
          new Request("http://localhost/api/v1/central/copies/CONVOCATION/conv-copie-2", {
            method: "DELETE",
            headers: { authorization: "Bearer mauvaise" },
          }),
          params("CONVOCATION", "conv-copie-2"),
        )
      ).status,
    ).toBe(401);
  });

  it("sert la copie locale d'une annonce et d'un fichier de cours", async () => {
    expect((await recevoir(upload("ANNONCE", "ann-copie-1", PDF))).status).toBe(201);
    const annonce = await lire(
      new Request("http://localhost/api/v1/copies-locales/annonce/ann-copie-1/fichier"),
      params("annonce", "ann-copie-1"),
    );
    expect(annonce.status).toBe(200);

    await db.teacher.create({
      data: {
        id: "t-copie-1",
        teacherNumber: "T-COPIE-1",
        firstName: "E",
        lastName: "N",
        email: "t-copie@example.test",
        passwordHash: "x",
      },
    });
    await db.course.create({
      data: {
        id: "c-copie-1",
        code: "CCOPIE1",
        title: "Cours copie",
        teacher: "E N",
        credits: 1,
        semester: "S1",
        year: "2026",
        description: "",
      },
    });
    await db.supportItem.create({
      data: {
        id: "fic-copie-1",
        courseId: "c-copie-1",
        kind: "FILE",
        name: "notes-copie.txt",
        nameKey: "notes-copie.txt",
        mimeType: "text/plain",
        sizeBytes: TEXTE.length,
        content: Buffer.from(TEXTE),
        createdById: "t-copie-1",
      },
    });
    await db.teachingAssignment.create({
      data: {
        teacherId: "t-copie-1",
        courseId: "c-copie-1",
        groupCode: "G1",
        modality: "CM",
        responsibility: "RESPONSABLE",
        academicYear: "2026/2027",
        semester: "S1",
      },
    });
    expect(
      (
        await recevoir(
          upload("FICHIER_COURS", "fic-copie-1", TEXTE, {
            typeMime: "text/plain",
            nomFichier: "notes-copie.txt",
          }),
        )
      ).status,
    ).toBe(201);
    const fichier = await lire(
      new Request("http://localhost/api/v1/copies-locales/fichier_cours/fic-copie-1/fichier"),
      params("fichier_cours", "fic-copie-1"),
    );
    expect(fichier.status).toBe(200);
    expect(await fichier.text()).toBe("support de cours local");
  });

  it("refuse sans session", async () => {
    m.getStudentId.mockResolvedValue(null);
    m.getCurrentStudent.mockResolvedValue(null);
    const res = await lire(
      new Request("http://localhost/api/v1/copies-locales/convocation/conv-copie-1/fichier"),
      params("convocation", "conv-copie-1"),
    );
    expect(res.status).toBe(401);
  });
});
