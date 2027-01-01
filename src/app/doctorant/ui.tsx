import { EspacePied } from "@/components/espace-pied";
import type { ReactNode } from "react";

/** Composants d'interface partagés de l'Espace doctorant (mêmes tokens que le reste). */

export function DoctorantFooter() {
  return (
    <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
      <p className="foot-note justify-center text-[11px] text-[#5f7083]"><EspacePied espace="doctorant" /></p>
    </footer>
  );
}

const ROLES: Record<string, string> = {
  cm: "Cours magistral",
  charge_td: "Chargé de TD",
  charge_tp: "Chargé de TP",
  surveillant: "Surveillance",
};

/** Puce de rôle unique, partagée par tous les écrans de séance. */
export function RoleChip({ role, compact = false }: { role: string; compact?: boolean }) {
  const libelle = ROLES[role] ?? role;
  const court = role === "charge_tp" ? "TP" : role === "charge_td" ? "TD" : libelle;
  return (
    <span
      title={libelle}
      className="inline-flex min-h-[24px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#dfe8f7] px-2.5 py-0.5 text-[12px] font-semibold leading-none text-[#1b4a8a]"
    >
      {compact ? court : libelle}
    </span>
  );
}

export function StatutPuce({ label }: { label: string }) {
  return (
    <span className="inline-flex min-h-[24px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#edf0f5] px-2.5 py-0.5 text-[12px] font-semibold leading-none text-[#374151]">
      {label}
    </span>
  );
}

export function InfoBanner({ children }: { children: ReactNode }) {
  return (
    <p className="shrink-0 rounded-[6px] bg-[#edf0f5] px-3 py-2 text-[13px] leading-snug text-[#4b5563]">{children}</p>
  );
}

export function PageHead({ titre, sousTitre, action }: { titre: string; sousTitre?: string; action?: ReactNode }) {
  return (
    <header className="page-head flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--border)] bg-white px-4 py-2 md:px-8">
      <div className="min-w-0">
        <h1 className="page-title break-words text-[1.25rem] font-bold leading-tight text-[#16202b]">{titre}</h1>
        {sousTitre ? <p className="muted mt-0.5 text-[0.8125rem] leading-snug">{sousTitre}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function EmptyState({ titre, texte }: { titre: string; texte?: string }) {
  return (
    <div className="px-6 py-10 text-center">
      <p className="text-sm font-semibold text-[#26313d]">{titre}</p>
      {texte ? <p className="mt-1 text-sm text-[#5f7083]">{texte}</p> : null}
    </div>
  );
}

export function dateFr(iso: string): string {
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
