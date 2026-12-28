import { EspacePied } from "@/components/espace-pied";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getSeanceDetailDoctorant } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../../doctorant-shell";
import { BoutonRetour } from "@/components/bouton-retour";
import { DoctorantFooter } from "../../ui";
import styles from "../../../enseignant/emploi-du-temps/teacher-edt.module.css";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ demande?: string | string[] }>;
};

export default async function DoctorantSessionDetailPage({ params, searchParams }: PageProps) {
  const student = await requireStudent();
  const { id } = await params;
  const query = await searchParams;
  const demandeParam = Array.isArray(query.demande) ? query.demande[0] : query.demande;

  const detail = await getSeanceDetailDoctorant(student, id);
  if (!detail) notFound();
  const { seance, students } = detail;

  const canReport = true;
  const today = true;

  return (
    <DoctorantAppShell student={student}>
      <section className={`page ${styles.pageWrap}`}>
        <header className={styles.detailHead}>
          <Link href="/doctorant/emploi-du-temps" className={styles.backLink}>
            ← Emploi du temps
          </Link>
          <h1 className={styles.detailTitle}>{seance.ueTitre}</h1>
          <p className={styles.detailSub}>
            {seance.ue} · {seance.roleLabel} · {seance.groupe ? `Groupe ${seance.groupe}` : ""}
          </p>
        </header>

        <div className={styles.detailScroll}>
          <ul className={styles.kvList} aria-label="Informations de la séance">
            <li className={styles.kvRow}>
              <span className={styles.kvLabel}>Jour</span>
              <span className={styles.kvValue}>{seance.jour}</span>
            </li>
            <li className={styles.kvRow}>
              <span className={styles.kvLabel}>Horaire</span>
              <span className={styles.kvValue}>{seance.debut} – {seance.fin}</span>
            </li>
            <li className={styles.kvRow}>
              <span className={styles.kvLabel}>Salle</span>
              <span className={styles.kvValue}>{seance.salle}</span>
            </li>
            {seance.groupe ? (
              <li className={styles.kvRow}>
                <span className={styles.kvLabel}>Groupe</span>
                <span className={styles.kvValue}>{seance.groupe}</span>
              </li>
            ) : null}
            <li className={styles.kvRow}>
              <span className={styles.kvLabel}>Rôle</span>
              <span className={styles.kvValue}>{seance.roleLabel}</span>
            </li>
            <li className={styles.kvRow}>
              <span className={styles.kvLabel}>Effectif</span>
              <span className={styles.kvValue}>{students.length} étudiant{students.length > 1 ? "s" : ""}</span>
            </li>
          </ul>

          {demandeParam ? (
            <p className={styles.noticeOk} role="status">
              Demande de changement envoyée à l&apos;administration (réf.&nbsp;{demandeParam}).
            </p>
          ) : null}
        </div>

        <div className={styles.actionBar}>
          {today ? (
            <>
              <Link href={`/doctorant/emploi-du-temps/${id}/appel`} className={`${styles.btn} ${styles.btnPrimary}`}>
                Faire l&apos;appel
              </Link>
              <Link
                href={`/doctorant/support-de-cours`}
                className={`${styles.btn} ${styles.btnOutline}`}
              >
                Ajouter un support de cours
              </Link>
            </>
          ) : null}

          {canReport ? (
            <Link
              href={`/doctorant/emploi-du-temps/${id}/signalement`}
              className={`${styles.btn} ${styles.btnPrimary}`}
            >
              Signaler un changement ou une absence
            </Link>
          ) : null}

          {!today && !canReport ? (
            <Link
              href={`/doctorant/support-de-cours`}
              className={`${styles.btn} ${styles.btnOutline}`}
            >
              Ajouter un support de cours
            </Link>
          ) : null}
        </div>

        <footer className={styles.footer}>
          <p><EspacePied espace="doctorant" /></p>
        </footer>
      </section>
    </DoctorantAppShell>
  );
}