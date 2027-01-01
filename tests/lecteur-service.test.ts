import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  piecesJointesDuMessageDeFichier: vi.fn(),
  getDemandesDocumentEtudiant: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/encadrement/server/mail-service", () => ({
  piecesJointesDuMessageDeFichier: m.piecesJointesDuMessageDeFichier,
}));
vi.mock("@/features/documents/server/document-service", () => ({
  getDemandesDocumentEtudiant: m.getDemandesDocumentEtudiant,
}));

import { ErreurApi } from "@/features/encadrement/server/http";
import {
  lecteurDocumentsOfficielsEtudiant,
  lecteurPiecesJointesMessage,
} from "@/features/lecteur/server/lecteur-service";

const ACTEUR_ENS = { role: "enseignant" as const, id: "ens-1" };

const PIECES = [
  { id: "f-1", nom: "Convocation.pdf", type: "application/pdf", taille: 120_000, version: null },
  { id: "f-2", nom: "Programme du cours.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", taille: 48_000, version: "v2" },
  { id: "f-3", nom: "Photo jointe.png", type: "image/png", taille: 900_000, version: null },
];

describe("lecteur — pièces jointes d'un message", () => {
  beforeEach(() => {
    m.piecesJointesDuMessageDeFichier.mockReset();
    m.getDemandesDocumentEtudiant.mockReset();
  });

  it("expose toutes les pièces du même message, servies par la route existante", async () => {
    m.piecesJointesDuMessageDeFichier.mockResolvedValue({ pieces: PIECES, conversationId: "conv-1" });

    const lecture = await lecteurPiecesJointesMessage(ACTEUR_ENS, "f-2");

    expect(m.piecesJointesDuMessageDeFichier).toHaveBeenCalledWith(ACTEUR_ENS, "f-2");
    expect(lecture.actifId).toBe("f-2");
    expect(lecture.conversationId).toBe("conv-1");
    expect(lecture.documents).toHaveLength(3);
    expect(lecture.documents.map((d) => [d.id, d.kind, d.typeLabel])).toEqual([
      ["f-1", "pdf", "PDF"],
      ["f-2", "office", "Word"],
      ["f-3", "image", "Image"],
    ]);
    // Aucune copie cachée : contenu et téléchargement passent par la route existante.
    for (const d of lecture.documents) {
      expect(d.url).toBe(`/api/v1/fichiers/${encodeURIComponent(d.id)}/contenu`);
      expect(d.downloadUrl).toBe(d.url);
      // Pas de conversion locale : le lecteur affiche une carte tant que le central ne la fournit pas.
      expect(d.convertUrl).toBeNull();
    }
    expect(lecture.documents[0].taille).toBe(120_000);
  });

  it("propage le refus 403 d'un fichier d'un autre fil", async () => {
    m.piecesJointesDuMessageDeFichier.mockRejectedValue(
      new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à ce fichier."),
    );
    await expect(lecteurPiecesJointesMessage(ACTEUR_ENS, "f-autre")).rejects.toMatchObject({ status: 403 });
  });

  it("propage l'absence 404 d'un fichier inconnu", async () => {
    m.piecesJointesDuMessageDeFichier.mockRejectedValue(
      new ErreurApi(404, "FICHIER_INTROUVABLE", "Ce fichier n'existe plus."),
    );
    await expect(lecteurPiecesJointesMessage(ACTEUR_ENS, "f-inconnu")).rejects.toMatchObject({ status: 404 });
  });
});

describe("lecteur — documents officiels de l'étudiant", () => {
  const DOCUMENT = (id: string, status: string) => ({
    id,
    studentId: "etud-1",
    type: "ATTESTATION_SCOLARITE",
    status,
    reference: `REF-${id}`,
    serialNumber: null,
    reason: null,
    deliveredAt: status === "DISPONIBLE" ? new Date("2026-12-01T10:00:00Z") : null,
    processedAt: null,
    createdAt: new Date("2026-11-28T10:00:00Z"),
    semester: "S1",
    academicYear: "2026/2027",
  });

  it("liste les documents téléchargeables et ouvre celui demandé", async () => {
    m.getDemandesDocumentEtudiant.mockResolvedValue([
      DOCUMENT("d-1", "DISPONIBLE"),
      DOCUMENT("d-2", "EN_ATTENTE"),
      DOCUMENT("d-3", "DISPONIBLE"),
    ]);

    const lecture = await lecteurDocumentsOfficielsEtudiant("etud-1", "d-3");
    expect(lecture).not.toBeNull();
    expect(m.getDemandesDocumentEtudiant).toHaveBeenCalledWith("etud-1");
    expect(lecture!.conversationId).toBeNull();
    expect(lecture!.actifId).toBe("d-3");
    // Seuls les documents délivrés (téléchargeables) sont proposés.
    expect(lecture!.documents.map((d) => d.id)).toEqual(["d-1", "d-3"]);
    for (const d of lecture!.documents) {
      expect(d.kind).toBe("pdf");
      expect(d.typeLabel).toBe("PDF");
      expect(d.url).toBe(`/api/documents/${encodeURIComponent(d.id)}/pdf`);
      expect(d.downloadUrl).toBe(d.url);
      expect(d.convertUrl).toBeNull();
    }
  });

  it("retourne null pour un document non téléchargeable ou d'un autre étudiant", async () => {
    m.getDemandesDocumentEtudiant.mockResolvedValue([
      DOCUMENT("d-1", "DISPONIBLE"),
      DOCUMENT("d-2", "EN_ATTENTE"),
    ]);
    expect(await lecteurDocumentsOfficielsEtudiant("etud-1", "d-2")).toBeNull();
    expect(await lecteurDocumentsOfficielsEtudiant("etud-1", "d-autre")).toBeNull();
    expect(await lecteurDocumentsOfficielsEtudiant("etud-1", "d-1")).not.toBeNull();
  });
});
