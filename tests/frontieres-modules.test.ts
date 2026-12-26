import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Contrôle des frontières de modules (étape 3.1, voir docs/ARCHITECTURE-MODULES.md).
 * - Présentation, routes HTTP et actions : aucun accès direct à la base.
 * - Client ("use client") : aucun accès base, fs, ni service serveur (hors types et actions "use server").
 * - Domaine pur (features/<domaine>/domain) : ni base, ni next, ni serveur.
 * La dette existante est gelée dans BASELINE : aucun nouveau fichier ne peut
 * s'ajouter ; retirer une entrée est un progrès de l'étape 3.2.
 */

const SRC = path.resolve(__dirname, "..", "src");

/** Fichiers hors couche autorisée qui importent encore la base (dette gelée). */
const BASELINE = new Set<string>([
  "src/app/(app)/absences/page.tsx",
  "src/app/(app)/documents/page.tsx",
  "src/app/(app)/sanctions/page.tsx",
  "src/app/actions.ts",
  "src/app/actions-lmd.ts",
  "src/app/enseignant/emploi-du-temps/actions.ts",
  "src/app/enseignant/notes/notes-persistance.ts",
  "src/app/doctorant/emploi-du-temps/actions.ts",
  "src/app/api/v1/doctorant/emploi-du-temps/route.ts",
  "src/app/api/v1/enseignant/emploi-du-temps/route.ts",
  "src/app/api/v1/etudiant/emploi-du-temps/route.ts",
  "src/app/api/v1/evaluations/[id]/soumission/route.ts",
  "src/app/api/v1/fichiers/[id]/contenu/route.ts",
  "src/app/api/documents/[id]/pdf/route.ts",
  "src/app/api/convocations/[id]/pdf/route.ts",
  "src/app/api/sanctions/[id]/pdf/route.ts",
  "src/app/api/annonces/[id]/pdf/route.ts",
]);

function fichiers(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...fichiers(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

function rel(p: string): string {
  return path.relative(path.resolve(SRC, ".."), p).split(path.sep).join("/");
}

const IMPORT_DB = /from\s+["'](?:@\/lib\/db|@\/lib\/prisma|@prisma\/client)["']/;

function accesBaseAutorise(sourceRel: string): boolean {
  return sourceRel.startsWith("src/lib/") || /^src\/features\/[^/]+\/server\//.test(sourceRel);
}

function contenuCible(abs: string): string {
  return [`${abs}.ts`, `${abs}.tsx`, path.join(abs, "index.ts")]
    .filter((x) => fs.existsSync(x))
    .map((x) => fs.readFileSync(x, "utf8"))
    .join("\n");
}

describe("frontières de modules", () => {
  const tous = fichiers(SRC);

  it("aucun nouvel accès direct à la base hors src/lib et features/*/server", () => {
    const violations = tous
      .map(rel)
      .filter((r) => !accesBaseAutorise(r) && r !== "src/lib/db.ts")
      .filter((r) => IMPORT_DB.test(fs.readFileSync(path.resolve(SRC, "..", r), "utf8")))
      .filter((r) => !BASELINE.has(r));
    expect(violations).toEqual([]);
  });

  it("la dette gelée correspond à des fichiers réels", () => {
    const manquants = [...BASELINE].filter((r) => !fs.existsSync(path.resolve(SRC, "..", r)));
    expect(manquants).toEqual([]);
  });

  it("les composants clients n'accèdent ni à la base, ni à fs, ni à un service serveur", () => {
    const violations: string[] = [];
    for (const f of tous) {
      const src = fs.readFileSync(f, "utf8");
      if (!/^\s*["']use client["']/.test(src)) continue;
      if (IMPORT_DB.test(src) || /from\s+["'](?:node:)?fs["']/.test(src)) violations.push(rel(f));
      for (const m of src.matchAll(/import\s+(type\s+)?[^;]*?from\s+["']([^"']+)["']/g)) {
        if (m[1]) continue;
        const cible = m[2];
        if (cible.startsWith(".")) {
          const abs = path.resolve(path.dirname(f), cible);
          if (/\/server\//.test(`${rel(abs)}.ts`)) {
            if (!/^\s*["']use server["']/.test(contenuCible(abs))) violations.push(`${rel(f)} -> ${cible}`);
          }
        } else if (/^@\/features\/[^/]+\/server\//.test(cible)) {
          const abs = path.resolve(SRC, cible.replace(/^@\//, ""));
          if (!/^\s*["']use server["']/.test(contenuCible(abs))) violations.push(`${rel(f)} -> ${cible}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("le domaine pur (features/*/domain) ne dépend ni de la base ni de next ni du serveur", () => {
    const violations: string[] = [];
    for (const f of tous.map(rel).filter((r) => /^src\/features\/[^/]+\/domain\//.test(r))) {
      const src = fs.readFileSync(path.resolve(SRC, "..", f), "utf8");
      if (IMPORT_DB.test(src) || /from\s+["']next\//.test(src) || /from\s+["'][^"']*\/server\//.test(src)) {
        violations.push(f);
      }
    }
    expect(violations).toEqual([]);
  });
});
