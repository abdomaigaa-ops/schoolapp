"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { badgeUnread } from "@/features/encadrement/domain/types";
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
import { useTeacherMsgUnread } from "./teacher-unread";

const LIENS: { href: string; label: string; Icone: ComponentType<{ size?: number }> }[] = [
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

export function TeacherSidebarNav({
  msgUnread = 0,
  aSurveillances = false,
  aEmploiDuTemps = true,
}: {
  msgUnread?: number;
  aSurveillances?: boolean;
  aEmploiDuTemps?: boolean;
}) {
  const pathname = usePathname();
  const nonLus = useTeacherMsgUnread(msgUnread);
  const liens = LIENS.filter(
    (l) =>
      (l.href !== "/enseignant/emploi-du-temps" || aEmploiDuTemps) &&
      (l.href !== "/enseignant/surveillances" || aSurveillances),
  );
  return (
    <nav
      aria-label="Navigation enseignant"
      className="nav-list-nav zone-defile relative z-10 flex min-h-0 flex-1 flex-col px-3 py-4"
      style={{ overflowY: "auto", overscrollBehavior: "contain" }}
    >
      <ul className="flex w-full flex-col gap-1">
        {liens.map((lien) => {
          const actif =
            lien.href === "/enseignant"
              ? pathname === "/enseignant"
              : pathname === lien.href || pathname.startsWith(`${lien.href}/`);
          const estMessagerie = lien.href === "/enseignant/messages";
          const Icone = lien.Icone;
          return (
            <li key={lien.href}>
              <Link
                href={lien.href}
                title={lien.label}
                aria-current={actif ? "page" : undefined}
                aria-label={
                  estMessagerie && nonLus > 0 ? `Messagerie, ${nonLus} message${nonLus > 1 ? "s" : ""} non lu${nonLus > 1 ? "s" : ""}` : undefined
                }
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-white hover:bg-white/10 ${
                  actif ? "bg-white/15 font-semibold" : "font-medium"
                }`}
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
  );
}
