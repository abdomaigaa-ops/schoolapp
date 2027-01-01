import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * L6 (M7) — Les routes héritées `/api/v1/conversations` non-flux n'ont aucun
 * appelant (l'application utilise `/api/v1/messages…`) : on les retire ainsi
 * que leurs fonctions de service devenues mortes, on garde le flux SSE
 * (`/api/v1/conversations/flux`, utilisé par le pont temps réel enseignant)
 * et on aligne la documentation d'intégration.
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const ROUTES_HERITEES = [
  "src/app/api/v1/conversations/route.ts",
  "src/app/api/v1/conversations/[id]/route.ts",
  "src/app/api/v1/conversations/[id]/lu/route.ts",
  "src/app/api/v1/conversations/[id]/messages/route.ts",
];

const FONCTIONS_HERITEES = [
  "listConversations",
  "getConversation",
  "sendMessage",
  "markConversationRead",
  "createOrGetConversation",
  "listInterlocuteurs",
];

describe("messagerie — routes héritées /api/v1/conversations (L6)", () => {
  it("retire les routes non-flux héritées", () => {
    for (const rel of ROUTES_HERITEES) {
      expect(existsSync(path.join(racine, rel)), rel).toBe(false);
    }
  });

  it("conserve le flux SSE des conversations", () => {
    const src = lire("src/app/api/v1/conversations/flux/route.ts");
    expect(src).toContain("canauxActeur");
    expect(src).toContain("export async function GET(");
  });

  it("le pont temps réel enseignant écoute toujours le flux conversations", () => {
    const src = lire("src/app/enseignant/teacher-live-bridge.tsx");
    expect(src).toContain("/api/v1/conversations/flux");
  });

  it("les routes actuelles de la messagerie restent en place", () => {
    for (const rel of [
      "src/app/api/v1/messages/route.ts",
      "src/app/api/v1/messages/fils/route.ts",
      "src/app/api/v1/messages/correspondants/route.ts",
      "src/app/api/v1/messages/flux/route.ts",
    ]) {
      expect(existsSync(path.join(racine, rel)), rel).toBe(true);
    }
  });

  it("le service ne garde plus les fonctions de l'API héritée", () => {
    const src = lire("src/features/encadrement/server/messaging-service.ts");
    for (const nom of FONCTIONS_HERITEES) {
      expect(src, nom).not.toMatch(new RegExp(`export\\s+(async\\s+)?function\\s+${nom}\\s*\\(`));
    }
  });

  it("le service conserve les fonctions encore utilisées", () => {
    const src = lire("src/features/encadrement/server/messaging-service.ts");
    expect(src).toContain("export async function getUnreadCounter(");
    expect(src).toContain("export async function uploadFichier(");
    expect(src).toContain("export function canauxActeur(");
    expect(src).not.toContain("enqueuerSortant");
    expect(src).not.toContain("createTeacherNotification");
  });

  it("la documentation d'intégration cite les routes actuelles et plus les routes héritées", () => {
    const doc = lire("docs/INTEGRATION-CENTRALE.md");
    const lignes = doc.split(/\r?\n/);
    const ligne = lignes.find((l) => l.startsWith("| Messagerie ("));
    expect(ligne).toBeTruthy();
    expect(ligne).toContain("/messages…");
    expect(ligne).toContain("/conversations/flux");
    expect(ligne).not.toContain("/conversations…");
    expect(doc).not.toMatch(/`\/conversations…/);
  });
});
