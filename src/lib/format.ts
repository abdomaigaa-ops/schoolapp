export const DOC_LABELS: Record<string, string> = {
  RELEVE_NOTES: "Relevé de notes",
  ATTESTATION_INSCRIPTION: "Attestation d'inscription",
  ATTESTATION_SCOLARITE: "Attestation de scolarité",
  CONVENTION_STAGE: "Convention de stage",
};

export const STATUS_LABELS: Record<string, string> = {
  EN_ATTENTE: "En attente",
  EN_COURS: "En cours",
  DISPONIBLE: "Prête",
  REFUSEE: "Refusée",
};

export const STATUS_STYLES: Record<string, string> = {
  EN_ATTENTE: "border-[#F3E0B4] bg-[#FDF0D5] text-[#7A4A00]",
  EN_COURS: "border-[#F3E0B4] bg-[#FDF0D5] text-[#7A4A00]",
  DISPONIBLE: "border-[#BFE3CC] bg-[#DDF3E4] text-[#14532D]",
  REFUSEE: "border-[#F2CDC8] bg-[#FCE8E6] text-[#9B221A]",
};

export const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

export const DAYS_SHORT = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

export function formatYearLabel(year: string): string {
  return year.replace("-", "/");
}

export function formatDate(date: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

export function formatDateTime(date: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function noteLabel(value: number | null): string {
  return value === null ? "Non publiée" : formatNombre(value, 2, ",");
}

/**
 * SEUL formateur de nombres de l'application (notes, moyennes, crédits).
 * Le séparateur décimal vient du profil : « , » pour l'université (LMD),
 * « . » pour l'école (rendu actuel inchangé).
 */
export function formatNombre(
  valeur: number,
  decimales: number,
  separateurDecimal = ".",
): string {
  const texte = valeur.toFixed(decimales);
  return separateurDecimal === "." ? texte : texte.replace(".", separateurDecimal);
}
