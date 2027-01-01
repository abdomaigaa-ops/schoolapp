import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-session";
import { getDocumentsView } from "@/features/encadrement/server/documents-service";
import { DocumentsView } from "@/features/encadrement/components/documents-view";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { TeacherAppShell } from "../../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Documents de l'encadré" };

export const dynamic = "force-dynamic";

export default async function TeacherEncadreDocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dossier?: string | string[] }>;
}) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const sp = await searchParams;
  const dossierParam = Array.isArray(sp.dossier) ? sp.dossier[0] ?? "" : sp.dossier ?? "";

  const view = await getDocumentsView(teacher.id, id, dossierParam.trim() || null);
  if (!view) {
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

  const initialDossierId = dossierParam.trim()
    ? view.dossiers.some((d) => d.id === dossierParam.trim())
      ? dossierParam.trim()
      : null
    : null;

  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <DocumentsView
        key={id}
        initialView={view}
        encadrementId={id}
        initialDossierId={initialDossierId}
      />
    </TeacherAppShell>
  );
}
