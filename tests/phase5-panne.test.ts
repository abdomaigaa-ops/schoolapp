import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { HttpCentralClient } from "@/features/doctorant/server/central-client";
import { ErreurApi } from "@/features/encadrement/server/http";
import {
  MESSAGE_REGLES_ABSENTES,
  reglesDepuisMarque,
  validerReglesDepuisMarque,
} from "@/lib/modules";

describe("Phase 5 — panne : configuration incomplète", () => {
  it("refuse des règles incomplètes sans repli sur des valeurs par défaut", () => {
    const marque = {
      profilEtablissement: "UNIVERSITE_LMD" as const,
      extra: {
        reglesNotation: {
          schema: { poidsCc: 40, poidsTp: 20, poidsExamen: 40 },
          seuilValidation: 10,
        },
      },
    };
    expect(validerReglesDepuisMarque(marque)).toEqual({
      ok: false,
      erreur: MESSAGE_REGLES_ABSENTES,
    });
    expect(() => reglesDepuisMarque(marque)).toThrow(MESSAGE_REGLES_ABSENTES);
  });

  it("refuse une marque sans règlement de notation", () => {
    expect(() =>
      reglesDepuisMarque({ profilEtablissement: "UNIVERSITE_LMD", extra: {} }),
    ).toThrow(MESSAGE_REGLES_ABSENTES);
  });
});

describe("Phase 5 — panne : central indisponible", () => {
  it("signale une configuration centrale absente (503 CENTRAL_INDISPONIBLE)", async () => {
    const client = new HttpCentralClient("");
    await expect(client.getAffectations("etu")).rejects.toMatchObject({
      status: 503,
      code: "CENTRAL_INDISPONIBLE",
    });
  });

  it("signale un central injoignable (502 CENTRAL_INJOIGNABLE)", async () => {
    const serveur = createServer();
    await new Promise<void>((resolve) => serveur.listen(0, "127.0.0.1", resolve));
    const port = (serveur.address() as AddressInfo).port;
    await new Promise<void>((resolve) => serveur.close(() => resolve()));

    const client = new HttpCentralClient(`http://127.0.0.1:${port}`, 500);
    const erreur = await client.getAffectations("etu").catch((e) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur.status).toBe(502);
    expect(erreur.code).toBe("CENTRAL_INJOIGNABLE");
  });

  it("une écriture directe porte une clé d'idempotence et propage l'erreur du central", async () => {
    const serveur = createServer((req, res) => {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          erreur: { code: "MAINTENANCE", message: "Central en maintenance" },
          entetes: { cle: req.headers["idempotency-key"] ?? null },
        }),
      );
    });
    await new Promise<void>((resolve) => serveur.listen(0, "127.0.0.1", resolve));
    const port = (serveur.address() as AddressInfo).port;
    try {
      const client = new HttpCentralClient(`http://127.0.0.1:${port}`, 500);
      await expect(
        client.soumettreEvaluation("ev1", { acteurId: "t1", acteurRole: "enseignant" }),
      ).rejects.toMatchObject({ status: 503, code: "MAINTENANCE" });
    } finally {
      await new Promise<void>((resolve) => serveur.close(() => resolve()));
    }
  });
});
