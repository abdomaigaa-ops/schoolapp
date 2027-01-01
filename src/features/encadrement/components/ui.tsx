"use client";

import { EspacePied } from "@/components/espace-pied";

import { useEffect, useState, type ReactNode } from "react";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";

/** Composants d'interface partagés par tous les écrans d'encadrement. */

export function AvatarInitiales({
  initiales,
  small = false,
  white = false,
}: {
  initiales: string;
  small?: boolean;
  white?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.avatar} ${small ? styles.avatarSm : ""} ${white ? styles.avatarWhite : ""}`}
    >
      {initiales}
    </span>
  );
}

export function LevelTag({ children }: { children: ReactNode }) {
  return <span className={styles.levelTag}>{children}</span>;
}

export function StatusChip({
  children,
  tone = "default",
}: {
  children: ReactNode;
  tone?: "default" | "neutral" | "warn" | "ok";
}) {
  const toneClass =
    tone === "neutral"
      ? styles.statusChipNeutral
      : tone === "warn"
        ? styles.statusChipWarn
        : tone === "ok"
          ? styles.statusChipOk
          : "";
  return <span className={`${styles.statusChip} ${toneClass}`}>{children}</span>;
}

export function InfoBanner({ children }: { children: ReactNode }) {
  return <p className={styles.infoBanner}>{children}</p>;
}

/** Pied de page unifié de l'espace enseignant (même rendu sur tous les écrans). */
export function TeacherFooter() {
  return (
    <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
      <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
        <EspacePied espace="enseignant" />
      </p>
    </footer>
  );
}

/** Pied de page de la messagerie : enseignant ou doctorant selon le chemin. */
export function MailFooter({ basePath = "/enseignant/messages" }: { basePath?: string }) {
  const espace = basePath.startsWith("/doctorant") ? "doctorant" : "enseignant";
  return (
    <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
      <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
        <EspacePied espace={espace} />
      </p>
    </footer>
  );
}

export function ErrorState({
  message,
  onRetry,
  action,
}: {
  message: string;
  onRetry?: () => void;
  action?: ReactNode;
}) {
  return (
    <div className={styles.errorState} role="alert">
      <strong>Une erreur est survenue</strong>
      <span>{message}</span>
      {onRetry && (
        <button type="button" className={styles.retryBtn} onClick={onRetry}>
          Réessayer
        </button>
      )}
      {action}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.emptyState}>
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Toast({
  message,
  actionLabel,
  onAction,
  onClose,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}) {
  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <span>{message}</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
        {actionLabel && onAction && (
          <button type="button" className={styles.toastBtn} onClick={onAction}>
            {actionLabel}
          </button>
        )}
        <button type="button" className={styles.toastClose} onClick={onClose} aria-label="Fermer">
          ×
        </button>
      </span>
    </div>
  );
}

/** Détection hors connexion (bandeau discret). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <p className={styles.offlineBanner} role="status">
      Vous êtes hors connexion.
    </p>
  );
}

/** Heure courante côté client uniquement (évite tout écart d'hydratation). */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function SkeletonLines({ count = 3, height = 14 }: { count?: number; height?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} className={styles.skeleton} style={{ height, width: i % 2 === 0 ? "100%" : "72%" }} />
      ))}
    </div>
  );
}

export function buttonFocusProps() {
  return {};
}
