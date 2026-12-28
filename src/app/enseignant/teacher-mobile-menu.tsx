"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { BrandLogo } from "@/components/brand-logo";
import { useBrand } from "@/components/brand-provider";
import { IconeDeconnexion } from "@/features/tiroir/icones";
import {
  IconeAnnonces,
  IconeTableauDeBord,
  IconeProfil,
  IconeEnseignements,
  IconeEmploiDuTemps,
  IconeNotes,
  IconeSupportDeCours,
  IconeSurveillance,
  IconeEncadres,
  IconeMessagerie,
} from "@/features/tiroir/icones";
import { logoutTeacherAction } from "./actions";
import { badgeUnread } from "@/features/encadrement/domain/types";
import { useTeacherMsgUnread } from "./teacher-unread";

const liens: { href: string; label: string; Icone: ComponentType<{ size?: number }> }[] = [
  { href: "/enseignant", label: "Tableau de bord", Icone: IconeTableauDeBord },
  { href: "/enseignant/enseignements", label: "Mes enseignements", Icone: IconeEnseignements },
  { href: "/enseignant/emploi-du-temps", label: "Emploi du temps", Icone: IconeEmploiDuTemps },
  { href: "/enseignant/support-de-cours", label: "Supports de cours", Icone: IconeSupportDeCours },
  { href: "/enseignant/notes", label: "Notes et évaluations", Icone: IconeNotes },
  { href: "/enseignant/encadres", label: "Mes encadrés", Icone: IconeEncadres },
  { href: "/enseignant/messages", label: "Messagerie", Icone: IconeMessagerie },
  { href: "/enseignant/surveillances", label: "Surveillances", Icone: IconeSurveillance },
  { href: "/enseignant/annonces", label: "Annonces & avis", Icone: IconeAnnonces },
  { href: "/enseignant/profil", label: "Mon profil", Icone: IconeProfil },
];

type Props = {
  affiliationLabel?: string | null;
  msgUnread?: number;
  aSurveillances?: boolean;
  aEmploiDuTemps?: boolean;
};

