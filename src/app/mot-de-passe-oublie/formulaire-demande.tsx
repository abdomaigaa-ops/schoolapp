"use client";

import Link from "next/link";
import { useActionState } from "react";
import { demanderReinitialisationAction, type EtatDemande } from "@/app/mot-de-passe/actions";

const initial: EtatDemande = {};

export function FormulaireDemande() {
  const [state, formAction, pending] = useActionState(demanderReinitialisationAction, initial);
  return (
    <form action={formAction} className="mt-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="nom" className="lg-label">
            Nom
          </label>
          <input id="nom" name="nom" type="text" autoComplete="family-name" required className="lg-input" />
        </div>
        <div>
          <label htmlFor="prenom" className="lg-label">
            Prénom
          </label>
          <input id="prenom" name="prenom" type="text" autoComplete="given-name" required className="lg-input" />
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor="identifiant" className="lg-label">
          Identifiant ou matricule
        </label>
        <input
          id="identifiant"
          name="identifiant"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          required
          className="lg-input"
        />
      </div>
      <div className="mt-3">
        <label htmlFor="emailAcademique" className="lg-label">
          E-mail académique
        </label>
        <input
          id="emailAcademique"
          name="emailAcademique"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          className="lg-input"
        />
      </div>
      <div className="mt-3">
        <label htmlFor="emailPersonnel" className="lg-label">
          E-mail personnel
        </label>
        <input
          id="emailPersonnel"
          name="emailPersonnel"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          className="lg-input"
        />
      </div>
      <p className="muted auth-simple-aide mt-2 text-[0.75rem]">
        Jamais votre ancien mot de passe. Si votre demande est acceptée, le nouveau mot de passe
        provisoire est envoyé uniquement à l&apos;e-mail personnel enregistré à votre inscription.
      </p>

      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={state.ok ? "mt-3 text-[0.8125rem] text-[#1B4B89]" : "alert-error mt-3"}
        >
          {state.message}
        </p>
      )}

      <button type="submit" className="btn-primary mt-3.5" disabled={pending}>
        {pending ? "Envoi…" : "Envoyer la demande"}
      </button>

      <Link
        href="/connexion"
        className="mt-3 flex items-center justify-center text-[0.8125rem] font-medium text-[var(--brand)] hover:underline"
      >
        Retour à la connexion
      </Link>
    </form>
  );
}
