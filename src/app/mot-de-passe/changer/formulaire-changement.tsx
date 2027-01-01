"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changerMotDePasseAction, type EtatChangement } from "../actions";

const initial: EtatChangement = {};

export function FormulaireChangement() {
  const [state, formAction, pending] = useActionState(changerMotDePasseAction, initial);
  return (
    <form action={formAction} className="mt-4" noValidate>
      <div>
        <label htmlFor="nouveau" className="lg-label">
          Nouveau mot de passe
        </label>
        <input
          id="nouveau"
          name="nouveau"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          placeholder="10 caractères minimum"
          className="lg-input"
        />
      </div>
      <div className="mt-3">
        <label htmlFor="confirmation" className="lg-label">
          Confirmer le nouveau mot de passe
        </label>
        <input
          id="confirmation"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          placeholder="Répétez le nouveau mot de passe"
          className="lg-input"
        />
      </div>
      <p className="muted auth-simple-aide mt-2 text-[0.75rem]">
        Le nouveau mot de passe doit être différent du mot de passe provisoire.
      </p>
      {state.error && (
        <p role="alert" className="alert-error mt-3">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn-primary mt-3.5" disabled={pending}>
        {pending ? "Enregistrement…" : "Changer mon mot de passe"}
      </button>
      <p className="mt-3 text-center">
        <Link href="/connexion" className="text-[0.8125rem] font-medium text-[var(--brand)] hover:underline">
          Revenir à la connexion
        </Link>
      </p>
      <p className="mt-2 text-center text-[0.75rem]">
        <Link href="/mot-de-passe-oublie" className="text-[var(--brand)] hover:underline">
          Mot de passe provisoire expiré ?
        </Link>
      </p>
    </form>
  );
}
