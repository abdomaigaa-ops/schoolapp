import { db } from "@/lib/db";

export type EtudiantRegistre = {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
};

type EtudiantBrut = { id?: unknown; idCentral?: unknown; matricule?: unknown; nom?: unknown; prenom?: unknown };

function etudiantsDepuisJson(raw: string): EtudiantRegistre[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return (parsed as EtudiantBrut[])
    .map((e) => {
      const nomBrut = typeof e.nom === "string" ? e.nom.trim() : "";
      const morceaux = nomBrut.split(/\s+/).filter(Boolean);
      const prenomFourni = typeof e.prenom === "string" ? e.prenom.trim() : "";
      return {
        id: String(e.idCentral ?? e.id ?? e.matricule ?? ""),
        matricule: String(e.matricule ?? ""),
        nom: prenomFourni ? nomBrut : (morceaux[morceaux.length - 1] ?? nomBrut),
        prenom: prenomFourni || (morceaux.length > 1 ? morceaux.slice(0, -1).join(" ") : ""),
      };
    })
    .filter((e) => e.id !== "");
}

/**
 * Registre d'appel d'une surveillance, lu depuis les données centrales :
 * les étudiants de l'évaluation liée à l'UE de la surveillance (relation
 * EvaluationEtudiant d'abord, sinon liste JSON reçue du central). Aucune
 * évaluation de démonstration n'est utilisée en repli.
 */
export async function getEtudiantsRegistreSurveillance(args: {
  ue: string;
  groupe?: string | null;
}): Promise<EtudiantRegistre[]> {
  if (!args.ue) return [];
  const rows = await db.evaluationCentrale.findMany({
    where: {
      ue: args.ue,
      annule: false,
      ...(args.groupe ? { groupe: args.groupe } : {}),
    },
    include: {
      etudiantsInscrits: {
        // Identité seule : jamais passwordHash ni les autres colonnes de Student.
        select: {
          student: { select: { id: true, studentNumber: true, lastName: true, firstName: true } },
        },
        orderBy: [{ student: { studentNumber: "asc" } }, { id: "asc" }],
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  for (const ev of rows) {
    if (ev.etudiantsInscrits.length > 0) {
      return ev.etudiantsInscrits.map((lien) => ({
        id: lien.student.id,
        matricule: lien.student.studentNumber,
        nom: lien.student.lastName,
        prenom: lien.student.firstName,
      }));
    }
    const bruts = etudiantsDepuisJson(ev.etudiants);
    if (bruts.length > 0) return bruts;
  }
  return [];
}
