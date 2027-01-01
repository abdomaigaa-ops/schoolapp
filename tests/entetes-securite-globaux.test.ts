import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * H-L1 (constat H1) — `next.config.ts` ne définissait aucun en-tête de sécurité
 * global : `nosniff` n'était posé que sur les réponses de fichiers. Les tests
 * lisent la configuration (source) et vérifient la présence de `headers()`,
 * des en-têtes attendus et l'absence de CSP fragile.
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const CONFIG = "next.config.ts";

describe("en-têtes de sécurité globaux (H-L1)", () => {
  it("next.config.ts définit headers() pour toutes les routes", () => {
    const src = lire(CONFIG);
    expect(src).toMatch(/async headers\(\)\s*\{/);
    expect(src).toContain('source: "/:path*"');
  });

  it("les en-têtes attendus sont présents", () => {
    const src = lire(CONFIG);
    expect(src).toContain('key: "X-Content-Type-Options", value: "nosniff"');
    expect(src).toContain('key: "Referrer-Policy", value: "strict-origin-when-cross-origin"');
    expect(src).toContain('key: "X-Frame-Options", value: "SAMEORIGIN"');
    expect(src).toContain("Permissions-Policy");
  });

  it("HSTS n'est posé qu'en production", () => {
    const src = lire(CONFIG);
    expect(src).toMatch(/NODE_ENV === "production"[\s\S]{0,400}?Strict-Transport-Security/);
  });

  it("aucune CSP inline fragile n'est ajoutée à la configuration", () => {
    const src = lire(CONFIG);
    expect(src).not.toContain("Content-Security-Policy");
  });
});
