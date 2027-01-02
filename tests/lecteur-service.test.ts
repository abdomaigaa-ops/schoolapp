import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  piecesJointesDuMessageDeFichier: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/encadrement/server/mail-service", () => ({
  piecesJointesDuMessageDeFichier: m.piecesJointesDuMessageDeFichier,
}));

import { ErreurApi } from "@/features/encadrement/server/http";
import { lecteurPiecesJointesMessage } from "@/features/lecteur/server/lecteur-service";

const ACTEUR_ENS = { role: "enseignant" as const, id: "ens-1" };

const PIECES = [
  { id: "f-1", nom: "Convocation.pdf", type: "application/pdf", taille: 120_000, version: null },
  { id: "f-2", nom: "Programme du cours.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", taille: 48_000, version: "v2" },
  { id: "f-3", nom: "Photo jointe.png", type: "image/png", taille: 900_000, version: null },
];

describe("lecteur — pièces jointes d'un message", () => {
  beforeEach(() => {
    m.piecesJointesDuMessageDeFichier.mockReset();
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
