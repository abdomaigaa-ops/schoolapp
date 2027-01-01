/**
 * Code de feuille de notes : `<UE sans tirets>-<TYPE>-<AAAA><S..>`.
 * L'année et le semestre viennent des données centrales ; sans eux, le code
 * reste déterministe, sans année ni semestre inventés.
 */
export function codeFeuilleEvaluation(args: {
  ue: string;
  type?: string | null;
  annee?: string | null;
  semestre?: string | null;
}): string {
  const ue = (args.ue ?? "").replace(/-/g, "");
  const type = (args.type ?? "").trim().toUpperCase();
  const annee = ((args.annee ?? "").match(/\d{4}/) ?? [""])[0];
  const semestre = (args.semestre ?? "").trim().toUpperCase().replace(/^S/, "");
  const periode = `${annee}${semestre ? `S${semestre}` : ""}`;
  return [ue, type, periode].filter(Boolean).join("-");
}
