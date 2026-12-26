import fs from "node:fs";
const root = process.cwd();
let count = 0;
function sub(file, pairs) {
  let s = fs.readFileSync(`${root}/${file}`, "utf8");
  for (const [oldS, newS, all] of pairs) {
    if (!s.includes(oldS)) throw new Error(`introuvable dans ${file}: ${oldS.slice(0, 80)}`);
    s = all ? s.split(oldS).join(newS) : s.replace(oldS, newS);
    count++;
  }
  fs.writeFileSync(`${root}/${file}`, s);
  console.log("ok", file);
}

// ---------- Routes PDF / fichiers : relais central ----------
sub("src/app/api/documents/[id]/pdf/route.ts", [
  [`import { getBrand } from "@/lib/brand";`, `import { getBrand } from "@/lib/brand";\nimport { modeCentral } from "@/lib/central/config";\nimport { relayerOuErreur } from "@/lib/central/relais";`],
  [`  const { id } = await params;\n  const request = await db.documentRequest.findUnique({ where: { id } });`,
   `  const { id } = await params;\n  if (modeCentral() === "http") {\n    const reponse = await relayerOuErreur(\`/etudiants/\${encodeURIComponent(studentId)}/documents/\${encodeURIComponent(id)}/pdf\`);\n    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });\n  }\n  const request = await db.documentRequest.findUnique({ where: { id } });`],
]);

sub("src/app/api/convocations/[id]/pdf/route.ts", [
  [`import { getBrand } from "@/lib/brand";`, `import { getBrand } from "@/lib/brand";\nimport { modeCentral } from "@/lib/central/config";\nimport { relayerOuErreur } from "@/lib/central/relais";`],
  [`  const { id } = await params;\n  const conv = await db.convocation.findUnique({ where: { id } });`,
   `  const { id } = await params;\n  if (modeCentral() === "http") {\n    const reponse = await relayerOuErreur(\`/convocations/\${encodeURIComponent(id)}/pdf\`);\n    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });\n  }\n  const conv = await db.convocation.findUnique({ where: { id } });`],
]);

sub("src/app/api/sanctions/[id]/pdf/route.ts", [
  [`import { getBrand } from "@/lib/brand";`, `import { getBrand } from "@/lib/brand";\nimport { modeCentral } from "@/lib/central/config";\nimport { relayerOuErreur } from "@/lib/central/relais";`],
  [`  const { id } = await params;\n  const sanction = await db.sanction.findUnique({ where: { id } });`,
   `  const { id } = await params;\n  if (modeCentral() === "http") {\n    const reponse = await relayerOuErreur(\`/sanctions/\${encodeURIComponent(id)}/pdf\`);\n    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });\n  }\n  const sanction = await db.sanction.findUnique({ where: { id } });`],
]);

sub("src/app/api/annonces/[id]/pdf/route.ts", [
  [`import { getBrand } from "@/lib/brand";`, `import { getBrand } from "@/lib/brand";\nimport { modeCentral } from "@/lib/central/config";\nimport { relayerOuErreur } from "@/lib/central/relais";`],
  [`  const ann = await db.announcement.findUnique({ where: { id } });`,
   `  if (modeCentral() === "http") {\n    const reponse = await relayerOuErreur(\`/annonces/\${encodeURIComponent(id)}/pdf\`);\n    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });\n  }\n  const ann = await db.announcement.findUnique({ where: { id } });`],
]);

sub("src/app/api/v1/fichiers/[id]/contenu/route.ts", [
  [`import { db } from "@/lib/db";`, `import { db } from "@/lib/db";\nimport { modeCentral } from "@/lib/central/config";\nimport { relayerOuErreur } from "@/lib/central/relais";`],
  [`    const { id } = await params;\n    const fichier = await db.fichierMessage.findUnique({ where: { id } });`,
   `    const { id } = await params;\n    if (modeCentral() === "http") {\n      const inline = request.url.includes("inline=1");\n      const reponse = await relayerOuErreur(\n        \`/fichiers/\${encodeURIComponent(id)}/contenu\`,\n        inline ? { inline: "1" } : undefined,\n      );\n      return reponse ?? Response.json({ erreur: { code: "FICHIER_INTROUVABLE", message: "Ce fichier n'existe plus." } }, { status: 404 });\n    }\n    const fichier = await db.fichierMessage.findUnique({ where: { id } });`],
]);

