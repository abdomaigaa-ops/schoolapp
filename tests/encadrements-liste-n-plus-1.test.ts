import { beforeEach, describe, expect, it, vi } from "vitest";

const { encadrementFindMany, messageGroupBy, messageCount } = vi.hoisted(() => ({
  encadrementFindMany: vi.fn(),
  messageGroupBy: vi.fn(),
  messageCount: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    encadrement: { findMany: encadrementFindMany },
    message: { groupBy: messageGroupBy, count: messageCount },
  },
}));

import { listEncadrements } from "@/features/encadrement/server/encadrement-service";

function ligne(id: string, convId: string | null) {
  return {
    id,
    teacherId: "t1",
    studentId: `s-${id}`,
    niveau: "master",
    annee: "M2",
    sujet: `Sujet ${id}`,
    statut: "en_cours",
    membres: [],
    updatedAt: new Date("2027-01-01T10:00:00.000Z"),
    student: { id: `s-${id}`, studentNumber: `M-${id}`, lastName: `Nom${id}`, firstName: "Prenom" },
    conversation: convId
      ? { id: convId, teacherLastReadAt: null, lastMessageAt: new Date("2027-01-01T09:00:00.000Z"), messages: [] }
      : null,
    reunions: [],
  };
}

describe("listEncadrements (20 000 étudiants)", () => {
  beforeEach(() => {
    encadrementFindMany.mockReset();
    messageGroupBy.mockReset();
    messageCount.mockReset();
  });

  it("compte les non-lus en une requête groupée et ne charge que l'identité de l'étudiant", async () => {
    encadrementFindMany.mockResolvedValue([ligne("e1", "c1"), ligne("e2", "c2"), ligne("e3", null)]);
    messageGroupBy.mockResolvedValue([{ conversationId: "c1", _count: { _all: 4 } }]);

    const res = await listEncadrements("t1", { page: 1, taille: 20 });

    // Tri : non-lus d'abord, puis activité récente (e3 sans conversation : updatedAt 10:00).
    expect(res.donnees.map((d) => [d.id, d.non_lus])).toEqual([
      ["e1", 4],
      ["e3", 0],
      ["e2", 0],
    ]);
    expect(messageGroupBy).toHaveBeenCalledTimes(1);
    expect(messageCount).not.toHaveBeenCalled();
    const args = encadrementFindMany.mock.calls[0][0];
    expect(args.include.student).toEqual({
      select: { id: true, studentNumber: true, lastName: true, firstName: true },
    });
  });
});
