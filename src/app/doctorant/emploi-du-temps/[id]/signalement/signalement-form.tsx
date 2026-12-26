"use client";

import { EspacePied } from "@/components/espace-pied";

import { useActionState } from "react";
import Link from "next/link";
import { signalerChangementDoctorantAction, type SignalementState } from "../../actions";
import styles from "../../../../enseignant/emploi-du-temps/teacher-edt.module.css";

export function SignalementForm({ seanceId }: { seanceId: string }) {
  const [state, formAction, pending] = useActionState<SignalementState, FormData>(signalerChangementDoctorantAction, {});

  return (
    <section className={`page ${styles.pageWrap}`}>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <input type="hidden" name="seanceId" value={seanceId} />
        <header className={styles.detailHead}>
          <Link href={`/doctorant/emploi-du-temps/${seanceId}`} className={styles.backLink}>
            ← Détail de la séance
          </Link>
          <h1 className={styles.detailTitle}>Signaler un changement ou une absence</h1>
        </header>

        <div className={styles.detailScroll}>
          {state.error ? (
            <p className={styles.noticeCancel} role="alert">{state.error}</p>
          ) : null}

          <div className="px-4 py-3 space-y-3">
            <div>
              <label className="block text-sm font-semibold text-[#16202b] mb-1">Type</label>
              <select name="type" className="w-full border border-[var(--border)] rounded px-2 py-2 text-sm">
                <option value="">Choisir…</option>
                <option value="REPORT">Report</option>
                <option value="ANNULATION">Annulation</option>
                <option value="SALLE">Changement de salle</option>
                <option value="HORAIRE">Changement d&apos;horaire</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#16202b] mb-1">Motif</label>
              <textarea name="motif" rows={3} className="w-full border border-[var(--border)] rounded px-2 py-2 text-sm" placeholder="Motif du changement" />
            </div>
          </div>
        </div>

        <div className={styles.actionBar}>
          <button type="submit" disabled={pending} className={`${styles.btn} ${styles.btnPrimary}`}>
            {pending ? "Envoi…" : "Envoyer la demande"}
          </button>
        </div>

        <footer className={styles.footer}>
          <p><EspacePied espace="doctorant" /></p>
        </footer>
      </form>
    </section>
  );
}