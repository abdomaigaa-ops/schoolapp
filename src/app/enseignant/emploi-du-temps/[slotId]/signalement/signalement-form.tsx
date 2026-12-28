"use client";

import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { useActionState, useState } from "react";
import { EDT_DAYS } from "@/lib/teacher-schedule";
import { signalerChangementAction, type SignalementState } from "../../actions";
import { UiSelect } from "@/components/ui-select";
import styles from "../../teacher-edt.module.css";

const TYPES = [
  { value: "REPORT", label: "Report à une autre date" },
  { value: "ANNULATION", label: "Annulation de la séance" },
  { value: "SALLE", label: "Changement de salle" },
  { value: "HORAIRE", label: "Changement d'horaire" },
  { value: "REMPLACEMENT", label: "Remplacement d'enseignant" },
];

type Props = {
  slotId: string;
  seanceLabel: string;
  defaultDay: number;
  defaultStart: string;
  defaultEnd: string;
};

export function SignalementForm({ slotId, seanceLabel, defaultDay, defaultStart, defaultEnd }: Props) {
  const [state, formAction, pending] = useActionState<SignalementState, FormData>(signalerChangementAction, {});
  const [type, setType] = useState("REPORT");

  return (
    <form action={formAction} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="slotId" value={slotId} />

      <EnTetePilote
        title="Signaler un changement"
        subtitle="Envoyé à l'administration, qui valide et informe les étudiants."
        backHref={`/enseignant/emploi-du-temps/${slotId}`}
        backParent="Détail de la séance"
      />

      <div className={styles.formBody}>
        <label className={styles.fieldLabel} htmlFor="signalement-seance">
          Séance
        </label>
        <input
          id="signalement-seance"
          type="text"
          value={seanceLabel}
          readOnly
          className={`${styles.fieldInput} ${styles.fieldReadonly}`}
        />

        <label className={styles.fieldLabel} htmlFor="signalement-type">
          Type de changement
        </label>
        <UiSelect
          id="signalement-type"
          name="type"
          value={type}
          onChange={(v) => setType(v)}
          ariaLabel="Type de changement"
          options={TYPES}
        />

        {type === "SALLE" ? (
          <>
            <label className={styles.fieldLabel} htmlFor="signalement-salle">
              Nouvelle salle
            </label>
            <input
              id="signalement-salle"
              name="proposedRoom"
              type="text"
              maxLength={60}
              required
              placeholder="Ex. Amphi B"
              aria-invalid={state.field === "salle" ? true : undefined}
              className={styles.fieldInput}
            />
          </>
        ) : null}

        {type === "REPORT" || type === "HORAIRE" ? (
          <>
            {type === "REPORT" ? (
              <>
                <label className={styles.fieldLabel} htmlFor="signalement-jour">
                  Nouveau jour
                </label>
                <UiSelect
                  id="signalement-jour"
                  name="proposedDay"
                  defaultValue={String(defaultDay)}
                  ariaLabel="Nouveau jour"
                  options={EDT_DAYS.map((day) => ({ value: String(day.day), label: day.long }))}
                />
              </>
            ) : null}

            <div className={styles.fieldRow}>
              <div className={styles.fieldCol}>
                <label className={styles.fieldLabel} htmlFor="signalement-debut">
                  Heure de début
                </label>
                <input
                  id="signalement-debut"
                  name="proposedStart"
                  type="time"
                  required
                  defaultValue={defaultStart}
                  aria-invalid={state.field === "creneau" ? true : undefined}
                  className={styles.fieldInput}
                />
              </div>
              <div className={styles.fieldCol}>
                <label className={styles.fieldLabel} htmlFor="signalement-fin">
                  Heure de fin
                </label>
                <input
                  id="signalement-fin"
                  name="proposedEnd"
                  type="time"
                  required
                  defaultValue={defaultEnd}
                  aria-invalid={state.field === "creneau" ? true : undefined}
                  className={styles.fieldInput}
                />
              </div>
            </div>
          </>
        ) : null}

        {type === "ANNULATION" ? (
          <>
            <label className={styles.fieldLabel} htmlFor="signalement-rattrapage">
              Rattrapage (facultatif)
            </label>
            <input
              id="signalement-rattrapage"
              name="makeupInfo"
              type="text"
              maxLength={160}
              placeholder="Ex. Séance à rattraper, ou samedi 9 janvier à 10:00"
              className={styles.fieldInput}
            />
          </>
        ) : null}

        <label className={styles.fieldLabel} htmlFor="signalement-motif">
          Motif
        </label>
        <textarea
          id="signalement-motif"
          name="motif"
          maxLength={500}
          placeholder="Précisez le motif du changement ou de l'absence."
          aria-invalid={state.field === "motif" ? true : undefined}
          className={styles.fieldTextarea}
        />

        {state.error ? (
          <p className={styles.noticeError} role="alert">
            {state.error}
          </p>
        ) : null}
      </div>

      <div className={styles.actionBar}>
        <button type="submit" disabled={pending} className={`${styles.btn} ${styles.btnPrimary}`}>
          {pending ? "Envoi…" : "Envoyer la demande"}
        </button>
        <Link href={`/enseignant/emploi-du-temps/${slotId}`} className={`${styles.btn} ${styles.btnOutline}`}>
          Annuler
        </Link>
      </div>
    </form>
  );
}
