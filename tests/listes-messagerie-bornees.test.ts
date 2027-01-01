import { beforeEach, describe, expect, it, vi } from "vitest";

const { conversationFindMany, encadrementFindMany } = vi.hoisted(() => ({
  conversationFindMany: vi.fn(),
  encadrementFindMany: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    conversation: { findMany: conversationFindMany },
    encadrement: { findMany: encadrementFindMany },
    teacher: { findMany: vi.fn(async () => []) },
    student: { findMany: vi.fn(async () => []) },
  },
}));

import {
  CONVERSATIONS_LISTE_MAX,
  INTERLOCUTEURS_LISTE_MAX,
  listConversations,
  listInterlocuteurs,
} from "@/features/encadrement/server/messaging-service";

describe("listes de messagerie bornées (20 000 étudiants)", () => {
  beforeEach(() => {
    conversationFindMany.mockReset().mockResolvedValue([]);
    encadrementFindMany.mockReset().mockResolvedValue([]);
  });

  it("listConversations demande au plus 500 conversations, les plus récentes d'abord", async () => {
    const res = await listConversations({ role: "enseignant", id: "ens-1" });
    expect(res.donnees).toEqual([]);
    expect(conversationFindMany).toHaveBeenCalledTimes(1);
    const args = conversationFindMany.mock.calls[0][0];
    expect(args.take).toBe(CONVERSATIONS_LISTE_MAX);
    expect(args.orderBy).toEqual([{ lastMessageAt: "desc" }, { id: "desc" }]);
    expect(args.where).toEqual({ teacherId: "ens-1" });
  });

  it("listConversations côté étudiant filtre par étudiant", async () => {
    await listConversations({ role: "etudiant", id: "etu-1" });
    expect(conversationFindMany.mock.calls[0][0].where).toEqual({ studentId: "etu-1" });
  });

  it("listInterlocuteurs est plafonné et trié par nom", async () => {
    const res = await listInterlocuteurs("ens-1");
    expect(res.encadres).toEqual([]);
    const args = encadrementFindMany.mock.calls[0][0];
    expect(args.take).toBe(INTERLOCUTEURS_LISTE_MAX);
    expect(args.orderBy[0]).toEqual({ student: { lastName: "asc" } });
  });
});
