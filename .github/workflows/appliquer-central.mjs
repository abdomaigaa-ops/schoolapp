import fs from "node:fs";

function patch(file, pairs) {
  let s = fs.readFileSync(file, "utf8");
  for (const [oldS, newS] of pairs) {
    if (!s.includes(oldS)) throw new Error(`introuvable dans ${file}: ${oldS.slice(0, 80)}`);
    s = s.replace(oldS, newS);
  }
  fs.writeFileSync(file, s);
  console.log("ok", file);
}

// ---------- adaptateur étudiant : commutateur local/http ----------
patch("src/lib/adapter.ts", [
  [`import { db } from "./db";`, `import { db } from "./db";\nimport { modeCentral } from "./central/config";\nimport { httpAdapter } from "./adapter-http";`],
  [`/**\n * Pour brancher la PGU plus tard :\n *\n * const pguAdapter: UniversityAdapter = { ...fetch(...) }\n * export const adapter = process.env.PGU_API_URL ? pguAdapter : localAdapter;\n */\nexport const adapter: UniversityAdapter = localAdapter;`,
   `/**\n * Choix de la source :\n * - CENTRAL_CLIENT=http → adaptateur HTTP central (src/lib/adapter-http.ts) ;\n * - sinon → base locale de démonstration.\n * Les écrans ne changent pas : ils consomment toujours UniversityAdapter.\n */\nexport const adapter: UniversityAdapter = modeCentral() === "http" ? httpAdapter : localAdapter;`],
]);

