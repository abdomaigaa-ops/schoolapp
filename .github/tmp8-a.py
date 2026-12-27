from pathlib import Path

for f in ["src/features/doctorant/server/moi.ts", "src/features/surveillances/server/surveillances.ts"]:
    p = Path(f)
    p.write_text(p.read_text().replace("getCentralClient", "getLocalCentralClient"))

p = Path("src/app/api/v1/evaluations/[id]/soumission/route.ts")
s = p.read_text()
s = s.replace('import { getCentralClient } from "@/features/doctorant/server/central-client";', 'import { getLocalCentralClient } from "@/features/doctorant/server/central-client";')
s = s.replace("getCentralClient()", "getLocalCentralClient()")
p.write_text(s)

p = Path("tests/incident-service.test.ts")
s = p.read_text()
old = '''vi.mock("@/features/doctorant/server/central-client", () => ({
  getCentralClient: () => ({
    getSurveillances: m.getSurveillances,
    signalerIncident: m.signalerIncidentCentral,
  }),
}));'''
new = '''vi.mock("@/features/doctorant/server/central-client", () => {
  const client = {
    getSurveillances: m.getSurveillances,
    signalerIncident: m.signalerIncidentCentral,
  };
  return { getCentralClient: () => client, getLocalCentralClient: () => client };
});'''
if old in s:
    p.write_text(s.replace(old, new))

p = Path("tests/consultation-sans-central.test.ts")
s = p.read_text()
s = s.replace('const SRC_APP = path.resolve(process.cwd(), "src/app");', '''const SRC_APP = path.resolve(process.cwd(), "src/app");
const SRC_FEATURES = path.resolve(process.cwd(), "src/features");
const SRC_LIB = path.resolve(process.cwd(), "src/lib");''')
old = '''  it("les routes de consultation des fichiers officiels n'importent plus le relais", () => {'''
new = '''  it("src/features n'appelle plus getCentralClient (hors central-client.ts) ni le relais", () => {
    const violations: string[] = [];
    for (const fichier of fichiers(SRC_FEATURES)) {
      const relatif = path.relative(SRC_FEATURES, fichier).split(path.sep).join("/");
      if (relatif === "doctorant/server/central-client.ts") continue;
      const contenu = fs.readFileSync(fichier, "utf8");
      if (/\\bgetCentralClient\\s*\\(|@\\/lib\\/central\\/relais|\\brelayerOuErreur\\b|\\blireFichierCentral\\b/.test(contenu)) {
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
      if (/@\\/lib\\/central\\/relais|\\brelayerOuErreur\\b|\\blireFichierCentral\\b|\\bgetCentralClient\\s*\\(/.test(contenu)) {
        violations.push(relatif);
      }
    }
    expect(violations).toEqual([]);
  });

  it("les routes de consultation des fichiers officiels n'importent plus le relais", () => {'''
if old in s and "src/features n'appelle plus" not in s:
    p.write_text(s.replace(old, new))
print("patch A ok")
