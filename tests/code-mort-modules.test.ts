import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * C-L1 (constats C1 et C2) — Deux modules n'avaient aucun appelant ni dans
 * `src` ni dans `tests` : `src/features/encadrement/domain/messagerie.ts`
 * (résidu de l'ancienne messagerie `/api/v1/conversations`) et
 * `src/lib/central/configuration.ts` (`getConfigurationCentrale`). Ils sont
 * retirés. `src/lib/central/relais.ts` (C3) est conservé : des tests
 * l'importent.
 */

const racine = process.cwd();

describe("code mort — modules sans appelant (C-L1)", () => {
  it("le module de filtres de l'ancienne messagerie est retiré", () => {
    expect(
      existsSync(path.join(racine, "src/features/encadrement/domain/messagerie.ts")),
    ).toBe(false);
  });

  it("le module de configuration centrale sans appelant est retiré", () => {
    expect(existsSync(path.join(racine, "src/lib/central/configuration.ts"))).toBe(false);
  });

  it("le relais central (C3) est conservé pour ses tests", () => {
    expect(existsSync(path.join(racine, "src/lib/central/relais.ts"))).toBe(true);
  });

  it("les modules central encore nécessaires restent en place", () => {
    for (const rel of [
      "src/lib/central/config.ts",
      "src/lib/central/http.ts",
      "src/lib/adapter-http.ts",
      "src/lib/adapter.ts",
    ]) {
      expect(existsSync(path.join(racine, rel)), rel).toBe(true);
    }
  });
});
