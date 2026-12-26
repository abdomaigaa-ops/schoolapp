"use client";

import { useBrand } from "@/components/brand-provider";

/**
 * Texte de pied de page d'un espace (« Espace étudiant », etc.).
 * Le libellé complet vient de la configuration centrale (champ « espaces »),
 * avec repli sur le nom de l'application et le libellé par défaut.
 */
export function EspacePied({ espace }: { espace: "etudiant" | "enseignant" | "doctorant" }) {
  const brand = useBrand();
  return <>{brand.espaces[espace]}</>;
}
