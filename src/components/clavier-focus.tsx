"use client";

import { useEffect } from "react";

/**
 * Détecte le clavier mobile par le FOCUS d'un champ (et non par la taille de
 * la fenêtre) : un navigateur intégré iPhone ne change pas toujours le
 * viewport quand le clavier s'ouvre. Pose data-clavier="ouvert" sur la
 * coquille .phone quand un champ de saisie a le focus, l'enlève quand le
 * focus quitte tous les champs. Le CSS mobile s'appuie sur cet attribut.
 *
 * Le clavier reste ouvert quand le focus passe sur un bouton ou un lien de
 * la page : sinon la mise en page changerait entre l'appui et le relâché du
 * doigt, et le bouton « Se connecter » ne recevrait pas le clic.
 */
function estChampSaisie(cible: EventTarget | null): boolean {
  if (!(cible instanceof HTMLElement)) return false;
  if (cible instanceof HTMLTextAreaElement || cible instanceof HTMLSelectElement) return true;
  if (cible instanceof HTMLInputElement) {
    return !["checkbox", "radio", "button", "submit", "reset", "file"].includes(cible.type);
  }
  return cible.isContentEditable;
}

function estCommande(cible: EventTarget | null): boolean {
  if (!(cible instanceof HTMLElement)) return false;
  return cible.closest("button, a, label") !== null;
}

function coquille(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".phone");
}

export function ClavierFocus() {
  useEffect(() => {
    const surFocus = (e: FocusEvent) => {
      if (!estChampSaisie(e.target)) return;
      coquille()?.setAttribute("data-clavier", "ouvert");
    };
    const surBlur = (e: FocusEvent) => {
      const suivant = e.relatedTarget;
      if (estChampSaisie(suivant) || estCommande(suivant)) return;
      coquille()?.removeAttribute("data-clavier");
    };
    document.addEventListener("focusin", surFocus);
    document.addEventListener("focusout", surBlur);
    return () => {
      document.removeEventListener("focusin", surFocus);
      document.removeEventListener("focusout", surBlur);
    };
  }, []);
  return null;
}
