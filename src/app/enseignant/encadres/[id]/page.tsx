import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-session";
import {
  getEncadrementDetail,
  listEncadrements,
} from "@/features/encadrement/server/encadrement-service";
import { EncadresView } from "@/features/encadrement/components/encadres-view";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { TeacherAppShell } from "../../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Encadré" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function TeacherEncadreDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ niveau?: string | string[]; q?: string | string[]; toast?: string | string[] }>;
}) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const sp = await searchParams;
  const niveauBrut = premier(sp.niveau).toLowerCase();
  const niveau = ["licence", "master", "doctorat"].includes(niveauBrut) ? niveauBrut : "tous";
  const q = premier(sp.q).trim().slice(0, 80);

  const [list, detail] = await Promise.all([
    listEncadrements(teacher.id, { niveau, q }),
    getEncadrementDetail(teacher.id, id),
  ]);

  if (!detail) {
    const p = new URLSearchParams();
    if (niveau !== "tous") p.set("niveau", niveau);
    if (q) p.set("q", q);
    const qs = p.toString() ? `?${p.toString()}` : "";
    return (
      <TeacherAppShell teacher={teacher} shellClassName="support-shell">
        <section className={`page ${styles.root}`}>
          <div className={styles.errorState} role="alert">
            <strong>Cet encadré n&apos;existe plus.</strong>
            <Link href={`/enseignant/encadres${qs}`} className={styles.btnSecondary}>
              ‹ Mes encadrés
            </Link>
          </div>
        </section>
      </TeacherAppShell>
    );
  }

  const toastInvitation =
    premier(sp.toast) === "invitation"
      ? `Invitation envoyée à ${detail.encadre.prenom} ${detail.encadre.nom}`
      : null;

  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <EncadresView
        initialList={list}
        initialSelected={detail}
        initialNiveau={niveau}
        initialQ={q}
        mode="detail"
        toastInvitation={toastInvitation}
      />
    </TeacherAppShell>
  );
}
