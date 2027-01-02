import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Fluidité de navigation : chaque espace affiche immédiatement un état de
 * chargement (frontière Suspense `loading.tsx`) pendant que le serveur rend la
 * page suivante, au lieu de laisser l'écran figé jusqu'à la réponse complète.
 */

const RACINE = process.cwd();
const lire = (rel: string) => fs.readFileSync(path.join(RACINE, rel), "utf8");
const existe = (rel: string) => fs.existsSync(path.join(RACINE, rel));

describe("fluidité de navigation — états de chargement immédiats", () => {
  it("l'espace enseignant a une frontière de chargement dans la coquille de l'application", () => {
    const rel = "src/app/enseignant/loading.tsx";
    expect(existe(rel), rel).toBe(true);
    const src = lire(rel);
    expect(src).toMatch(/phone app-shell teacher-shell/);
    expect(src).toMatch(/app-sidebar brand-head/);
    expect(src).toMatch(/topbar brand-head/);
    expect(src).toContain('role="status"');
    expect(src).toContain("Chargement…");
    // Aucune requête base de données dans l'état de chargement.
    expect(src).not.toMatch(/@\/lib\/db/);
  });

  it("l'espace doctorant a une frontière de chargement dans la coquille de l'application", () => {
    const rel = "src/app/doctorant/loading.tsx";
    expect(existe(rel), rel).toBe(true);
    const src = lire(rel);
    expect(src).toMatch(/phone app-shell teacher-shell doctorant-shell/);
    expect(src).toMatch(/app-sidebar brand-head/);
    expect(src).toMatch(/topbar brand-head/);
    expect(src).toContain('role="status"');
    expect(src).toContain("Chargement…");
    expect(src).not.toMatch(/@\/lib\/db/);
  });

  it("l'espace étudiant a une frontière de chargement dans la zone de contenu (coquille persistante)", () => {
    const rel = "src/app/(app)/loading.tsx";
    expect(existe(rel), rel).toBe(true);
    const src = lire(rel);
    expect(src).toContain('role="status"');
    expect(src).toContain("Chargement…");
    expect(src).not.toMatch(/@\/lib\/db/);
    // La coquille étudiante est portée par (app)/layout.tsx : pas de seconde coquille ici.
    expect(src).not.toMatch(/app-shell/);
  });

  it("la coquille enseignant lance ses lectures indépendantes en parallèle", () => {
    const src = lire("src/app/enseignant/teacher-app-shell.tsx");
    expect(src).toMatch(/const \[notifUnread, msgUnread, surveillances, assignments\] = await Promise\.all\(/);
  });
});
