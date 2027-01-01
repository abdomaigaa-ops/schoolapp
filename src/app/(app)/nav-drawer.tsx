"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ENTREES_MENU } from "@/features/tiroir/config";
import { NavList } from "./nav-list";

type Props = {
  program: string;
  semester: string;
  /** Vrai quand la campagne est ouverte ou le classement validé. */
  choixFiliereActif: boolean;
  /** Vrai quand l'étudiant est concerné par la campagne de choix de filière. */
  choixFiliereConcerne?: boolean;
};

export function NavDrawer({ program, semester, choixFiliereActif, choixFiliereConcerne = false }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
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

  // À partir de l'ordinateur, le menu latéral permanent remplace le tiroir :
  // on referme le tiroir si la fenêtre s'élargit pendant qu'il est ouvert.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Voile, Échap, focus piégé, fond rendu inactif et défilement bloqué
  // pendant l'ouverture. Le panneau vit en portail sous <body>, hors de la
  // barre du haut : il couvre donc toute la hauteur de l'écran.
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
    // Focus après le premier rendu positionné, sans aucun défilement :
    // sur le conteneur du tiroir, jamais sur un élément profond.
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

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="nav-drawer-trigger flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white"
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
              style={{
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                zIndex: "var(--z-scrim)",
              }}
            />

            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-tiroir"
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
                // Hauteur des entrées calculée selon leur nombre (étape 2).
                // Le bas du panneau ne prend que la zone sûre : --bottom-clear
                // ne s'applique jamais au tiroir.
                ["--n" as string]: ENTREES_MENU.length + 1,
                paddingBottom: "env(safe-area-inset-bottom)",
              }}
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
              <NavList
                program={program}
                semester={semester}
                choixFiliereActif={choixFiliereActif}
                choixFiliereConcerne={choixFiliereConcerne}
                variant="drawer"
                onNavigate={() => setOpen(false)}
                onClose={fermer}
              />
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