// ---------- marque : configuration centrale + libellés des espaces ----------
patch("src/lib/brand.ts", [
  [`import { cached } from "./cache";\nimport { parseProfil, type ProfilEtablissement } from "./vocabulaire";`,
   `import { cached } from "./cache";\nimport { parseProfil, type ProfilEtablissement } from "./vocabulaire";\nimport { modeCentral } from "./central/config";\nimport { getConfigurationCentrale } from "./central/configuration";`],
  [`  legalLine: string;\n  contactScolarite: { email: string; phone: string };`,
   `  legalLine: string;\n  contactScolarite: { email: string; phone: string };\n  /** Libellés de pied de page des trois espaces, fournis par le système central. */\n  espaces: { etudiant: string; enseignant: string; doctorant: string };`],
  [`  contactScolarite: { email: "scolarite@ecole.example", phone: "" },\n  extra: {},\n};`,
   `  contactScolarite: { email: "scolarite@ecole.example", phone: "" },\n  espaces: {\n    etudiant: "U-Connect · Espace étudiant",\n    enseignant: "U-Connect · Espace professionnel enseignant",\n    doctorant: "U-Connect · Espace doctorant",\n  },\n  extra: {},\n};`],
  [`  const contact = (cfg.contactScolarite ?? {}) as Record<string, unknown>;\n  const email = cleanString(contact.email, 120, DEFAULT_BRAND.contactScolarite.email);\n\n  return {\n    profilEtablissement: parseProfil(\n      cfg.profilEtablissement ?? process.env.PROFIL_ETABLISSEMENT,\n    ),\n    appName: cleanString(cfg.appName, MAX_NAME, DEFAULT_BRAND.appName),`,
   `  const contact = (cfg.contactScolarite ?? {}) as Record<string, unknown>;\n  const email = cleanString(contact.email, 120, DEFAULT_BRAND.contactScolarite.email);\n  const appName = cleanString(cfg.appName, MAX_NAME, DEFAULT_BRAND.appName);\n  const extraRaw = (cfg.extra && typeof cfg.extra === "object" ? cfg.extra : {}) as Record<string, unknown>;\n  const libellesRaw = (extraRaw.libelles && typeof extraRaw.libelles === "object" ? extraRaw.libelles : {}) as Record<string, unknown>;\n  const espacesCfg = (cfg.espaces ?? libellesRaw.espaces ?? {}) as Record<string, unknown>;\n  const libelleEspace = (valeur: unknown, defaut: string) => cleanString(valeur, 160, defaut);\n\n  return {\n    profilEtablissement: parseProfil(\n      cfg.profilEtablissement ?? process.env.PROFIL_ETABLISSEMENT,\n    ),\n    appName,`],
  [`    contactScolarite: {\n      email: EMAIL_RE.test(email) ? email : DEFAULT_BRAND.contactScolarite.email,\n      phone: cleanString(contact.phone, 40, ""),\n    },\n    // Les couleurs éventuellement fournies sont ignorées, jamais appliquées.`,
   `    contactScolarite: {\n      email: EMAIL_RE.test(email) ? email : DEFAULT_BRAND.contactScolarite.email,\n      phone: cleanString(contact.phone, 40, ""),\n    },\n    espaces: {\n      etudiant: libelleEspace(espacesCfg.etudiant, \`\${appName} · Espace étudiant\`),\n      enseignant: libelleEspace(espacesCfg.enseignant, \`\${appName} · Espace professionnel enseignant\`),\n      doctorant: libelleEspace(espacesCfg.doctorant, \`\${appName} · Espace doctorant\`),\n    },\n    // Les couleurs éventuellement fournies sont ignorées, jamais appliquées.`],
  [`function loadBrandFromEnv(): Brand {\n  const rawJson = process.env.BRAND_CONFIG_JSON;\n  if (!rawJson) {\n    // Sans JSON de marque, le profil peut venir de la seule variable\n    // PROFIL_ETABLISSEMENT (démonstration et hébergements simples).\n    if (process.env.PROFIL_ETABLISSEMENT) {\n      return validateBrand({ profilEtablissement: process.env.PROFIL_ETABLISSEMENT });\n    }\n    return DEFAULT_BRAND;\n  }\n  try {\n    return validateBrand(JSON.parse(rawJson));\n  } catch {\n    return DEFAULT_BRAND;\n  }\n}`,
   `async function loadBrand(): Promise<Brand> {\n  // 1. Système central (mode CENTRAL_CLIENT=http) : GET /configuration.\n  if (modeCentral() === "http") {\n    const doc = await getConfigurationCentrale();\n    if (doc) return validateBrand(doc);\n  }\n  // 2. Repli local : BRAND_CONFIG_JSON, puis PROFIL_ETABLISSEMENT, puis défauts de démonstration.\n  const rawJson = process.env.BRAND_CONFIG_JSON;\n  if (!rawJson) {\n    if (process.env.PROFIL_ETABLISSEMENT) {\n      return validateBrand({ profilEtablissement: process.env.PROFIL_ETABLISSEMENT });\n    }\n    return DEFAULT_BRAND;\n  }\n  try {\n    return validateBrand(JSON.parse(rawJson));\n  } catch {\n    return DEFAULT_BRAND;\n  }\n}`],
  [` * Configuration de la marque, mise en cache serveur (3 minutes).\n * Aucun appel réseau : la source actuelle est l'environnement du serveur.\n */\nexport function getBrand(): Promise<Brand> {\n  return cached("brand", 3 * 60_000, async () => loadBrandFromEnv());\n}`,
   ` * Configuration de la marque, mise en cache serveur (3 minutes).\n * Source : GET /configuration du système central en mode http ; sinon\n * BRAND_CONFIG_JSON / PROFIL_ETABLISSEMENT / valeurs de démonstration.\n */\nexport function getBrand(): Promise<Brand> {\n  return cached("brand", 3 * 60_000, loadBrand);\n}`],
]);

