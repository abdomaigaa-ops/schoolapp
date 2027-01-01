"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

type Props = {
  /** Écran parent logique. Un lien direct mène donc toujours au bon endroit. */
  href: string;
  /** Nom de l'écran parent, pour le libellé accessible. */
  parent?: string;
  /** Demande confirmation si une saisie n'est pas enregistrée. */
  garde?: boolean;
  /** Action de retour personnalisée (ex. enregistrer un brouillon avant de partir). */
  onBack?: () => void;
};

export const texteConfirmationRetour = "Des modifications ne sont pas enregistrées. Quitter quand même ?";

/**
 * Bouton retour unique : icône chevron gauche, dans la ligne du titre,
 * zone tactile 44 x 44 px via marges négatives, sans agrandir la ligne.
 */
export function BoutonRetour({ href, parent, garde = false, onBack }: Props) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    const saisieEnCours = garde || document.querySelector('[data-modifie="true"]') !== null;
    if (saisieEnCours && !window.confirm(texteConfirmationRetour)) {
      e.preventDefault();
      return;
    }
    if (onBack) {
      e.preventDefault();
      onBack();
    }
  }
  const ariaLabel = parent ? `Retour à ${parent}` : "Retour";
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label={ariaLabel}
      data-testid="bouton-retour"
      className="bouton-retour-icone shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b4a8a]"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 6 9 12l6 6" />
      </svg>
    </Link>
  );
}
