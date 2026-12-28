"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

type Props = {
  /** Écran parent logique. Un lien direct mène donc toujours au bon endroit. */
  href: string;
  /** Demande confirmation si une saisie n'est pas enregistrée. */
  garde?: boolean;
};

export const texteConfirmationRetour = "Des modifications ne sont pas enregistrées. Quitter quand même ?";

/**
 * Bouton retour unique des trois espaces : haut à gauche sous l'en-tête,
 * 44 x 44 px minimum, icône + libellé « Retour », lien clavier et lecteur d'écran.
 */
export function BoutonRetour({ href, garde = false }: Props) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    const saisieEnCours = garde || document.querySelector('[data-modifie="true"]') !== null;
    if (saisieEnCours && !window.confirm(texteConfirmationRetour)) e.preventDefault();
  }
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label="Retour"
      data-testid="bouton-retour"
      className="inline-flex h-11 min-h-[44px] w-auto min-w-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-[#1b4a8a] hover:bg-[#eef2f7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b4a8a]"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 6 9 12l6 6" />
      </svg>
      <span>Retour</span>
    </Link>
  );
}
