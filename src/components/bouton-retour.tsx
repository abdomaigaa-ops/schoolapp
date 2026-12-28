"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

type Props = {
  href: string;
  parent?: string;
  garde?: boolean;
};

export const texteConfirmationRetour = "Des modifications ne sont pas enregistrées. Quitter quand même ?";

export function BoutonRetour({ href, parent, garde = false }: Props) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    const saisieEnCours = garde || document.querySelector('[data-modifie="true"]') !== null;
    if (saisieEnCours && !window.confirm(texteConfirmationRetour)) e.preventDefault();
  }
  const ariaLabel = parent ? `Retour à ${parent}` : "Retour";
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label={ariaLabel}
      data-testid="bouton-retour"
      className="inline-flex items-center justify-center rounded-lg p-[13px] -m-[13px] text-[#1b4a8a] hover:bg-[#eef2f7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b4a8a] shrink-0"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 6 9 12l6 6" />
      </svg>
    </Link>
  );
}
