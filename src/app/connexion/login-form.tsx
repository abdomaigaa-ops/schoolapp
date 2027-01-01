"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { loginAction } from "@/app/actions";
import type { LoginState } from "@/lib/login-state";

const initialState: LoginState = {};

function MailIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="m4 7.5 8 5.5 8-5.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return off ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M10.6 6.3A9.6 9.6 0 0 1 12 6.2c5 0 9 5.8 9 5.8a17 17 0 0 1-2.8 3.3M6.4 8.2A16.6 16.6 0 0 0 3 12s4 5.8 9 5.8c1 0 2-.3 2.8-.7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 12s4-5.8 9-5.8S21 12 21 12s-4 5.8-9 5.8S3 12 3 12Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const identifiantRef = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const [identifiant, setIdentifiant] = useState("");
  const [motDePasse, setMotDePasse] = useState("");

  // Focus sur le 1er champ à partir de la tablette uniquement : le mobile
  // garde son rendu actuel (pas de clavier ouvert ni de contour au chargement).
  useEffect(() => {
    if (!window.matchMedia("(min-width: 768px)").matches) return;
    identifiantRef.current?.focus({ preventScroll: true });
  }, []);

  const localField = touched
    ? !identifiant.trim()
      ? "identifiant"
      : !motDePasse
        ? "motDePasse"
        : null
    : null;

  const errorField = localField ?? state.field ?? null;
  const message =
    localField === "identifiant"
      ? "Saisissez votre identifiant, votre e-mail ou votre matricule."
      : localField === "motDePasse"
        ? "Saisissez votre mot de passe."
        : state.error;

  return (
    <form action={formAction} className="mt-4" noValidate suppressHydrationWarning>
      <div>
        <label htmlFor="identifiant" className="lg-label">
          Identifiant, e-mail ou matricule
        </label>
        <div className="relative">
          <span className="field-icon">
            <MailIcon />
          </span>
          <input
            ref={identifiantRef}
            id="identifiant"
            name="identifiant"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Votre e-mail, identifiant ou matricule"
            value={identifiant}
            onChange={(e) => setIdentifiant(e.target.value)}
            aria-invalid={errorField === "identifiant"}
            aria-describedby={message ? "login-error" : undefined}
            className={`lg-input has-icon ${errorField === "identifiant" ? "is-error" : ""}`}
            suppressHydrationWarning
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="motDePasse" className="lg-label">
          Mot de passe
        </label>
        <div className="relative">
          <input
            id="motDePasse"
            name="motDePasse"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••••••"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            aria-invalid={errorField === "motDePasse"}
            aria-describedby={message ? "login-error" : undefined}
            className={`lg-input has-action ${errorField === "motDePasse" ? "is-error" : ""}`}
            suppressHydrationWarning
          />
          <button
            type="button"
            className="field-action"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={show}
          >
            <EyeIcon off={show} />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3">
        <label htmlFor="remember" className="flex items-center gap-2 text-[0.8125rem] text-[#3b4a59]">
          <input
            id="remember"
            name="remember"
            type="checkbox"
            className="h-4 w-4 rounded border-[var(--border)] accent-[var(--brand)]"
            suppressHydrationWarning
          />
          Se souvenir de moi
        </label>
        <Link
          href="/mot-de-passe-oublie"
          className="login-forgot text-[0.8125rem] font-medium text-[var(--brand)] hover:underline"
        >
          Mot de passe oublié ?
        </Link>
      </div>

      {message && (
        <p id="login-error" role="alert" className="alert-error mt-3">
          {message}
        </p>
      )}

      {!localField && state.retry && (
        <button
          type="submit"
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border)] bg-white px-4 text-sm font-semibold text-[var(--brand)]"
          disabled={pending}
        >
          Réessayer
        </button>
      )}

      <button
        type="submit"
        className="btn-primary mt-3.5"
        disabled={pending}
        onClick={() => setTouched(true)}
      >
        {pending ? "Connexion…" : "Se connecter"}
      </button>

      <p className="login-signup mt-3.5 text-center text-[0.8125rem] text-[#3b4a59]">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-[var(--brand)] hover:underline">
          Créer un compte étudiant
        </Link>
      </p>
    </form>
  );
}
