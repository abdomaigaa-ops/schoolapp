import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";

const { getStudentIdMock } = vi.hoisted(() => ({
  getStudentIdMock: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  getStudentId: getStudentIdMock,
}));

import { POST as recevoir } from "@/app/api/v1/central/documents/route";
import { DELETE as annuler } from "@/app/api/v1/central/documents/[id]/route";
import { GET as lister } from "@/app/api/v1/documents-officiels/route";
import { GET as telecharger } from "@/app/api/v1/documents-officiels/[docId]/versions/[n]/fichier/route";

const STUDENT_ID = "student-doc-officiel-test";
const DOCUMENT_ID = "doc-officiel-test";
const API_KEY = "cle-test-document-officiel";
const PDF_V1 = new TextEncoder().encode("%PDF-1.7\nversion-1");
const PDF_V2 = new TextEncoder().encode("%PDF-1.7\nversion-2");

function digest(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function uploadRequest(
  bytes: Uint8Array = PDF_V1,
  options: {
    sha256?: string;
    typeMime?: string;
    nomFichier?: string;
    version?: string;
    authorization?: string;
  } = {},
) {
  const form = new FormData();
  form.set("id", DOCUMENT_ID);
  form.set("studentId", STUDENT_ID);
  form.set("type", "ATTESTATION_SCOLARITE");
  form.set("titre", "Attestation de scolarité");
  form.set("version", options.version ?? "1");
  form.set("sha256", options.sha256 ?? digest(bytes));
  form.set(
    "fichier",
    new Blob([new Uint8Array(bytes).buffer], { type: options.typeMime ?? "application/pdf" }),
    options.nomFichier ?? "attestation.pdf",
  );
  return new Request("http://localhost/api/v1/central/documents", {
    method: "POST",
    headers: { authorization: options.authorization ?? `Bearer ${API_KEY}` },
    body: form,
  });
}

function params(docId = DOCUMENT_ID, n = "1") {
  return { params: Promise.resolve({ docId, n }) };
}

describe("documents officiels centralisés", () => {
  beforeEach(async () => {
    process.env.CENTRAL_API_KEY = API_KEY;
    getStudentIdMock.mockReset();
    getStudentIdMock.mockResolvedValue(STUDENT_ID);
    await db.copieLocale.deleteMany({ where: { entite: "DOCUMENT", idCentral: DOCUMENT_ID } });
    await db.student.upsert({
      where: { id: STUDENT_ID },
      create: {
        id: STUDENT_ID,
        studentNumber: "DOC-OFFICIEL-TEST",
        firstName: "Test",
        lastName: "Document",
        email: "doc-officiel-test@example.test",
        passwordHash: "test-hash",
        program: "Test",
        level: "L1",
        group: "G1",
        enrollmentStatus: "INSCRIT",
        startYear: "2026",
      },
      update: { enrollmentStatus: "INSCRIT" },
    });
  });

  it("conserve les versions reçues et sert une version locale vérifiée", async () => {
    expect((await recevoir(uploadRequest())).status).toBe(201);
    expect(
      (
        await recevoir(
          uploadRequest(PDF_V2, { version: "2", nomFichier: "attestation-v2.pdf" }),
        )
      ).status,
    ).toBe(201);

    const response = await telecharger(
      new Request("http://localhost/api/v1/documents-officiels/doc-officiel-test/versions/1/fichier"),
      params(),
    );
    const body = new Uint8Array(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(body).toEqual(PDF_V1);
    expect(response.headers.get("Content-Length")).toBe(String(PDF_V1.length));
    expect(response.headers.get("X-Content-SHA256")).toBe(digest(PDF_V1));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(
      await db.copieLocale.count({ where: { entite: "DOCUMENT", idCentral: DOCUMENT_ID } }),
    ).toBe(2);
  });

  it("rend un rejeu identique idempotent mais refuse un conflit de contenu", async () => {
    expect((await recevoir(uploadRequest())).status).toBe(201);
    expect((await recevoir(uploadRequest())).status).toBe(200);
    expect(
      (await recevoir(uploadRequest(PDF_V2, { version: "1" }))).status,
    ).toBe(409);
    expect(
      await db.copieLocale.count({ where: { entite: "DOCUMENT", idCentral: DOCUMENT_ID } }),
    ).toBe(1);
  });

  it("refuse une empreinte qui ne correspond pas au fichier", async () => {
    const response = await recevoir(
      uploadRequest(PDF_V1, { sha256: "0".repeat(64) }),
    );
    expect(response.status).toBe(400);
    expect(await db.copieLocale.findFirst({ where: { entite: "DOCUMENT", idCentral: DOCUMENT_ID } })).toBeNull();
  });

  it("refuse un faux PDF et une version manquante dans la séquence", async () => {
    const fauxPdf = new TextEncoder().encode("not a PDF");
    expect((await recevoir(uploadRequest(fauxPdf))).status).toBe(415);
    expect(
      (
        await recevoir(
          uploadRequest(PDF_V2, { version: "2", nomFichier: "attestation-v2.pdf" }),
        )
      ).status,
    ).toBe(409);
    expect(await db.copieLocale.findFirst({ where: { entite: "DOCUMENT", idCentral: DOCUMENT_ID } })).toBeNull();
  });

  it("refuse les types non PDF et les fichiers trop volumineux", async () => {
    expect(
      (await recevoir(uploadRequest(PDF_V1, { typeMime: "text/plain", nomFichier: "doc.txt" })))
        .status,
    ).toBe(415);
    const oversized = new Uint8Array(10 * 1024 * 1024 + 1);
    oversized.set(new TextEncoder().encode("%PDF-"));
    expect((await recevoir(uploadRequest(oversized))).status).toBe(413);
  });

  it("exige la clé centrale pour la réception et l'annulation", async () => {
    expect((await recevoir(uploadRequest(PDF_V1, { authorization: "Bearer invalide" }))).status).toBe(401);
    expect(
      (
        await annuler(
          new Request("http://localhost/api/v1/central/documents/doc-officiel-test", {
            method: "DELETE",
            headers: { authorization: "Bearer invalide" },
          }),
          { params: Promise.resolve({ id: DOCUMENT_ID }) },
        )
      ).status,
    ).toBe(401);
  });

  it("retourne 503 si la copie locale est absente", async () => {
    await db.copieLocale.create({
      data: {
        entite: "DOCUMENT",
        idCentral: DOCUMENT_ID,
        version: 1,
        studentId: STUDENT_ID,
        typeDocument: "ATTESTATION_SCOLARITE",
        titre: "Attestation",
        nomFichier: "attestation.pdf",
        typeMime: "application/pdf",
        taille: 0,
        sha256: digest(PDF_V1),
        contenu: null,
      },
    });
    const response = await telecharger(
      new Request("http://localhost/api/v1/documents-officiels/doc-officiel-test/versions/1/fichier"),
      params(),
    );
    expect(response.status).toBe(503);
    expect((await response.json()).erreur).toBe("COPIE_ABSENTE");
  });

  it("vérifie la propriété côté web même si le mode central est HTTP", async () => {
    await recevoir(uploadRequest());
    getStudentIdMock.mockResolvedValue("another-student");
    const response = await telecharger(
      new Request("http://localhost/api/v1/documents-officiels/doc-officiel-test/versions/1/fichier"),
      params(),
    );
    expect(response.status).toBe(404);
  });

  it("annule sans supprimer l'historique et retourne 410 au téléchargement", async () => {
    await recevoir(uploadRequest());
    const canceled = await annuler(
      new Request("http://localhost/api/v1/central/documents/doc-officiel-test", {
        method: "DELETE",
        headers: { authorization: `Bearer ${API_KEY}` },
      }),
      { params: Promise.resolve({ id: DOCUMENT_ID }) },
    );
    expect(canceled.status).toBe(200);
    const response = await telecharger(
      new Request("http://localhost/api/v1/documents-officiels/doc-officiel-test/versions/1/fichier"),
      params(),
    );
    expect(response.status).toBe(410);
    expect(
      await db.copieLocale.count({ where: { entite: "DOCUMENT", idCentral: DOCUMENT_ID } }),
    ).toBe(1);
  });

  it("liste uniquement les documents du compte connecté", async () => {
    await recevoir(uploadRequest());
    const response = await lister();
    expect(response.status).toBe(200);
    expect((await response.json()).documents).toHaveLength(1);
    getStudentIdMock.mockResolvedValue(null);
    expect((await lister()).status).toBe(401);
  });
});
