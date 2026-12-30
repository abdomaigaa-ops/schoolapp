import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Étape 8 : la consultation ne doit plus appeler le système central.
 * Une page ou une route de consultation qui importe le relais ou le client
 * central fait échouer ce test. Seules les routes d'écriture listées sont
 * tolérées (elles ne servent pas de fichier en consultation).
 */
const SRC_APP = path.resolve(process.cwd(), "src/app");
const SRC_FEATURES = path.resolve(process.cwd(), "src/features");
const SRC_LIB = path.resolve(process.cwd(), "src/lib");

const ECRITURES_AUTORISEES = new Set([
  "api/v1/evaluations/[id]/soumission/route.ts",
]);

const INTERDITS = [
  /from\s+["']@\/lib\/central\/relais["']/,
  /\brelayerOuErreur\b/,
  /\blireFichierCentral\b/,
  /from\s+["']@\/features\/doctorant\/server\/central-client["']/,
  /\bgetCentralClient\s*\(/,
];

function fichiers(dir: string): string[] {
  const out: string[] = [];
  for (const entree of fs.readdirSync(dir, { withFileTypes: true })) {
    const complet = path.join(dir, entree.name);
    if (entree.isDirectory()) out.push(...fichiers(complet));
    else if (/\.(ts|tsx)$/.test(entree.name)) out.push(complet);
  }
  return out;
}

describe("consultation sans appel au central", () => {
  it("aucune page ni route de consultation n'appelle le central", () => {
    const violations: string[] = [];
    for (const fichier of fichiers(SRC_APP)) {
      const relatif = path.relative(SRC_APP, fichier).split(path.sep).join("/");
      if (ECRITURES_AUTORISEES.has(relatif)) continue;
      const contenu = fs.readFileSync(fichier, "utf8");
      if (INTERDITS.some((motif) => motif.test(contenu))) violations.push(relatif);
    }
    expect(violations).toEqual([]);
  });

  it("src/features n'appelle plus getCentralClient (hors central-client.ts) ni le relais", () => {
    const violations: string[] = [];
    for (const fichier of fichiers(SRC_FEATURES)) {
      const relatif = path.relative(SRC_FEATURES, fichier).split(path.sep).join("/");
      if (relatif === "doctorant/server/central-client.ts") continue;
      const contenu = fs.readFileSync(fichier, "utf8");
      if (/\bgetCentralClient\s*\(|@\/lib\/central\/relais|\brelayerOuErreur\b|\blireFichierCentral\b/.test(contenu)) {
        violations.push(relatif);
      }
    }
    expect(violations).toEqual([]);
  });

  it("src/lib n'appelle plus le relais (hors relais.ts)", () => {
    const violations: string[] = [];
    for (const fichier of fichiers(SRC_LIB)) {
      const relatif = path.relative(SRC_LIB, fichier).split(path.sep).join("/");
      if (relatif === "central/relais.ts") continue;
      const contenu = fs.readFileSync(fichier, "utf8");
      if (/@\/lib\/central\/relais|\brelayerOuErreur\b|\blireFichierCentral\b|\bgetCentralClient\s*\(/.test(contenu)) {
        violations.push(relatif);
      }
    }
    expect(violations).toEqual([]);
  });

  it("les écrans lisent la base web locale : pas d'adaptateur HTTP ni de configuration centrale directe", () => {
    const adapter = fs.readFileSync(path.join(SRC_LIB, "adapter.ts"), "utf8");
    expect(adapter).not.toMatch(/httpAdapter|modeCentral|adapter-http/);
    expect(adapter).toContain("export const adapter: UniversityAdapter = localAdapter;");
    const brand = fs.readFileSync(path.join(SRC_LIB, "brand.ts"), "utf8");
    expect(brand).not.toMatch(/getConfigurationCentrale|modeCentral|central\/configuration/);
    expect(brand).toContain("lireConfigurationLocale");
  });

  it("aucun fichier de production n'utilise HttpCentralClient ou adapter-http", () => {
    const violations: string[] = [];
    for (const dossier of [SRC_APP, SRC_FEATURES, SRC_LIB]) {
      for (const fichier of fichiers(dossier)) {
        const relatif = path.relative(path.resolve(process.cwd(), "src"), fichier).split(path.sep).join("/");
        if (relatif === "features/doctorant/server/central-client.ts") continue;
        if (relatif === "lib/adapter-http.ts") continue;
        const contenu = fs.readFileSync(fichier, "utf8");
        if (/\bHttpCentralClient\b|@\/lib\/adapter-http|from\s+["']\.\/adapter-http["']/.test(contenu)) {
          violations.push(relatif);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("les routes de consultation des fichiers officiels n'importent plus le relais", () => {
    const routes = [
      "api/documents/[id]/pdf/route.ts",
      "api/convocations/[id]/pdf/route.ts",
      "api/sanctions/[id]/pdf/route.ts",
      "api/annonces/[id]/pdf/route.ts",
      "api/etudiant/support-de-cours/fichiers/[fileId]/download/route.ts",
      "api/enseignant/support-de-cours/fichiers/[fileId]/download/route.ts",
      "api/doctorant/support-de-cours/fichiers/[fileId]/download/route.ts",
      "api/v1/fichiers/[id]/contenu/route.ts",
      "api/v1/documents-officiels/[docId]/versions/[n]/fichier/route.ts",
    ];
    for (const route of routes) {
      const contenu = fs.readFileSync(path.join(SRC_APP, route), "utf8");
      expect(contenu, route).toMatch(/servirCopieLocale|DocumentOfficiel|getFichierMessage/);
      expect(contenu, route).not.toMatch(/relayerOuErreur|lireFichierCentral|central-client/);
    }
  });
});
