"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions";
import { BrandLogo } from "@/components/brand-logo";
import { useBrand } from "@/components/brand-provider";
import { vocabulaire } from "@/lib/vocabulaire";
import { ENTREES_MENU, entreeInactive } from "@/features/tiroir/config";
import { IconeDeconnexion } from "@/features/tiroir/icones";

type Props = {
  program: string;
  semester: string;
  /** Vrai quand la campagne est ouverte ou le classement validé. */
  choixFiliereActif: boolean;
  /** Vrai quand l'étudiant est concerné par la campagne de choix de filière. */
  choixFiliereConcerne?: boolean;
  /** "drawer" : tiroir mobile ; "sidebar" : menu latéral permanent. */
  variant: "drawer" | "sidebar";
  /** Appelé au clic sur une entrée (fermeture du tiroir). */
  onNavigate?: () => void;
  /** Fourni seulement pour le tiroir : affiche le bouton de fermeture. */
  onClose?: () => void;
};

/**
 * Contenu unique du menu : en-tête de marque, filière • semestre, entrées
 * et déconnexion. Utilisé à l'identique par le tiroir mobile et par le menu
 * latéral permanent (ordinateur), pour ne garder qu'une seule liste.
 */
export function NavList({
  program,
  semester,
  choixFiliereActif,
  choixFiliereConcerne = false,
  variant,
  onNavigate,
  onClose,
}: Props) {
  const brand = useBrand();
  const vocNav = vocabulaire(brand.profilEtablissement);
  void vocNav;
  const progExplicite = program;
  const pathname = usePathname();

  const itemStyle =
    variant === "drawer"
      ? { height: "clamp(36px, calc((100dvh - 212px) / var(--n)), 50px)" }
      : undefined;

  return (
    <>
      <div
        className="nav-list-head relative z-10 grid shrink-0 items-center px-3 pt-4"
        style={{ gridTemplateColumns: "44px 1fr 44px" }}
      >
        <div className="flex items-center justify-start">
          <BrandLogo size={44} />
        </div>
        <div className="min-w-0 text-center leading-tight">
          <p
            id={variant === "drawer" ? "titre-tiroir" : undefined}
            className="truncate text-[18px] font-bold leading-[22px] text-white"
          >
            {brand.appName}
          </p>
          <p className="drawer-brand-school text-[13px] leading-tight text-white/85">{brand.schoolName}</p>
        </div>
        <div className="flex items-center justify-end">
          {onClose && (
            <button
              type="button"
              aria-label="Fermer le menu"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <p className="nav-list-program relative z-10 shrink-0 truncate px-2 pt-[14px] text-center text-[13px] text-white/85">
        {progExplicite ?? program}
      </p>

      <div className="relative z-10 mx-5 mt-4 h-px shrink-0 bg-white/20" />

      <nav
        aria-label="Menu principal"
        className="nav-list-nav zone-defile relative z-10 flex min-h-0 flex-1 flex-col px-3 py-2"
        style={{ overflowY: "auto", overscrollBehavior: "none" }}
      >
        <ul className="flex w-full flex-col justify-evenly" style={{ flex: "1 0 auto" }}>
          {ENTREES_MENU.filter((e) => e.id !== "choix-filiere" || (vocNav.orientationEntree !== null && choixFiliereConcerne)).map((entree) => {
            const active = pathname === entree.route || pathname.startsWith(`${entree.route}/`);
            const inactive = entreeInactive(entree, choixFiliereActif);
            const Icone = entree.Icone;
            return (
              <li key={entree.id}>
                <Link
                  href={entree.route}
                  aria-current={active ? "page" : undefined}
                  aria-label={inactive ? `${entree.libelle}, inactif` : undefined}
                  onClick={onNavigate}
                  className={`flex items-center gap-3.5 rounded-[10px] px-3 text-[15px] text-white ${
                    active ? "bg-[rgba(255,255,255,0.14)] font-semibold" : "font-medium"
                  }`}
                  style={inactive ? { ...itemStyle, opacity: 0.72 } : itemStyle}
                >
                  <Icone size={22} />
                  <span className="truncate">{entree.id === "choix-filiere" ? (vocNav.orientationEntree ?? entree.libelle) : entree.libelle}</span>
                  {inactive && (
                    <span className="ml-auto shrink-0 rounded-full bg-white/20 px-[9px] py-[3px] text-[11px] font-semibold text-white">
                      Inactif
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="relative z-10 mx-5 h-px shrink-0 bg-white/20" />

      <form
        action={logoutAction}
        suppressHydrationWarning
        className="nav-list-logout relative z-10 shrink-0 px-3 py-[10px]"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" }}
      >
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-3.5 rounded-[10px] px-3 text-[15px] font-medium text-white"
          style={itemStyle}
        >
          <IconeDeconnexion size={22} />
          <span>Déconnexion</span>
        </button>
      </form>
    </>
  );
}
