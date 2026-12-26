import fs from "node:fs";
const root = process.cwd();
let count = 0;
function sub(file, pairs) {
  let s = fs.readFileSync(`${root}/${file}`, "utf8");
  for (const [oldS, newS] of pairs) {
    if (!s.includes(oldS)) throw new Error(`introuvable dans ${file}: ${oldS.slice(0, 80)}`);
    s = s.replace(oldS, newS);
    count++;
  }
  fs.writeFileSync(`${root}/${file}`, s);
  console.log("ok", file);
}

// ---------- CentralClient : options d'accueil du doctorant ----------
sub("src/features/doctorant/server/central-client.ts", [
  [`export type MetaNote = {\n  acteurId: string;\n  acteurRole: "enseignant" | "etudiant";\n  affectationId?: string | null;\n};`,
   `export type MetaNote = {\n  acteurId: string;\n  acteurRole: "enseignant" | "etudiant";\n  affectationId?: string | null;\n};\n\n/** Année et semestre d'accueil du doctorant (fournis par le central). */\nexport type OptionsAccueil = { annee: string; semestre: string };\n\n/** Table de démonstration locale (mode sans central uniquement), par matricule. */\nconst OPTIONS_DEMO_LOCAL: Record<string, OptionsAccueil> = {\n  ETU2200035: { annee: "2026/2027", semestre: "Semestre 3" },\n  ETU2200034: { annee: "2026/2027", semestre: "Semestre 5" },\n  ETU2200031: { annee: "2026/2027", semestre: "Semestre 3" },\n};`],
  [`  getAffectations(studentId: string, statut?: string | null): Promise<AffectationView[]>;`,
   `  getOptions(studentId: string): Promise<OptionsAccueil>;\n  getAffectations(studentId: string, statut?: string | null): Promise<AffectationView[]>;`],
  [`class LocalCentralClient implements CentralClient {\n  readonly mode = "local" as const;\n`,
   `class LocalCentralClient implements CentralClient {\n  readonly mode = "local" as const;\n\n  async getOptions(studentId: string): Promise<OptionsAccueil> {\n    const etu = await db.student.findUnique({\n      where: { id: studentId },\n      select: { studentNumber: true },\n    });\n    return (etu && OPTIONS_DEMO_LOCAL[etu.studentNumber]) || { annee: "2026/2027", semestre: "Semestre 1" };\n  }\n`],
  [`  async getAffectations(studentId: string, statut?: string | null) {\n    const p = new URLSearchParams();\n    if (statut) p.set("statut", statut);`,
   `  async getOptions(studentId: string) {\n    return this.requete<OptionsAccueil>("GET", \`/etudiants/\${encodeURIComponent(studentId)}/options\`);\n  }\n  async getAffectations(studentId: string, statut?: string | null) {\n    const p = new URLSearchParams();\n    if (statut) p.set("statut", statut);`],
]);

// ---------- moi.ts : options depuis CentralClient ----------
sub("src/features/doctorant/server/moi.ts", [
  [`import { getCentralClient, type EvaluationTpView, type IncidentView } from "./central-client";`,
   `import { getCentralClient, type EvaluationTpView, type IncidentView, type OptionsAccueil } from "./central-client";`],
  [`const OPTIONS_DEMO: Record<string, { annee: string; semestre: string }> = {\n  ETU2200035: { annee: "2026/2027", semestre: "Semestre 3" },\n  ETU2200034: { annee: "2026/2027", semestre: "Semestre 5" },\n  ETU2200031: { annee: "2026/2027", semestre: "Semestre 3" },\n};\n\nexport type OptionAccueil = { annee: string; semestre: string };`,
   `export type OptionAccueil = OptionsAccueil;`],
  [`  const [affectations, surveillances] = await Promise.all([\n    getAffectationsMoi(student),\n    getSurveillancesMoi(student),\n  ]);\n  return {\n    type: "etudiant",\n    niveau: "doctorat",`,
   `  const [affectations, surveillances, options] = await Promise.all([\n    getAffectationsMoi(student),\n    getSurveillancesMoi(student),\n    getCentralClient().getOptions(student.id),\n  ]);\n  return {\n    type: "etudiant",\n    niveau: "doctorat",`],
  [`    options: OPTIONS_DEMO[student.studentNumber] ?? { annee: "2026/2027", semestre: "Semestre 1" },`,
   `    options,`],
]);

// ---------- Liste des feuilles doctorant : année et semestre depuis moi.options ----------
sub("src/app/doctorant/notes/page.tsx", [
  [`        <DoctorantNotesTable\n          evaluations={evaluations.map((ev) => ({`,
   `        <DoctorantNotesTable\n          options={moi.options}\n          evaluations={evaluations.map((ev) => ({`],
]);
sub("src/app/doctorant/notes/doctorant-notes.tsx", [
  [`export function DoctorantNotesTable({ evaluations }: { evaluations: DoctorantEval[] }) {`,
   `export function DoctorantNotesTable({\n  evaluations,\n  options,\n}: {\n  evaluations: DoctorantEval[];\n  options: { annee: string; semestre: string };\n}) {`],
  [`          <p className="whitespace-nowrap">Année : <strong className="font-semibold text-[#16202b]">2026/2027</strong></p>\n          <p className="whitespace-nowrap">Semestre : <strong className="font-semibold text-[#16202b]">Semestre 1</strong></p>`,
   `          <p className="whitespace-nowrap">Année : <strong className="font-semibold text-[#16202b]">{options.annee}</strong></p>\n          <p className="whitespace-nowrap">Semestre : <strong className="font-semibold text-[#16202b]">{options.semestre}</strong></p>`],
]);

// ---------- Documentation ----------
sub("docs/INTEGRATION-CENTRALE.md", [
  [`À ajouter pour supprimer les données de démonstration :\n\n- \`GET /etudiants/{id}/seances\` : séances réelles du doctorant (date, jour,\n  début, fin, salle, UE, groupe, rôle) — remplace les séances actuellement\n  reconstituées à partir des affectations.\n- \`GET /etudiants/{id}/options\` : année et semestre d'accueil (remplace la\n  table de démonstration \`OPTIONS_DEMO\`).`,
   `Branché :\n\n- \`GET /etudiants/{id}/options\` : année et semestre d'accueil (l'écran Notes\n  et le tableau de bord doctorant les affichent ; en démo, table locale\n  \`OPTIONS_DEMO_LOCAL\` dans \`central-client.ts\`).\n\nÀ ajouter pour supprimer les données de démonstration :\n\n- \`GET /etudiants/{id}/seances\` : séances réelles du doctorant (date, jour,\n  début, fin, salle, UE, groupe, rôle) — remplace les séances actuellement\n  reconstituées à partir des affectations.`],
  [`2. \`src/features/doctorant/server/moi.ts\` : \`OPTIONS_DEMO\`, séances`,
   `2. \`src/features/doctorant/server/moi.ts\` : séances`],
]);

console.log(`${count} remplacements`);
