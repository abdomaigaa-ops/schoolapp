import type { ReactNode } from "react";
import { formatDateHeure, resteCampagne } from "../domain/format";
import { EnTetePilote } from "@/components/en-tete-pilote";

type Props = {
  titre?: string;
  statut: "ouvert" | "valide" | "cloture";
  ouvertureLe: string;
  clotureLe: string;
  maintenant: Date;
  /** Contenu affiché à droite quand la campagne est ouverte (ex. bouton Valider). */
  action?: ReactNode;
};

const VERT = "#166534";
const GRIS = "#6B7280";

/**
 * En-tête fixe : titre, sous-titre, période et état.
 * La date limite figure dans le pied de page ou le corps (campagne ouverte ou clôturée).
 * Elle n'est répétée dans le sous-titre que lorsque le classement est validé.
 */
export function EnTete({ statut, ouvertureLe, clotureLe, maintenant, titre, action }: Props) {
  const reste = resteCampagne(clotureLe, maintenant, statut === "valide");
  const sousTitre =
    statut === "valide"
      ? `Date limite : ${formatDateHeure(clotureLe)}`
      : `Classement · ${reste.texte}`;

  const droite =
    statut === "ouvert" ? (
      action ?? (
        <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold" style={{ color: VERT }}>
          <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
            <circle cx="4" cy="4" r="4" fill="currentColor" />
          </svg>
          Ouvert
        </span>
      )
    ) : statut === "valide" ? (
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold" style={{ color: VERT }}>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 10.5 L8 14.5 L16 5.5" />
        </svg>
        Validé
      </span>
    ) : (
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold" style={{ color: GRIS }}>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="8.5" width="12" height="8.5" rx="1.5" />
          <path d="M7 8.5V6.5a3 3 0 0 1 6 0v2" />
        </svg>
        Inactif
      </span>
    );

  return (
    <EnTetePilote
      title={titre ?? "Choix de filière"}
      subtitle={sousTitre}
      backHref="/tableau-de-bord"
      backParent="Tableau de bord"
      right={droite}
    />
  );
}
