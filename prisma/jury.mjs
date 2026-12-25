/**
 * Active ou retire les décisions du jury pour un semestre.
 *   npm run jury:activer -- 2026/2027 S3
 *   npm run jury:desactiver -- 2026/2027 S3
 */
import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile(".env");
} catch {
  // Pas de fichier .env : la variable DATABASE_URL est déjà dans l'environnement.
}

const db = new PrismaClient();
const [action, annee, semestre] = process.argv.slice(2);
if ((action !== "activer" && action !== "desactiver") || !annee || !semestre) {
  console.error("Usage : node prisma/jury.mjs activer|desactiver <année> <semestre>");
  process.exit(1);
}
const actif = action === "activer";
await db.auditNote.create({
  data: {
    evaluationId: `jury:${annee}:${semestre}`,
    action: actif ? "jury_actif" : "jury_inactif",
    acteurId: "jury",
    acteurRole: "jury",
    details: `${actif ? "Activation" : "Désactivation"} des décisions du jury — ${semestre} ${annee}`,
  },
});
console.log(`Décisions du jury ${actif ? "activées" : "désactivées"} pour ${semestre} ${annee}.`);
await db.$disconnect();
