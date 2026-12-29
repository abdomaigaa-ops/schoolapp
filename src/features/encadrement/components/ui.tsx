import type { ReactNode } from "react";
import { EspacePied } from "@/components/espace-pied";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";

/** Pied de page unifié de l'espace enseignant (même rendu sur tous les écrans). */
export function TeacherFooter() {
  return (
    <footer className={styles.appFoot}>
      <p><EspacePied espace="enseignant" /></p>
    </footer>
  );
}

/** Pied de page de la messagerie : enseignant ou doctorant selon le chemin. */
export function MailFooter({ basePath = "/enseignant/messages" }: { basePath?: string }) {
  const espace = basePath.startsWith("/doctorant") ? "doctorant" : "enseignant";
  return (
    <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-2 text-center">
      <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
        <EspacePied espace={espace} />
      </p>
    </footer>
  );
}

export function InfoBanner({ children }: { children: ReactNode }) {
  return <p className={styles.infoBanner}>{children}</p>;
}