// ---------- client central : configuration commune et clé de service ----------
patch("src/features/doctorant/server/central-client.ts", [
  [`import type { AffectationView, SurveillanceView } from "../domain/capacites";`,
   `import type { AffectationView, SurveillanceView } from "../domain/capacites";\nimport { getConfigCentrale } from "@/lib/central/config";`],
  [`  private base: string;\n  private timeoutMs: number;\n\n  constructor(base = process.env.CENTRAL_API_URL ?? "", timeoutMs = Number(process.env.CENTRAL_TIMEOUT_MS ?? "8000")) {\n    this.base = base.replace(/\\/$/, "");\n    this.timeoutMs = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8000;\n  }`,
   `  private base: string;\n  private timeoutMs: number;\n  private apiKey: string;\n\n  constructor(\n    base = getConfigCentrale().baseUrl,\n    timeoutMs = getConfigCentrale().timeoutMs,\n    apiKey = getConfigCentrale().apiKey,\n  ) {\n    this.base = base.replace(/\\/+$/, "");\n    this.timeoutMs = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8000;\n    this.apiKey = apiKey;\n  }`],
  [`        headers: corps !== undefined ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },`,
   `        headers: {\n          Accept: "application/json",\n          ...(corps !== undefined ? { "Content-Type": "application/json" } : {}),\n          ...(this.apiKey ? { Authorization: \`Bearer \${this.apiKey}\` } : {}),\n        },`],
]);

// ---------- .env.example : variables du central ----------
{
  let s = fs.readFileSync(".env.example", "utf8");
  if (!s.includes("CENTRAL_CLIENT")) {
    s += "\n# ---------------------------------------------------------------------------\n# Système central (logiciel de gestion)\n# ---------------------------------------------------------------------------\n# Mode des données :\n#   - absent ou « local » : base SQLite de démonstration (Prisma), aucun appel réseau ;\n#   - « http » : l'application lit le système central via son API HTTP\n#     (adaptateur étudiant, configuration/marque, espace doctorant).\n# CENTRAL_CLIENT=local\n# CENTRAL_API_URL=http://127.0.0.1:5080/api\n# Clé de service envoyée en « Authorization: Bearer … » (jamais dans le dépôt).\n# CENTRAL_API_KEY=\n# Délai maximal d'une requête centrale en millisecondes (défaut 8000).\n# CENTRAL_TIMEOUT_MS=8000\n";
    fs.writeFileSync(".env.example", s);
  }
  console.log("ok .env.example");
}

// ---------- pieds de page : libellé de l'espace fourni par le central ----------
function addImport(s) {
  const line = `import { EspacePied } from "@/components/espace-pied";\n`;
  if (s.includes(`from "@/components/espace-pied"`)) return s;
  if (s.startsWith(`"use client";`)) return s.replace(`"use client";\n`, `"use client";\n\n${line}`);
  return line + s;
}

const libelles = [
  ["U-Connect · Espace professionnel enseignant", `<EspacePied espace="enseignant" />`],
  ["U-Connect · Espace doctorant", `<EspacePied espace="doctorant" />`],
  ["U-Connect · Espace étudiant", `<EspacePied espace="etudiant" />`],
];

const fichiersJsx = [
  "src/app/(app)/emploi-du-temps/[slotId]/page.tsx",
  "src/app/doctorant/notes/doctorant-note-sheet.tsx",
  "src/app/doctorant/notes/doctorant-notes.tsx",
  "src/app/doctorant/emploi-du-temps/[id]/page.tsx",
  "src/app/doctorant/emploi-du-temps/[id]/signalement/signalement-form.tsx",
  "src/app/doctorant/emploi-du-temps/[id]/appel/appel-view.tsx",
  "src/app/doctorant/ui.tsx",
  "src/app/enseignant/page.tsx",
  "src/app/enseignant/notes/teacher-note-sheet.tsx",
  "src/app/enseignant/notes/teacher-notes.tsx",
  "src/app/enseignant/emploi-du-temps/[slotId]/page.tsx",
  "src/app/enseignant/emploi-du-temps/[slotId]/signalement/page.tsx",
  "src/app/enseignant/emploi-du-temps/[slotId]/appel/appel-view.tsx",
  "src/app/enseignant/enseignements/teacher-tables.tsx",
  "src/app/enseignant/surveillances/page.tsx",
  "src/app/enseignant/surveillances/[id]/page.tsx",
  "src/app/enseignant/surveillances/[id]/appel/page.tsx",
  "src/app/enseignant/surveillances/[id]/incident/page.tsx",
  "src/app/enseignant/support-de-cours/page.tsx",
  "src/features/encadrement/components/documents-view.tsx",
  "src/features/encadrement/components/ui.tsx",
];

