"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { BrandLogo } from "@/components/brand-logo";
import { useBrand } from "@/components/brand-provider";
import { IconeDeconnexion } from "@/features/tiroir/icones";
import type { EntreeMenu } from "@/features/doctorant/domain/capacites";
import { logoutAction } from "@/app/actions";
import { DoctorantMobileLinks } from "./doctorant-nav";

type Props = {
  entrees: EntreeMenu[];
  affiliationLabel?: string | null;
  msgUnread?: number;
};

export function DoctorantMobileMenu({ entrees, affiliationLabel = null, msgUnread = 0 }: Props) {
  const [open, setOpen] = useState(false);
  const brand = useBrand();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const phoneRef = useRef<HTMLElement | null>(null);
  const debutGlissement = useRef<number | null>(null);

  const pathname = usePathname();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const fermer = useCallback(() => {
    const phone = phoneRef.current ?? document.querySelector<HTMLElement>(".phone");
    phone?.removeAttribute("inert");
    phone?.removeAttribute("aria-hidden");
    phoneRef.current = null;
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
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
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        fermer();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf1);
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

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Ouvrir le menu doctorant"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="teacher-mobile-trigger flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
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
              style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: 0, zIndex: "var(--z-scrim)" }}
            />
            <aside
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-tiroir-doctorant"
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
                "--n": entrees.length + 1,
              } as React.CSSProperties}
              onTouchStart={(e) => {
                debutGlissement.current = e.touches[0].clientX;
              }}
              onTouchEnd={(e) => {
                const debut = debutGlissement.current;
                debutGlissement.current = null;
                if (debut !== null && e.changedTouches[0].clientX - debut <= -50) fermer();
              }}
            >
              <div className="relative z-10 grid shrink-0 items-center px-3 pt-4" style={{ gridTemplateColumns: "44px 1fr 44px" }}>
                <div className="flex items-center justify-start">
                  <BrandLogo size={44} />
                </div>
                <div className="min-w-0 text-center leading-tight">
                  <p id="titre-tiroir-doctorant" className="truncate text-[18px] font-bold leading-[22px] text-white">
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
                {affiliationLabel ? `Espace doctorant · ${affiliationLabel}` : "Espace doctorant"}
              </p>
              <div className="relative z-10 mx-5 mt-4 h-px shrink-0 bg-white/20" />

              <nav
                aria-label="Navigation doctorant"
                className="nav-list-nav zone-defile relative z-10 flex min-h-0 flex-1 flex-col px-3 py-2"
                style={{ overflowY: "auto", overscrollBehavior: "none", touchAction: "pan-y" }}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a")) setOpen(false);
                }}
              >
                <DoctorantMobileLinks entrees={entrees} msgUnread={msgUnread} />
              </nav>

              <div className="relative z-10 mx-5 h-px shrink-0 bg-white/20" />
              <form
                action={logoutAction}
                suppressHydrationWarning
                className="nav-list-logout relative z-10 shrink-0 px-3 py-2.5"
              >
                <button
                  type="submit"
                  className="tiroir-item flex w-full items-center justify-center gap-3.5 rounded-[10px] px-3 text-[15px] font-medium text-white"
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
