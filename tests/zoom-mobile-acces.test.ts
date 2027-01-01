import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("zoom mobile autorisé (WCAG 1.4.4)", () => {
  const layout = readFileSync(path.resolve(__dirname, "..", "src", "app", "layout.tsx"), "utf8");

  it("le viewport ne bloque plus le zoom (pas de userScalable: false)", () => {
    expect(layout).not.toMatch(/userScalable\s*:\s*false/);
  });

  it("le viewport n'impose plus maximumScale: 1", () => {
    expect(layout).not.toMatch(/maximumScale\s*:\s*1\b/);
  });

  it("le viewport conserve largeur, échelle initiale et zones sûres", () => {
    expect(layout).toMatch(/width:\s*"device-width"/);
    expect(layout).toMatch(/initialScale:\s*1/);
    expect(layout).toMatch(/viewportFit:\s*"cover"/);
  });
});