// ---------- Feuille de notes doctorant : retour, message de succes stable, confirmation de transmission ----------
sub("src/app/doctorant/notes/doctorant-note-sheet.tsx", [
  [`import { enregistrerNotesAction, soumettreNotesAction } from "../actions";`,
   `import { enregistrerNotesAction, soumettreNotesAction } from "../actions";\nimport Link from "next/link";\nimport styles from "../../enseignant/emploi-du-temps/teacher-edt.module.css";`],
  [`  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);`,
   `  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);\n  const [transmitOpen, setTransmitOpen] = useState(false);\n  const formRef = useRef<HTMLFormElement | null>(null);\n  const transmitBtnRef = useRef<HTMLButtonElement | null>(null);\n  const transmitDialogRef = useRef<HTMLDivElement | null>(null);`],
  [`    const open = importOpen || confirmReplaceOpen;\n    if (!open) return;\n    const dialog = importOpen ? importDialogRef.current : confirmDialogRef.current;`,
   `    const open = importOpen || confirmReplaceOpen || transmitOpen;\n    if (!open) return;\n    const dialog = importOpen ? importDialogRef.current : confirmReplaceOpen ? confirmDialogRef.current : transmitDialogRef.current;`],
  [`      if (e.key === "Escape") {\n        if (importOpen) closeImport();\n        else setConfirmReplaceOpen(false);\n        return;\n      }`,
   `      if (e.key === "Escape") {\n        if (importOpen) closeImport();\n        else if (transmitOpen) setTransmitOpen(false);\n        else setConfirmReplaceOpen(false);\n        return;\n      }`],
  [`  }, [importOpen, confirmReplaceOpen]);`, `  }, [importOpen, confirmReplaceOpen, transmitOpen]);`],
  [`  const missing = ev.etudiants.filter((s) => grades[s.id].trim() === "");`,
   `  const successMessage = ok\n    ? "Notes enregistrées et transmises à l'administration."\n    : soumis\n      ? "Notes transmises. Saisie verrouillée, en attente de validation."\n      : null;\n  const missing = ev.etudiants.filter((s) => grades[s.id].trim() === "");`],
  [`          <div className="min-w-0">\n            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">\n              Aperçu d&apos;une feuille de notes\n            </h1>`,
   `          <div className="min-w-0">\n            <Link href="/doctorant/notes" className={styles.backLink}>\n              ← Mes feuilles de notes\n            </Link>\n            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">\n              Aperçu d&apos;une feuille de notes\n            </h1>`],
  [`      {ok ? (\n        <p role="status" className="mx-4 mt-3 rounded-[6px] bg-[#dfe8f7] px-4 py-2.5 text-sm font-medium text-[#1b4a8a] sm:mx-6">\n          Notes enregistrées et transmises à l&apos;administration.\n        </p>\n      ) : null}\n      {soumis ? (\n        <p role="status" className="mx-4 mt-3 rounded-[6px] bg-[#dfe8f7] px-4 py-2.5 text-sm font-medium text-[#1b4a8a] sm:mx-6">\n          Notes transmises. Saisie verrouillée.\n        </p>\n      ) : null}\n      {erreur ? (`, `      {erreur ? (`],
  [`      <form action={enregistrerNotesAction.bind(null, ev.id)} className="flex flex-1 min-h-0 flex-col">`,
   `      <form ref={formRef} action={enregistrerNotesAction.bind(null, ev.id)} className="flex flex-1 min-h-0 flex-col">`],
  [`              {importedMessage && (\n                <div className="mb-1 flex w-full max-w-[520px] items-center gap-2 rounded-lg bg-[#1e293b] px-3 py-1.5 text-white shadow">\n                  <span className="text-green-400">✓</span>\n                  <p className="text-[12px] font-semibold leading-snug">{importedMessage}</p>\n                </div>\n              )}`,
   `              {(importedMessage ?? successMessage) && (\n                <div className="mb-1 flex w-full max-w-[520px] items-center gap-2 rounded-lg bg-[#1e293b] px-3 py-1.5 text-white shadow">\n                  <span className="text-green-400">✓</span>\n                  <p className="text-[12px] font-semibold leading-snug">{importedMessage ?? successMessage}</p>\n                </div>\n              )}`],
  [`              <button\n                type="submit"\n                formAction={soumettreNotesAction.bind(null, ev.id)}\n                disabled={locked || missing.length > 0 || invalid.length > 0 || !savedDraft}`,
   `              <button\n                ref={transmitBtnRef}\n                type="submit"\n                formAction={soumettreNotesAction.bind(null, ev.id)}\n                onClick={(e) => {\n                  if (!transmitOpen) {\n                    e.preventDefault();\n                    setTransmitOpen(true);\n                  }\n                }}\n                disabled={locked || missing.length > 0 || invalid.length > 0 || !savedDraft}`],
  [`      {/* Replace confirmation modal */}`,
   `      {/* Confirmation de transmission : même fenêtre que la feuille de notes enseignant */}\n      {transmitOpen && (\n        <div\n          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"\n          role="dialog"\n          aria-modal="true"\n        >\n          <div ref={transmitDialogRef} className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">\n            <h2 className="text-lg font-bold text-[#1c3552]">Transmettre les notes ?</h2>\n            <p className="mt-1 text-sm text-[#68798b]">\n              {ev.ue.replace(/-/g, "")} · {ev.ueTitre} · {ev.etudiants.length} étudiants\n            </p>\n            <p className="mt-3 text-sm text-[#26313d]">\n              Après transmission, la saisie est verrouillée. La plateforme valide\n              les notes, puis les publie. Les étudiants ne voient rien avant la\n              publication.\n            </p>\n            <div className="mt-4 grid grid-cols-2 gap-3">\n              <button\n                type="button"\n                onClick={() => setTransmitOpen(false)}\n                className="min-h-11 rounded-lg border border-[var(--border)] bg-white px-3 text-sm font-semibold text-[#1c3552]"\n              >\n                Annuler\n              </button>\n              <button\n                type="button"\n                onClick={() => {\n                  setTransmitOpen(false);\n                  formRef.current?.requestSubmit(transmitBtnRef.current ?? undefined);\n                }}\n                className="min-h-11 rounded-lg bg-[#1c3552] px-3 text-sm font-semibold text-white"\n              >\n                Transmettre\n              </button>\n            </div>\n          </div>\n        </div>\n      )}\n\n      {/* Replace confirmation modal */}`],
]);

