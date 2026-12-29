import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/encadrement/server/auth-route", () => ({
  acteurConnecte: vi.fn(async () => ({ role: "enseignant", id: "t1", prenom: "T", nom: "U" })),
}));
vi.mock("@/features/encadrement/server/mail-service", () => ({
  fichierAccessible: vi.fn(async () => true),
}));
vi.mock("@/features/fichiers/server/fichier-service", () => ({
  getFichierMessage: vi.fn(async () => ({ id: "f1", nom: "pj.pdf" })),
}));

import { POST } from "@/app/api/v1/fichiers/[id]/cloud/route";

describe("route cloud (Drive simulé retiré)", () => {
  it("ne répond plus enregistre: true", async () => {
    const res = await POST(new Request("http://localhost/api/v1/fichiers/f1/cloud", { method: "POST" }), {
      params: Promise.resolve({ id: "f1" }),
    });
    expect(res.status).toBe(501);
    const body = await res.json();
    expect(body?.error ?? body?.code ?? body?.erreur?.code).not.toBe("enregistre");
    expect(JSON.stringify(body)).not.toContain("enregistre\":true");
  });
});
