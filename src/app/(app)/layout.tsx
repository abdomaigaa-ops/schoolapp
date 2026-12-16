import Link from "next/link";
import { requireStudent } from "@/lib/session";
import { getUnreadCount } from "@/lib/notifications";
import { NavDrawer } from "./nav-drawer";
import { NavList } from "./nav-list";
import { BrandLogo } from "@/components/brand-logo";
import { BrandProvider } from "@/components/brand-provider";
import { getBrand } from "@/lib/brand";
import { vocabulaire } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import { Avatar } from "@/components/avatar";
import { NotificationBadge } from "@/components/notification-badge";
import { ShellScrollGuard } from "@/components/shell-scroll-guard";
import { etudiantCourant } from "@/features/choix-filiere/server/session";
import { campagnePourEtudiant } from "@/features/choix-filiere/server/repository";
import { estConcerne, estOuverte } from "@/features/choix-filiere/domain/rules";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const student = await requireStudent();

  // Compteur DÉNORMALISÉ (étape 4) : lu sur l'étudiant, réconcilié au besoin.
  // Plus aucun COUNT à chaque navigation dans la barre du haut.
  const unread = await getUnreadCount(student.id);

  // État de l'entrée « Choix de filière » : étudiant concerné et campagne ouverte.
  const etudiant = await etudiantCourant();
  const campagne = await campagnePourEtudiant(etudiant);
  const choixFiliereActif =
    etudiant !== null &&
    campagne !== null &&
    estConcerne(etudiant, campagne) &&
    estOuverte(campagne, new Date());

  const initials = `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase();
  const fullName = `${student.firstName} ${student.lastName}`;
  const brand = await getBrand();
  const vocLayout = vocabulaire(brand.profilEtablissement);
  const structureLayout = structureEtudiant(
    { program: student.program, level: student.level },
    brand.profilEtablissement,
    brand.extra?.structure as never,
  );
  const enteteMenuLayout = vocLayout.enteteMenu({
    faculteCode: structureLayout.faculte.code,
    niveauLibelle: structureLayout.niveau.libelle,
    parcoursCode: structureLayout.parcours.code,
    parcoursLibelle: structureLayout.parcours.libelle,
    programme: student.program,
    niveau: student.level,
    annee: "",
    semestreNum: "3",
  });

  return (
    <BrandProvider brand={brand}>
    <div className="phone app-shell">
      <ShellScrollGuard />
      <aside className="app-sidebar brand-head">
        <NavList
          program={enteteMenuLayout}
          semester="S3"
          choixFiliereActif={choixFiliereActif}
          variant="sidebar"
        />
      </aside>
      <header className="topbar brand-head">
        <div className="topbar-trigger relative z-10 justify-self-start">
          <NavDrawer
            program={enteteMenuLayout}
            semester="S3"
            choixFiliereActif={choixFiliereActif}
          />
        </div>

        <div className="topbar-brand relative z-10 flex min-w-0 max-w-[min(44vw,240px)] items-center gap-2 justify-self-center text-center">
          <BrandLogo size={26} />
          <div className="min-w-0 leading-tight text-left">
            <p className="truncate text-[0.9375rem] font-bold">{brand.appName}</p>
            <p
              className="text-[0.6875rem] text-white/80"
              title={brand.schoolName}
              style={{
                whiteSpace: "normal",
                overflowWrap: "normal",
                // Le nom complet passe sur deux lignes si la place manque
                // (320 px) plutôt que d'être tronqué ou de décentrer le bloc.
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: 2,
                lineClamp: 2,
              }}
            >
              {brand.schoolName}
            </p>
          </div>
        </div>

        <div className="topbar-actions relative z-10 flex items-center justify-self-end">
          <Link
            href="/notifications"
            data-bell-link=""
            data-unread={unread}
            aria-label={unread > 0 ? `Notifications, ${unread} non lues` : "Notifications"}
            className="relative flex h-11 w-11 items-center justify-center text-white"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.5 5.2 1.5 5.2H5s1.5-1.2 1.5-5.2Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path d="M10 18.2a2.2 2.2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <NotificationBadge initialUnread={unread} />
          </Link>

          <Link
            href="/profil"
            aria-label={`Mon profil — ${fullName}`}
            className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[0.6875rem] font-bold text-[var(--brand)]"
          >
            <Avatar
              photoUrl={student.photoUrl}
              initials={initials}
              name={fullName}
              size={36}
              className="bg-white text-[var(--brand)]"
            />
          </Link>
        </div>
      </header>

      <main className="app-main">{children}</main>
    </div>
    </BrandProvider>
  );
}