// ---------- Feuille de notes enseignant : lien retour ----------
const tns = fs.readFileSync(`${root}/src/app/enseignant/notes/teacher-note-sheet.tsx`, "utf8");
if (!/from "\.\.\/emploi-du-temps\/teacher-edt\.module\.css"/.test(tns)) {
  sub("src/app/enseignant/notes/teacher-note-sheet.tsx", [
    [`import { EspacePied } from "@/components/espace-pied";`, `import { EspacePied } from "@/components/espace-pied";\nimport Link from "next/link";\nimport styles from "../emploi-du-temps/teacher-edt.module.css";`],
  ]);
}
sub("src/app/enseignant/notes/teacher-note-sheet.tsx", [
  [`          <div className="min-w-0">\n            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">\n              Feuille de notes\n            </h1>`,
   `          <div className="min-w-0">\n            <Link href="/enseignant/notes" className={styles.backLink}>\n              ← Mes feuilles de notes\n            </Link>\n            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">\n              Feuille de notes\n            </h1>`],
]);

// ---------- Documentation : état du branchement ----------
sub("docs/INTEGRATION-CENTRALE.md", [
  [`| Pieds de page des trois espaces | \`src/components/espace-pied.tsx\` | \`brand.espaces\` (défauts) | \`GET /configuration\` → \`espaces\` |`,
   `| Pieds de page des trois espaces | \`src/components/espace-pied.tsx\` | \`brand.espaces\` (défauts) | \`GET /configuration\` → \`espaces\` |\n| PDF et fichiers officiels (relevé, attestation, convocation, sanction, annonce, pièce jointe) | \`src/lib/central/relais.ts\` + routes \`api/documents/[id]/pdf\`, \`api/convocations/[id]/pdf\`, \`api/sanctions/[id]/pdf\`, \`api/annonces/[id]/pdf\`, \`api/v1/fichiers/[id]/contenu\` | génération locale \`pdf-lib\` / stockage local | Relais du contenu central ou redirection vers son stockage |`],
  [`- PDF et fichiers officiels (relevés, attestations, convocations, sanctions,\n  annonces, supports) : voir §5.5.`,
   `- PDF et fichiers officiels : **relais branché** (§5.5). En mode \`http\`, le\n  web contrôle la session puis relaie le contenu central sans le modifier ;\n  en mode démo, il génère encore les PDF localement.`],
]);

console.log(`${count} remplacements`);
