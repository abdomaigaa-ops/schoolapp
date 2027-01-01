import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-session";
import { getEncadrementDetail } from "@/features/encadrement/server/encadrement-service";
import { niveauAnneeCourt } from "@/features/encadrement/domain/types";
import { ReunionForm } from "@/features/encadrement/components/reunion-form";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { TeacherAppShell } from "../../../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Nouvelle réunion" };

export const dynamic = "force-dynamic";

export default async function TeacherNouvelleReunionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const detail = await getEncadrementDetail(teacher.id, id);

  if (!detail) {
    return (
      <TeacherAppShell teacher={teacher} shellClassName="support-shell">
        <section className={`page ${styles.root}`}>
          <div className={styles.errorState} role="alert">
            <strong>Cet encadré n&apos;existe plus.</strong>
            <Link href="/enseignant/encadres" className={styles.btnSecondary}>
              ‹ Mes encadrés
            </Link>
          </div>
        </section>
      </TeacherAppShell>
    );
  }

  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <ReunionForm
        encadrement={{
          id: detail.id,
          nomComplet: `${detail.encadre.prenom} ${detail.encadre.nom}`,
          niveauLabel: niveauAnneeCourt(detail.niveau, detail.annee),
        }}
        coEncadrants={detail.co_encadrants.map((c) => ({ id: c.id, nom: c.nom }))}
      />
    </TeacherAppShell>
  );
}
