import { db } from "./db";

/** Clé de l'état du jury pour un semestre. */
function cleJury(year: string, semester: string): string {
  return `jury:${year}:${semester}`;
}

/**
 * Décisions du jury activées pour ce semestre ?
 * Tant que le jury n'a pas activé la délibération, aucune décision
 * (validé / non validé) n'est affichée.
 */
export async function estJuryActif(year: string, semester: string): Promise<boolean> {
  const derniere = await db.auditNote.findFirst({
    where: {
      evaluationId: cleJury(year, semester),
      acteurRole: "jury",
      action: { in: ["jury_actif", "jury_inactif"] },
    },
    orderBy: { creeLe: "desc" },
  });
  return derniere?.action === "jury_actif";
}

/** Le jury active ou retire l'affichage automatique des décisions. */
export async function activerJury(year: string, semester: string, actif: boolean): Promise<void> {
  await db.auditNote.create({
    data: {
      evaluationId: cleJury(year, semester),
      action: actif ? "jury_actif" : "jury_inactif",
      acteurId: "jury",
      acteurRole: "jury",
      details: `${actif ? "Activation" : "Désactivation"} des décisions du jury — ${semester} ${year}`,
    },
  });
}
