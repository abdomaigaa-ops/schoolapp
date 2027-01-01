"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { badgeUnread } from "@/features/encadrement/domain/types";
import type { EntreeMenu } from "@/features/doctorant/domain/capacites";
import {
  IconeAnnonces,
  IconeEmploiDuTemps,
  IconeEncadres,
  IconeEnseignements,
  IconeMessagerie,
  IconeNotes,
  IconeProfil,
  IconeSupportDeCours,
  IconeSurveillance,
  IconeTableauDeBord,
} from "@/features/tiroir/icones";
import { logoutAction } from "@/app/actions";

const ICONES: Record<EntreeMenu["icone"], ComponentType<{ size?: number }>> = {
  tableau: IconeTableauDeBord,
  profil: IconeProfil,
  enseignements: IconeEnseignements,
  "emploi-du-temps": IconeEmploiDuTemps,
  notes: IconeNotes,
  support: IconeSupportDeCours,
  surveillances: IconeSurveillance,
  encadres: IconeEncadres,
  messagerie: IconeMessagerie,
  annonces: IconeAnnonces,
};

function estActif(pathname: string, href: string): boolean {
  return href === "/doctorant" ? pathname === "/doctorant" : pathname === href || pathname.startsWith(`${href}/`);
}

export function DoctorantSidebarNav({ entrees, msgUnread = 0 }: { entrees: EntreeMenu[]; msgUnread?: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation doctorant"
      className="nav-list-nav zone-defile relative z-10 flex min-h-0 flex-1 flex-col px-3 py-4"
      style={{ overflowY: "auto", overscrollBehavior: "contain" }}
    >
      <ul className="flex w-full flex-col gap-1">
        {entrees.map((lien) => {
          const actif = estActif(pathname, lien.href);
          const Icone = ICONES[lien.icone];
          const estMessagerie = lien.badge === "messages";
          return (
            <li key={lien.href}>
              <Link
                href={lien.href}
                title={lien.label}
                aria-current={actif ? "page" : undefined}
                aria-label={
                  estMessagerie && msgUnread > 0
                    ? `Messagerie, ${msgUnread} message${msgUnread > 1 ? "s" : ""} non lu${msgUnread > 1 ? "s" : ""}`
                    : undefined
                }
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-white hover:bg-white/10 ${
                  actif ? "bg-white/15 font-semibold" : "font-medium"
                }`}
              >
                <span className="nav-icone inline-flex shrink-0" aria-hidden="true">
                  <Icone size={22} />
                </span>
                <span className="min-w-0 flex-1 truncate">{lien.label}</span>
                {estMessagerie && msgUnread > 0 && (
                  <span
                    aria-hidden="true"
                    className="ml-2 inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-[18px]"
                    style={{ backgroundColor: "#ffffff", color: "var(--brand)" }}
                  >
                    {badgeUnread(msgUnread)}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function DoctorantMobileLinks({ entrees, msgUnread = 0 }: { entrees: EntreeMenu[]; msgUnread?: number }) {
  const pathname = usePathname();
  return (
    <ul className="flex w-full flex-col justify-evenly" style={{ flex: "1 0 auto" }}>
      {entrees.map((lien) => {
        const actif = estActif(pathname, lien.href);
        const Icone = ICONES[lien.icone];
        const estMessagerie = lien.badge === "messages";
        return (
          <li key={lien.href}>
            <Link
              href={lien.href}
              aria-current={actif ? "page" : undefined}
              aria-label={
                estMessagerie && msgUnread > 0
                  ? `Messagerie, ${msgUnread} message${msgUnread > 1 ? "s" : ""} non lu${msgUnread > 1 ? "s" : ""}`
                  : undefined
              }
              className={`tiroir-item flex items-center gap-3.5 rounded-[10px] px-3 text-[15px] text-white ${
                actif ? "bg-[rgba(255,255,255,0.14)] font-semibold" : "font-medium"
              }`}
            >
              <span className="nav-icone inline-flex shrink-0" aria-hidden="true">
                <Icone size={22} />
              </span>
              <span className="min-w-0 flex-1 truncate">{lien.label}</span>
              {estMessagerie && msgUnread > 0 && (
                <span
                  aria-hidden="true"
                  className="ml-2 inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-[18px]"
                  style={{ backgroundColor: "#ffffff", color: "var(--brand)" }}
                >
                  {badgeUnread(msgUnread)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Menu de l'avatar : profil et déconnexion uniquement (aucun sélecteur d'espace). */
export function DoctorantAvatarMenu({
  initials,
  fullName,
  matricule,
}: {
  initials: string;
  fullName: string;
  matricule: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menu de ${fullName}`}
        title={fullName}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[13px] font-bold leading-none whitespace-nowrap text-[var(--brand)] ring-2 ring-white/30"
      >
        {initials}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-lg border border-[#dde1e8] bg-white py-1 shadow-lg"
        >
          <div className="border-b border-[#dde1e8] px-3 py-2">
            <p className="truncate text-sm font-semibold text-[#111827]">{fullName}</p>
            <p className="text-xs text-[#4b5563]">{matricule}</p>
          </div>
          <Link
            href="/doctorant/profil"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-3 py-2.5 text-sm text-[#111827] hover:bg-[#edf0f5]"
          >
            Mon profil
          </Link>
          <form action={logoutAction} suppressHydrationWarning>
            <button
              type="submit"
              role="menuitem"
              className="block w-full px-3 py-2.5 text-left text-sm text-[#111827] hover:bg-[#edf0f5]"
            >
              Déconnexion
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
