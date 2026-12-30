import { inscriptionsEtudiant } from "./matieres";

/**
 * Année et semestre courants de l'étudiant, lus sur son inscription
 * annuelle centrale la plus récente. Aucune valeur inventée : sans
 * inscription, les deux champs valent "".
 */
export async function periodeCouranteEtudiant(
  studentId: string,
): Promise<{ year: string; semester: string }> {
  const inscriptions = await inscriptionsEtudiant(studentId);
  const courante = inscriptions[0];
  if (!courante) return { year: "", semester: "" };
  return {
    year: courante.anneeCode,
    semester: courante.semestres[0]?.code ?? "",
  };
}
