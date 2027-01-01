import { beforeEach, describe, expect, it, vi } from "vitest";

const { upsert, deleteMany } = vi.hoisted(() => ({ upsert: vi.fn(), deleteMany: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: { loginAttempt: { upsert, deleteMany, findUnique: vi.fn(async () => null), delete: vi.fn() } },
}));

import {
  enregistrerTentativeConnexion,
  FENETRE_TENTATIVE_MS,
} from "@/features/comptes/server/comptes-service";

describe("enregistrerTentativeConnexion — plafond des lignes LoginAttempt", () => {
  beforeEach(() => {
    upsert.mockReset().mockResolvedValue({});
    deleteMany.mockReset().mockResolvedValue({ count: 0 });
  });

  it("purge les verrous expirés et les lignes anciennes non verrouillées des autres identifiants", async () => {
    const avant = Date.now();
    await enregistrerTentativeConnexion("inconnu-1", 1, 0);
    const args = deleteMany.mock.calls[0][0];
    expect(args.where.key).toEqual({ not: "inconnu-1" });
    const [borneExpiree, borneAncienne] = args.where.OR;
    expect(borneExpiree.until.lt).toBeInstanceOf(Date);
    expect(borneAncienne.until).toBeNull();
    const ecart = avant - borneAncienne.updatedAt.lt.getTime();
    expect(ecart).toBeGreaterThanOrEqual(FENETRE_TENTATIVE_MS - 5);
    expect(ecart).toBeLessThanOrEqual(FENETRE_TENTATIVE_MS + 5_000);
  });

  it("ne casse pas la connexion si la purge échoue", async () => {
    deleteMany.mockRejectedValue(new Error("base indisponible"));
    await expect(enregistrerTentativeConnexion("x", 2, 0)).resolves.toBeUndefined();
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
