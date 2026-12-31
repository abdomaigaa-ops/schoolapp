import Link from "next/link";
import type { ComponentType } from "react";
import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMaThese, getMoi, getSeancesMoi } from "@/features/doctorant/server/moi";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { dateDepuisIso, MESSAGE_CALENDRIER_NON_CONFIGURE } from "@/lib/calendrier";
import { prochaineSeanceHebdomadaire } from "@/lib/prochain-cours";
import { shortDayDate } from "@/lib/teacher-schedule";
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
} from "@/features/tiroir/icones";
import { getUnreadCounter } from "@/features/encadrement/server/messaging-service";
import { DoctorantAppShell } from "./doctorant-shell";
import { DoctorantFooter } from "./ui";

export const dynamic = "force-dynamic";

type Carte = { href: string; titre: string; sousTitre: string; Icone: ComponentType<{ size?: number }>; pastille?: number };

export default async function DoctorantHomePage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  const caps = moi.capacites;
  const calendrier = await getCalendrierPedagogique();
  const seances = await getSeancesMoi(student);
  const these = await getMaThese(student);
  const msgUnread = await getUnreadCounter({ role: "etudiant", id: student.id });

  const aAffectation = peut(caps, "seances.voir");
  const cartes: Carte[] = [];
  if (aAffectation) {
    cartes.push({
      href: "/doctorant/emploi-du-temps",
      titre: "Emploi du temps",
      sousTitre: "Séances, surveillances, réunions",
      Icone: IconeEmploiDuTemps,
    });
  }
  if (peut(caps, "notes.enregistrer", { type: "TP" })) {
    cartes.push({
      href: "/doctorant/notes",
      titre: "Notes & évaluations",
      sousTitre: "TP — saisie des notes",
      Icone: IconeNotes,
    });
  }
  if (peut(caps, "supports.deposer")) {
    cartes.push({
      href: "/doctorant/support-de-cours",
      titre: "Supports de cours",
      sousTitre: "Vos UE de TD et TP",
      Icone: IconeSupportDeCours,
    });
  }
  if (peut(caps, "examens.surveiller", {}, { portee: "surveillance" })) {
    const n = moi.surveillances.length;
    cartes.push({
      href: "/doctorant/surveillances",
      titre: "Surveillances",
      sousTitre: `${n} session${n > 1 ? "s" : ""} affectée${n > 1 ? "s" : ""}`,
      Icone: IconeSurveillance,
    });
  }
  cartes.push({
    href: "/doctorant/ma-these",
    titre: "Ma thèse",
    sousTitre: moi.niveau_label,
    Icone: IconeEncadres,
  });
  cartes.push({
    href: "/doctorant/messages",
    titre: "Messagerie",
    sousTitre: msgUnread > 0 ? `${msgUnread} non lu${msgUnread > 1 ? "s" : ""}` : "Boîte institutionnelle",
    Icone: IconeMessagerie,
    pastille: msgUnread > 0 ? msgUnread : undefined,
  });
  // Entrées de remplacement prises dans le menu, en priorité après les six
  // tuiles par défaut.
  if (aAffectation) {
    cartes.push({
      href: "/doctorant/affectations",
      titre: "Mes affectations",
      sousTitre: "TD, TP et responsabilités",
      Icone: IconeEnseignements,
    });
  }
  cartes.push({
    href: "/doctorant/annonces",
    titre: "Annonces & avis",
    sousTitre: "Communiqués & informations",
    Icone: IconeAnnonces,
  });
  cartes.push({
    href: "/doctorant/profil",
    titre: "Mon profil",
    sousTitre: "Informations & scolarité",
    Icone: IconeProfil,
  });

  const prochaineSeance = aAffectation
    ? prochaineSeanceHebdomadaire(
        seances.filter((s) => s.role === "charge_tp" || s.role === "charge_td"),
        calendrier,
      )
    : null;
  const prochaineReunion = these?.prochaine_reunion ?? null;
  const hrefAujourdhui = aAffectation
    ? "/doctorant/emploi-du-temps"
    : prochaineReunion
      ? "/doctorant/ma-these/reunions"
      : "/doctorant";
  const aujourdhui = prochaineSeance
    ? `Prochain cours : ${shortDayDate(dateDepuisIso(prochaineSeance.date))} ${prochaineSeance.debut} — ${prochaineSeance.ue.replace(/-/g, "")} (${prochaineSeance.salle})`
    : prochaineReunion
      ? `Prochaine réunion de thèse : ${prochaineReunion.date} à ${prochaineReunion.debut} (${prochaineReunion.lieu})`
      : !calendrier
        ? MESSAGE_CALENDRIER_NON_CONFIGURE
        : "Aucune séance ni réunion prévue.";

  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <header className="page-head dash-hero brand-head shrink-0 px-4 pb-3 pt-3">
          <h1 className="dash-title relative z-10 text-[1.25rem] font-bold leading-tight text-white">
            Bonjour, {student.firstName} {student.lastName}
          </h1>
          <p className="dash-sub relative z-10 mt-0.5 text-[0.8125rem] leading-snug text-white/85">
            {moi.niveau_label} · {moi.departement} · {moi.matricule}
          </p>
          <p className="dash-year relative z-10 mt-2 inline-flex rounded-full bg-white px-3 py-0.5 text-[0.6875rem] font-semibold text-[var(--brand)]">
            Année {moi.options.annee ?? "—"} · {moi.options.semestre ?? "—"}
          </p>
        </header>

        <div className="dash-body flex min-h-0 flex-1 flex-col px-3 pb-3 pt-2.5">
          <div className="dash-grid grid min-h-0 grid-cols-2 gap-2">
            {cartes.slice(0, 6).map((c) => (
              <Link
                key={c.href}
                href={c.href}
                className="dash-card relative flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#dfe8f7] text-[#1b4a8a]" aria-hidden="true">
                  <c.Icone size={18} />
                </span>
                {c.pastille ? (
                  <span
                    className="absolute right-2 top-2 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#c62828] px-1 text-[10px] font-bold leading-[16px] text-white"
                    aria-label={`${c.pastille} non lus`}
                  >
                    {c.pastille > 99 ? "99+" : c.pastille}
                  </span>
                ) : null}
                <p className="dash-card-title mt-1.5 text-[0.8125rem] font-bold leading-tight text-[#16202b]">
                  {c.titre}
                </p>
                <p className="dash-card-sub mt-0.5 line-clamp-1 text-[0.6875rem] leading-snug text-[#5f7083]">
                  {c.sousTitre}
                </p>
              </Link>
            ))}
          </div>

          <div className="dash-bottom">
            <div className="dash-bottom-list">
              <Link
                href={hrefAujourdhui}
                className="dash-today flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
              >
                <span className="block w-[3px] shrink-0 self-stretch rounded-full bg-[var(--brand)]" />
                <span className="min-w-0">
                  <span className="dash-today-title block text-[0.8125rem] font-bold text-[#16202b]">Aujourd&apos;hui</span>
                  <span className="dash-today-sub mt-0.5 line-clamp-2 block text-[0.75rem] leading-snug text-[#3b4a59]">
                    {aujourdhui}
                  </span>
                </span>
              </Link>
            </div>
          </div>
        </div>

        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
