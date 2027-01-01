import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    syncEvenementEntrant: { findMany },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({ syncEvenementEntrant: { findUnique: vi.fn(async () => null) } }),
    ),
  },
}));

import { rejouerEnAttente, REJEU_LOT_MAX } from "@/features/synchronisation/server/sync-service";

function ligne(i: number) {
  return {
    idEvenement: `evt-${String(i).padStart(4, "0")}`,
    entite: "student",
    idCentral: `c-${i}`,
    version: 1,
    date: "2027-01-01T00:00:00.000Z",
    operation: "creer",
    donnees: {},
    auteur: null,
    annule: false,
  };
}

describe("rejouerEnAttente (file volumineuse)", () => {
  beforeEach(() => findMany.mockReset());

  it("lit la file par pages bornées avec un curseur stable", async () => {
        findMany.mockImplementation(async (args: { cursor?: { idEvenement: string }; take: number }) => {
      if (!args?.cursor) {
        return Array.from({ length: REJEU_LOT_MAX }, (_, i) => ligne(i));
      }
      return Array.from({ length: 50 }, (_, i) => ligne(REJEU_LOT_MAX + i));
    });

    await rejouerEnAttente();

    // Une page pleine, puis une page courte qui termine la passe (aucun événement appliqué).
    expect(findMany).toHaveBeenCalledTimes(2);
    const premier = findMany.mock.calls[0][0];
    expect(premier.take).toBe(REJEU_LOT_MAX);
    expect(premier.cursor).toBeUndefined();
    const second = findMany.mock.calls[1][0];
    expect(second.take).toBe(REJEU_LOT_MAX);
    expect(second.cursor).toEqual({ idEvenement: ligne(REJEU_LOT_MAX - 1).idEvenement });
    expect(second.skip).toBe(1);
  });

  it("ne relit jamais toute la file en une requête", async () => {
    findMany.mockResolvedValue([]);
    await rejouerEnAttente();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: REJEU_LOT_MAX, orderBy: [{ dateReception: "asc" }, { idEvenement: "asc" }] }),
    );
  });
});
