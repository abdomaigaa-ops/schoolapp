import { beforeEach, describe, expect, it, vi } from "vitest";

const { fichierFindUnique, messageFindMany } = vi.hoisted(() => ({
  fichierFindUnique: vi.fn(),
  messageFindMany: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    fichierMessage: { findUnique: fichierFindUnique },
    message: { findMany: messageFindMany },
  },
}));

import { fichierAccessible, MAIL_FICHIER_CANDIDATS_MAX } from "@/features/encadrement/server/mail-service";

describe("fichierAccessible : recherche ciblée", () => {
  beforeEach(() => {
    fichierFindUnique.mockReset();
    messageFindMany.mockReset();
  });

  it("accorde l'accès au déposant sans interroger les messages", async () => {
    fichierFindUnique.mockResolvedValue({ uploadedPar: "enseignant:t1" });
    expect(await fichierAccessible({ role: "enseignant", id: "t1" }, "f1")).toBe(true);
    expect(messageFindMany).not.toHaveBeenCalled();
  });

  it("cherche la pièce par contenu, limitée aux conversations de l'acteur", async () => {
    fichierFindUnique.mockResolvedValue({ uploadedPar: "etudiant:s1" });
    messageFindMany.mockResolvedValue([
      { piecesJointes: JSON.stringify([{ id: "autre" }]) },
      { piecesJointes: JSON.stringify([{ id: "f1", nom: "x" }]) },
    ]);
    expect(await fichierAccessible({ role: "enseignant", id: "t1" }, "f1")).toBe(true);
    const args = messageFindMany.mock.calls[0][0];
    expect(args.where.piecesJointes).toEqual({ contains: "f1" });
    expect(args.where.conversation).toEqual({ teacherId: "t1" });
    expect(args.take).toBe(MAIL_FICHIER_CANDIDATS_MAX);
    expect(args.include).toBeUndefined();
  });

  it("refuse un fichier absent des conversations de l'acteur", async () => {
    fichierFindUnique.mockResolvedValue({ uploadedPar: "etudiant:s1" });
    messageFindMany.mockResolvedValue([{ piecesJointes: "[]" }]);
    expect(await fichierAccessible({ role: "etudiant", id: "s2" }, "f1")).toBe(false);
    expect(messageFindMany.mock.calls[0][0].where.conversation).toEqual({ studentId: "s2" });
  });

  it("refuse un fichier inconnu", async () => {
    fichierFindUnique.mockResolvedValue(null);
    expect(await fichierAccessible({ role: "enseignant", id: "t1" }, "f1")).toBe(false);
  });
});