for (const f of fichiersJsx) {
  let s = fs.readFileSync(f, "utf8");
  let n = 0;
  for (const [ancien, nouveau] of libelles) {
    while (s.includes(ancien)) { s = s.replace(ancien, nouveau); n++; }
  }
  if (n === 0) throw new Error(`aucun libellé dans ${f}`);
  s = addImport(s);
  fs.writeFileSync(f, s);
  console.log(`ok ${f} (${n})`);
}

{
  const f = "src/features/encadrement/components/ui.tsx";
  let s = fs.readFileSync(f, "utf8");
  const ancien = `  const espace = basePath.startsWith("/doctorant") ? "Espace doctorant" : "Espace professionnel enseignant";\n  return (\n    <footer className={styles.appFoot}>\n      <p>U-Connect · {espace}</p>\n    </footer>\n  );`;
  const nouveau = `  return (\n    <footer className={styles.appFoot}>\n      <p>\n        <EspacePied espace={basePath.startsWith("/doctorant") ? "doctorant" : "enseignant"} />\n      </p>\n    </footer>\n  );`;
  if (!s.includes(ancien)) throw new Error("ui.tsx MailFooter introuvable");
  fs.writeFileSync(f, s.replace(ancien, nouveau));
  console.log("ok ui.tsx MailFooter");
}

{
  const f = "src/features/support-cours/components/course-view.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes(`  footerText = "U-Connect · Espace professionnel enseignant",`)) throw new Error("course-view defaut introuvable");
  s = s.replace(`  footerText = "U-Connect · Espace professionnel enseignant",`, `  footerText,`);
  if (!s.includes(`{footerText}`)) throw new Error("course-view rendu introuvable");
  s = s.replace(`{footerText}`, `{footerText ?? <EspacePied espace="enseignant" />}`);
  fs.writeFileSync(f, addImport(s));
  console.log("ok course-view.tsx");
}

const pagesFooterText = [
  ["src/app/(app)/emploi-du-temps/page.tsx", "U-Connect · Espace étudiant", "etudiant"],
  ["src/app/(app)/support-de-cours/[courseId]/page.tsx", "U-Connect · Espace étudiant", "etudiant"],
  ["src/app/doctorant/emploi-du-temps/page.tsx", "U-Connect · Espace doctorant", "doctorant"],
  ["src/app/doctorant/support-de-cours/[courseId]/page.tsx", "U-Connect · Espace doctorant", "doctorant"],
  ["src/app/enseignant/emploi-du-temps/page.tsx", "U-Connect · Espace professionnel enseignant", "enseignant"],
];
for (const [f, libelle, espace] of pagesFooterText) {
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes(`footerText="${libelle}"`)) throw new Error(`footerText introuvable dans ${f}`);
  s = s.replace(`footerText="${libelle}"`, `footerText={brand.espaces.${espace}}`);
  if (!s.includes(`from "@/lib/brand"`)) s = `import { getBrand } from "@/lib/brand";\n` + s;
  if (!s.includes("const brand = await getBrand();")) {
    const idx = s.indexOf("  return (");
    if (idx < 0) throw new Error(`return introuvable dans ${f}`);
    s = s.slice(0, idx) + "  const brand = await getBrand();\n\n" + s.slice(idx);
  }
  fs.writeFileSync(f, s);
  console.log(`ok ${f}`);
}
