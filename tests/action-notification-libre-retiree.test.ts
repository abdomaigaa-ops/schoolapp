import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("S8 — plus de création libre de notification par l'étudiant", () => {
  it("src/app/actions.ts n'exporte plus createNotificationAction", () => {
    const source = readFileSync(path.resolve(__dirname, "..", "src", "app", "actions.ts"), "utf8");
    expect(source).not.toMatch(/export\s+async\s+function\s+createNotificationAction/);
    expect(source).not.toContain("createNotificationAction");
  });
});
