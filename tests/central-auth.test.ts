import { afterEach, describe, expect, it } from "vitest";
import { cleValide } from "@/lib/central/auth";

function requete(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/v1/central/sync", { method: "POST", headers });
}

const sauvegarde = {
  api: process.env.CENTRAL_API_KEY,
  sync: process.env.CENTRAL_SYNC_KEY,
};

afterEach(() => {
  if (sauvegarde.api === undefined) delete process.env.CENTRAL_API_KEY;
  else process.env.CENTRAL_API_KEY = sauvegarde.api;
  if (sauvegarde.sync === undefined) delete process.env.CENTRAL_SYNC_KEY;
  else process.env.CENTRAL_SYNC_KEY = sauvegarde.sync;
});

describe("clé centrale — module unique", () => {
  it("refuse tout quand aucune clé n'est configurée", () => {
    delete process.env.CENTRAL_API_KEY;
    delete process.env.CENTRAL_SYNC_KEY;
    expect(cleValide(requete({ authorization: "Bearer " }))).toBe(false);
    expect(cleValide(requete({ "x-central-key": "" }))).toBe(false);
  });

  it("refuse une clé vide même si l'en-tête est vide ou absent", () => {
    process.env.CENTRAL_API_KEY = "";
    process.env.CENTRAL_SYNC_KEY = "";
    expect(cleValide(requete({ "x-central-key": "" }))).toBe(false);
    expect(cleValide(requete({}))).toBe(false);
  });

  it("accepte la clé exacte en Bearer (casse de 'Bearer' indifférente) ou X-Central-Key", () => {
    process.env.CENTRAL_API_KEY = "cle-de-service-123";
    expect(cleValide(requete({ authorization: "Bearer cle-de-service-123" }))).toBe(true);
    expect(cleValide(requete({ authorization: "bearer cle-de-service-123" }))).toBe(true);
    expect(cleValide(requete({ "x-central-key": "cle-de-service-123" }))).toBe(true);
  });

  it("refuse une clé différente, préfixée ou suffixée", () => {
    process.env.CENTRAL_API_KEY = "cle-de-service-123";
    expect(cleValide(requete({ authorization: "Bearer cle-de-service-12" }))).toBe(false);
    expect(cleValide(requete({ authorization: "Bearer cle-de-service-1234" }))).toBe(false);
    expect(cleValide(requete({ "x-central-key": "autre" }))).toBe(false);
    expect(cleValide(requete({}))).toBe(false);
  });

  it("CENTRAL_API_KEY prime sur CENTRAL_SYNC_KEY (vide comprise)", () => {
    process.env.CENTRAL_API_KEY = "";
    process.env.CENTRAL_SYNC_KEY = "cle-sync";
    expect(cleValide(requete({ authorization: "Bearer cle-sync" }))).toBe(true);
    process.env.CENTRAL_API_KEY = "cle-api";
    expect(cleValide(requete({ authorization: "Bearer cle-api" }))).toBe(true);
    expect(cleValide(requete({ authorization: "Bearer cle-sync" }))).toBe(false);
  });
});
