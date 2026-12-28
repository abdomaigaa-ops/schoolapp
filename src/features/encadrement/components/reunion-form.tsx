"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { api } from "../api/client";
import { aujourdhuiIso, formatDateCourte } from "../domain/format";
import {
  ORDRE_DU_JOUR_MAX,
  estHeureValide,
  validateReunion,
  type ReunionChamps,
} from "../domain/validation";
import { IconBack } from "./icons";
import { DateField, LieuField, TimeField } from "./reunion-pickers";
import { OfflineBanner, TeacherFooter } from "./ui";

type Conflit = {
  type?: string;
  message?: string;
  date?: string;
  debut?: string;
  fin?: string;
  libelle?: string;
  salle?: string;
};

function nouvelIdentifiant(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ReunionForm({
  encadrement,
  coEncadrants = [],
}: {
  encadrement: { id: string; nomComplet: string; niveauLabel: string };
  coEncadrants?: { id: string; nom: string }[];
}) {
  const [participants, setParticipants] = useState<string[]>(() => coEncadrants.map((c) => c.id));
  const basculerParticipant = (id: string) => {
    setParticipants((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const router = useRouter();
  const [date, setDate] = useState("");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");
  const [lieu, setLieu] = useState("");
  const [ordreDuJour, setOrdreDuJour] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof ReunionChamps, string>>>({});
  const [conflict, setConflict] = useState<Conflit | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [minDate, setMinDate] = useState("");
  const [salles, setSalles] = useState<
    { libelle: string; type: "salle" | "visio"; disponible: boolean }[]
  >([]);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const idemRef = useRef<{ signature: string; key: string } | null>(null);
  const backHref = `/enseignant/encadres/${encodeURIComponent(encadrement.id)}`;

  useEffect(() => {
    setMinDate(aujourdhuiIso());
  }, []);

  // Suggestions de salles libres sur le créneau choisi.
  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !estHeureValide(debut) || !estHeureValide(fin) || fin <= debut) {
      setSalles([]);
      return;
    }
    let annule = false;
    const timer = setTimeout(async () => {
      const res = await api.salles(date, debut, fin);
      if (annule) return;
      if (res.ok) setSalles(res.data.donnees);
      else setSalles([]);
    }, 250);
    return () => {
      annule = true;
      clearTimeout(timer);
    };
  }, [date, debut, fin]);

  const dirty = useMemo(
    () => Boolean(date || debut || fin || lieu || ordreDuJour),
    [date, debut, fin, lieu, ordreDuJour],
  );

  // Quitter la page avec une saisie en cours demande confirmation.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const sallesLibres = salles.filter((s) => s.disponible && s.type === "salle").map((s) => s.libelle);
  const hintLieu =
    sallesLibres.length > 4
      ? `${sallesLibres.length} salles libres sur ce créneau.`
      : sallesLibres.length > 0
        ? `Salles libres sur ce créneau : ${sallesLibres.join(", ")}.`
        : "Indiquez une salle ou une visioconférence.";

  const clearError = (champ: keyof ReunionChamps) => {
    setErrors((prev) => {
      if (!prev[champ]) return prev;
      const next = { ...prev };
      delete next[champ];
      return next;
    });
    setConflict(null);
    setServerError(null);
  };

  const annuler = () => {
    if (dirty) setConfirmLeave(true);
    else router.push(backHref);
  };

  const soumettre = async (event: React.FormEvent) => {
    event.preventDefault();
    setConflict(null);
    setServerError(null);
    const champs: ReunionChamps = { date, debut, fin, lieu, ordreDuJour };
    const validation = validateReunion(champs, new Date());
    if (!validation.ok) {
      setErrors(validation.erreurs);
      return;
    }
    setErrors({});
    setSending(true);

    const signature = JSON.stringify(champs);
    if (!idemRef.current || idemRef.current.signature !== signature) {
      idemRef.current = { signature, key: nouvelIdentifiant() };
    }

    const res = await api.creerReunion(
      encadrement.id,
      {
        date: validation.value.date,
        debut: validation.value.debut,
        fin: validation.value.fin,
        lieu: validation.value.lieuLibelle,
        ordre_du_jour: validation.value.ordreDuJour,
        participants,
      },
      idemRef.current.key,
    );
    setSending(false);

    if (res.ok) {
      router.push(`${backHref}?toast=invitation`);
      return;
    }
    if (res.status === 409 && res.code === "CONFLIT_HORAIRE") {
      const c = res.details?.conflit as Conflit | undefined;
      setConflict(c && c.message ? c : { message: res.message });
      return;
    }
    if (res.status === 422 && res.details?.champs) {
      setErrors(res.details.champs as Partial<Record<keyof ReunionChamps, string>>);
      return;
    }
    if (res.status === 401) {
      setServerError("Session expirée. Reconnectez-vous pour continuer.");
      return;
    }
    setServerError(res.message);
  };

  return (
    <section className={`page ${styles.root}`}>
      <OfflineBanner />

      <header className={styles.s3Header}>
        <Link
          href={backHref}
          className={styles.s2BackBtn}
          aria-label="Retour à l'espace d'encadrement"
          onClick={(event) => {
            if (dirty) {
              event.preventDefault();
              setConfirmLeave(true);
            }
          }}
        >
          <IconBack size={22} />
        </Link>
        <div className={styles.s3HeaderMain}>
          <h1 className={styles.s3Title}>Planifier une réunion</h1>
          <p className={styles.s3Subtitle}>
            {encadrement.nomComplet} · {encadrement.niveauLabel}
          </p>
        </div>
      </header>

      <div className={styles.s3Scroll}>
        <div className={styles.s3Inner}>
          <form id="reunion-form" className={styles.s3Form} onSubmit={(e) => void soumettre(e)} noValidate>
            {conflict && (
              <div className={styles.conflictBanner} role="alert">
                <span aria-hidden="true" style={{ fontWeight: 700 }}>
                  !
                </span>
                <div>
                  <strong>Conflit d&apos;horaire.</strong> {conflict.message}
                  {conflict.date && conflict.debut && conflict.fin && (
                    <span style={{ display: "block", marginTop: 4 }}>
                      Créneau en conflit : {formatDateCourte(conflict.date)} · {conflict.debut}–{conflict.fin}
                      {conflict.libelle ? ` · ${conflict.libelle}` : ""}
                      {conflict.salle ? ` · ${conflict.salle}` : ""}
                    </span>
                  )}
                </div>
              </div>
            )}

            {serverError && (
              <div className={styles.conflictBanner} role="alert">
                <span>{serverError}</span>
              </div>
            )}

            <div className={styles.s3WhenRow}>
              <div className={styles.s3Field}>
                <label className={styles.s3Label} htmlFor="reunion-date">
                  Date
                </label>
                <DateField
                  id="reunion-date"
                  value={date}
                  minDate={minDate}
                  onChange={(valeur) => {
                    setDate(valeur);
                    clearError("date");
                  }}
                  error={errors.date}
                  errorId="reunion-date-err"
                  required
                />
                {errors.date && (
                  <p id="reunion-date-err" className={styles.errorText}>
                    {errors.date}
                  </p>
                )}
              </div>

              <div className={styles.s3TimeRow}>
                <div className={styles.s3Field}>
                  <label className={styles.s3Label} htmlFor="reunion-debut">
                    Début
                  </label>
                  <TimeField
                    id="reunion-debut"
                    label="Début"
                    value={debut}
                    onChange={(valeur) => {
                      setDebut(valeur);
                      clearError("debut");
                      clearError("fin");
                    }}
                    error={errors.debut}
                    errorId="reunion-debut-err"
                    required
                  />
                  {errors.debut && (
                    <p id="reunion-debut-err" className={styles.errorText}>
                      {errors.debut}
                    </p>
                  )}
                </div>
                <div className={styles.s3Field}>
                  <label className={styles.s3Label} htmlFor="reunion-fin">
                    Fin
                  </label>
                  <TimeField
                    id="reunion-fin"
                    label="Fin"
                    value={fin}
                    onChange={(valeur) => {
                      setFin(valeur);
                      clearError("fin");
                    }}
                    error={errors.fin}
                    errorId="reunion-fin-err"
                    required
                  />
                  {errors.fin && (
                    <p id="reunion-fin-err" className={styles.errorText}>
                      {errors.fin}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.s3Field}>
              <label className={styles.s3Label} htmlFor="reunion-lieu">
                Lieu
              </label>
              <LieuField
                id="reunion-lieu"
                value={lieu}
                onChange={(valeur) => {
                  setLieu(valeur);
                  clearError("lieu");
                }}
                salles={salles}
                hint={hintLieu}
                hintId="reunion-lieu-hint"
                error={errors.lieu}
                errorId="reunion-lieu-err"
                required
              />
              {errors.lieu && (
                <p id="reunion-lieu-err" className={styles.errorText}>
                  {errors.lieu}
                </p>
              )}
            </div>

            <div className={styles.s3Field}>
              <span className={styles.s3Label} id="reunion-participants-label">
                Participants
              </span>
              <div
                role="group"
                aria-labelledby="reunion-participants-label"
                className="flex flex-wrap gap-2"
              >
                <span className={`${styles.chip} ${styles.chipActive}`} aria-disabled="true">
                  {encadrement.nomComplet} (encadré)
                </span>
                {coEncadrants.map((c) => {
                  const actif = participants.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={actif}
                      className={`${styles.chip} ${actif ? styles.chipActive : ""}`}
                      onClick={() => basculerParticipant(c.id)}
                    >
                      {c.nom}
                    </button>
                  );
                })}
              </div>
              <p className={styles.subtitle} style={{ margin: 0 }}>
                Chaque participant reçoit l&apos;invitation. Une réunion confirmée apparaît dans l&apos;emploi du temps de chaque participant qui l&apos;accepte.
              </p>
            </div>

            <div className={styles.s3Field}>
              <div className={styles.s3LabelRow}>
                <label className={styles.s3Label} htmlFor="reunion-odj">
                  Ordre du jour
                </label>
                <span
                  id="reunion-odj-counter"
                  className={`${styles.counter} ${ordreDuJour.length >= ORDRE_DU_JOUR_MAX ? styles.counterError : ""}`}
                >
                  {ordreDuJour.length} / 1 000
                </span>
              </div>
              <textarea
                id="reunion-odj"
                className={`${styles.textarea} ${errors.ordreDuJour ? styles.inputError : ""}`}
                value={ordreDuJour}
                maxLength={ORDRE_DU_JOUR_MAX}
                onChange={(event) => {
                  setOrdreDuJour(event.target.value);
                  clearError("ordreDuJour");
                }}
                aria-invalid={Boolean(errors.ordreDuJour)}
                aria-describedby={errors.ordreDuJour ? "reunion-odj-err" : "reunion-odj-counter"}
                placeholder="Points à aborder pendant la réunion"
              />
              {errors.ordreDuJour && (
                <p id="reunion-odj-err" className={styles.errorText}>
                  {errors.ordreDuJour}
                </p>
              )}
            </div>
          </form>
        </div>
      </div>

      <div className={`${styles.actionBar} ${styles.s3ActionBar}`}>
        <button type="submit" form="reunion-form" className={styles.btnPrimary} disabled={sending}>
          {sending ? "Envoi…" : "Envoyer l'invitation"}
        </button>
        <button type="button" className={styles.btnSecondary} onClick={annuler} disabled={sending}>
          Annuler
        </button>
      </div>

      <TeacherFooter />

      {confirmLeave && (
        <div className={styles.modalBackdrop} role="presentation" onClick={() => setConfirmLeave(false)}>
          <div
            className={styles.modalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reunion-leave-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHead}>
              <h2 id="reunion-leave-title" className={styles.modalTitle}>
                Abandonner la saisie ?
              </h2>
            </div>
            <div className={styles.modalBody}>
              <p className={styles.subtitle} style={{ margin: 0 }}>
                Les informations saisies ne seront pas enregistrées.
              </p>
            </div>
            <div className={styles.modalFoot}>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => router.push(backHref)}
              >
                Quitter sans enregistrer
              </button>
              <button type="button" className={styles.btnSecondary} onClick={() => setConfirmLeave(false)}>
                Continuer la saisie
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