export function TeacherMobileMenu({
  affiliationLabel = null,
  msgUnread = 0,
  aSurveillances = false,
  aEmploiDuTemps = true,
}: Props) {
  const nonLus = useTeacherMsgUnread(msgUnread);
  const liensAffiches = liens.filter(
    (l) =>
      (l.href !== "/enseignant/emploi-du-temps" || aEmploiDuTemps) &&
      (l.href !== "/enseignant/surveillances" || aSurveillances),
  );
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const brand = useBrand();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const phoneRef = useRef<HTMLElement | null>(null);
  const debutGlissement = useRef<number | null>(null);

  const fermer = useCallback(() => {
    const phone = phoneRef.current ?? document.querySelector<HTMLElement>(".phone");
    phone?.removeAttribute("inert");
    phone?.removeAttribute("aria-hidden");
    phoneRef.current = null;
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!open) return;

    const phone = document.querySelector<HTMLElement>(".phone");
    phoneRef.current = phone;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (phone) {
      phone.setAttribute("inert", "");
      phone.setAttribute("aria-hidden", "true");
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        panelRef.current?.focus({ preventScroll: true });
      });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        fermer();
        return;
      }
      if (e.key !== "Tab") return;
      const noeuds = panelRef.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (!noeuds || noeuds.length === 0) return;
      const premier = noeuds[0];
      const dernier = noeuds[noeuds.length - 1];
      if (e.shiftKey && document.activeElement === premier) {
        e.preventDefault();
        dernier.focus({ preventScroll: true });
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus({ preventScroll: true });
      }
    };

    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      document.body.style.overflow = overflow;
      const p = phoneRef.current ?? phone;
      if (p) {
        p.removeAttribute("inert");
        p.removeAttribute("aria-hidden");
      }
      phoneRef.current = null;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, fermer]);

  const itemStyle = { height: "clamp(36px, calc((100dvh - 212px) / var(--n)), 50px)" };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Ouvrir le menu enseignant"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="teacher-mobile-trigger flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>

      {open &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Fermer le menu"
              tabIndex={-1}
              onClick={fermer}
              className="bg-[rgba(31,41,55,0.40)]"
              style={{
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                zIndex: "var(--z-scrim)",
              }}
            />

            <aside
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-tiroir-enseignant"
              tabIndex={-1}
              className="tiroir-entree brand-head flex flex-col shadow-[6px_0_18px_rgba(12,26,45,0.28)] outline-none"
              style={{
                position: "fixed",
                top: 0,
                bottom: 0,
                left: 0,
                width: "min(78vw, 320px)",
                zIndex: "var(--z-drawer)",
                paddingTop: "env(safe-area-inset-top)",
                paddingBottom: "env(safe-area-inset-bottom)",
                overflow: "hidden",
                touchAction: "manipulation",
                "--n": liensAffiches.length,
              } as React.CSSProperties}
              onTouchStart={(e) => {
                debutGlissement.current = e.touches[0].clientX;
              }}
              onTouchEnd={(e) => {
                const debut = debutGlissement.current;
                debutGlissement.current = null;
                if (debut === null) return;
                if (e.changedTouches[0].clientX - debut <= -50) fermer();
              }}
            >
              <div className="relative z-10 grid shrink-0 items-center px-3 pt-4" style={{ gridTemplateColumns: "44px 1fr 44px" }}>
                <div className="flex items-center justify-start">
                  <BrandLogo size={44} />
                </div>
                <div className="min-w-0 text-center leading-tight">
                  <p id="titre-tiroir-enseignant" className="truncate text-[18px] font-bold leading-[22px] text-white">
                    {brand.appName}
                  </p>
                  <p className="drawer-brand-school text-[13px] leading-tight text-white/85">{brand.schoolName}</p>
                </div>
                <div className="flex items-center justify-end">
                  <button type="button" aria-label="Fermer le menu" onClick={fermer} className="flex h-11 w-11 items-center justify-center rounded-md text-white">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
              </div>

              <p className="nav-list-program relative z-10 shrink-0 truncate px-2 pt-[14px] text-center text-[13px] text-white/85">
                {affiliationLabel ? `Espace enseignant · ${affiliationLabel}` : "Espace enseignant"}
              </p>
              <div className="relative z-10 mx-5 mt-4 h-px shrink-0 bg-white/20" />

              <nav
                aria-label="Navigation enseignant"
                className="nav-list-nav zone-defile relative z-10 flex min-h-0 flex-1 flex-col px-3 py-2"
                style={{ overflowY: "auto", overscrollBehavior: "none", touchAction: "pan-y" }}
              >
                <ul className="flex w-full flex-col justify-evenly" style={{ flex: "1 0 auto" }}>
                  {liensAffiches.map((lien) => {
                    const actif = lien.href === "/enseignant" ? pathname === "/enseignant" : pathname === lien.href || pathname.startsWith(`${lien.href}/`);
                    const estMessagerie = lien.href === "/enseignant/messages";
                    const Icone = lien.Icone;
                    return (
                      <li key={lien.href}>
                        <Link
                          href={lien.href}
                          onClick={() => setOpen(false)}
                          aria-current={actif ? "page" : undefined}
                          aria-label={estMessagerie && nonLus > 0 ? `Messagerie, ${nonLus} message${nonLus > 1 ? "s" : ""} non lu${nonLus > 1 ? "s" : ""}` : undefined}
                          className={`flex items-center gap-3.5 rounded-[10px] px-3 text-[15px] text-white ${actif ? "bg-[rgba(255,255,255,0.14)] font-semibold" : "font-medium"}`}
                          style={itemStyle}
                        >
                          <span className="nav-icone inline-flex shrink-0" aria-hidden="true">
                            <Icone size={22} />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{lien.label}</span>
                          {estMessagerie && nonLus > 0 && (
                            <span
                              aria-hidden="true"
                              className="ml-2 inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-[18px]"
                              style={{ backgroundColor: "#ffffff", color: "var(--brand)" }}
                            >
                              {badgeUnread(nonLus)}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="relative z-10 mx-5 h-px shrink-0 bg-white/20" />
              <form action={logoutTeacherAction} suppressHydrationWarning className="nav-list-logout relative z-10 shrink-0 px-3 py-[10px]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" }}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-3.5 rounded-[10px] px-3 text-[15px] font-medium text-white"
                  style={itemStyle}
                >
                  <IconeDeconnexion size={22} />
                  <span>Déconnexion</span>
                </button>
              </form>
            </aside>
          </>,
          document.body,
        )}
    </>
  );
}