import Link from "next/link";
import type { ComponentType } from "react";
import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getEvaluationsTp, getMaThese, getMoi, getSeancesMoi } from "@/features/doctorant/server/moi";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { dateDepuisIso, MESSAGE_CALENDRIER_NON_CONFIGURE } from "@/lib/calendrier";
import { prochaineSeanceHebdomadaire } from "@/lib/prochain-cours";
import { shortDayDate } from "@/lib/teacher-schedule";
import { getPinnedDoctorantAnnouncement } from "@/lib/announcements";
import { ANNONCE_ACCENT, ANNONCE_CATEGORY_LABEL } from "@/app/(app)/annonces/annonce-style";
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

export const metadata = { title: "Espace doctorant · Accueil" };

export const dynamic = "force-dynamic";

type Carte = { href: string; titre: string; sousTitre: string; Icone: ComponentType<{ size?: number }>; pastille?: number };

export default async function DoctorantHomePage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  const caps = moi.capacites;
  const aAffectation = peut(caps, "seances.voir");
  const aNotesTp = peut(caps, "notes.enregistrer", { type: "TP" });
  const [calendrier, seances, these, msgUnread, annonceEpinglee, evaluationsTp] = await Promise.all([
    getCalendrierPedagogique(),
    getSeancesMoi(student),
    getMaThese(student),
    getUnreadCounter({ role: "etudiant", id: student.id }),
    getPinnedDoctorantAnnouncement(),
    aNotesTp ? getEvaluationsTp(student) : Promise.resolve([]),
  ]);
  const notesASaisir = evaluationsTp.filter((e) => e.statut === "a_saisir").length;
  const reunionsAConfirmer = these ? these.reunions.filter((r) => r.statut === "proposee").length : 0;

  const cartes: Carte[] = [];
  if (aAffectation) {
    cartes.push({
      href: "/doctorant/emploi-du-temps",
      titre: "Emploi du temps",
      sousTitre: "Séances, surveillances, réunions",
      Icone: IconeEmploiDuTemps,
    });
  }
  if (aNotesTp) {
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
  const prochainJalon = these?.jalons.find((j) => !j.fait) ?? null;
  const hrefAujourdhui = prochaineSeance
    ? "/doctorant/emploi-du-temps"
    : prochaineReunion
      ? "/doctorant/ma-these/reunions"
      : prochainJalon
        ? "/doctorant/ma-these/jalons"
        : "/doctorant";
  const aujourdhui = prochaineSeance
    ? `Prochain cours : ${shortDayDate(dateDepuisIso(prochaineSeance.date))} ${prochaineSeance.debut} — ${prochaineSeance.ue.replace(/-/g, "")} (${prochaineSeance.salle})`
    : prochaineReunion
      ? `Prochaine réunion de thèse : ${prochaineReunion.date} à ${prochaineReunion.debut} (${prochaineReunion.lieu})`
      : prochainJalon
        ? `Prochain jalon de thèse : ${prochainJalon.intitule} — ${prochainJalon.date_label}`
        : !calendrier
          ? MESSAGE_CALENDRIER_NON_CONFIGURE
          : "Aucune séance ni réunion prévue.";

  const shortDate = (iso: string) => {
    const d = new Date(iso);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  };

  return (
    <DoctorantAppShell student={student}>
      {/* Mêmes règles d'agencement que l'espace enseignant (classe partagée). */}
      <div className={`doctorant-dash teacher-dash page bg-white${annonceEpinglee ? " has-pin" : ""}`}>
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
          {/* Annonce épinglée par l'administration : en haut, au-dessus de « À faire ». */}
          {annonceEpinglee && (
            <div className="dash-bottom dash-bottom-top dash-bottom-pin">
              <div className="dash-bottom-list">
                <Link
                  href={`/doctorant/annonces/${annonceEpinglee.id}`}
                  className="dash-annonce flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
                >
                  <span
                    className="block w-[3px] shrink-0 self-stretch rounded-full"
                    style={{ backgroundColor: ANNONCE_ACCENT[annonceEpinglee.category].line }}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className="block text-[0.6875rem] font-semibold leading-snug"
                      style={{ color: ANNONCE_ACCENT[annonceEpinglee.category].accent }}
                    >
                      À la une · {ANNONCE_CATEGORY_LABEL[annonceEpinglee.category]} · {shortDate(annonceEpinglee.publishedAt)}
                    </span>
                    <span className="dash-today-title mt-0.5 line-clamp-1 block text-[0.8125rem] font-bold leading-snug text-[#16202b]">
                      {annonceEpinglee.title}
                    </span>
                  </span>
                  <span className="mt-0.5 shrink-0 text-[18px] leading-none text-[#8d9aa8]" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </div>
            </div>
          )}

          {/* « À faire » : même bandeau que l'enseignant, seulement si le
              doctorant a des affectations (rôle). */}
          {aAffectation && (
            <div className="dash-bottom dash-bottom-top">
              <div className="dash-bottom-list">
                <div className="dash-bottom-card flex min-w-0 flex-1 flex-col gap-2 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]">
                  <span className="dash-today-title block text-[0.8125rem] font-bold text-[#16202b]">À faire</span>
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      href="/doctorant/notes"
                      className="flex flex-col items-center justify-center rounded-md bg-[#f4f7fb] px-2 py-1.5 text-center"
                    >
                      <span className="text-[1.125rem] font-bold text-[var(--brand)]">
                        {aNotesTp ? notesASaisir : "—"}
                      </span>
                      <span className="text-[0.625rem] leading-tight text-[#5f7083]">Notes TP à saisir</span>
                    </Link>
                    <Link
                      href="/doctorant/ma-these/reunions"
                      className="flex flex-col items-center justify-center rounded-md bg-[#f4f7fb] px-2 py-1.5 text-center"
                    >
                      <span
                        className={`text-[1.125rem] font-bold ${reunionsAConfirmer > 0 ? "text-[var(--brand)]" : "text-[#5f7083]"}`}
                      >
                        {these ? reunionsAConfirmer : "—"}
                      </span>
                      <span className="text-[0.625rem] leading-tight text-[#5f7083]">Réunions à confirmer</span>
                    </Link>
                    <Link
                      href="/doctorant/messages"
                      className="flex flex-col items-center justify-center rounded-md bg-[#f4f7fb] px-2 py-1.5 text-center"
                    >
                      <span className="text-[1.125rem] font-bold text-[var(--brand)]">{msgUnread}</span>
                      <span className="text-[0.625rem] leading-tight text-[#5f7083]">Messages non lus</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div
            className="dash-grid grid min-h-0 grid-cols-2 gap-2"
            style={
              {
                "--dash-rows-sm": Math.ceil(Math.min(cartes.length, 6) / 2),
                "--dash-rows-lg": Math.ceil(Math.min(cartes.length, 6) / 3),
              } as React.CSSProperties
            }
          >
            {cartes.slice(0, 6).map((c) => (
              <Link
                key={c.href}
                href={c.href}
                className="dash-card relative flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
              >
                <span className="shrink-0 text-[var(--brand)]" aria-hidden="true">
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
                <p className="dash-card-title mt-1 text-[0.8125rem] font-bold leading-tight text-[#16202b]">
                  {c.titre}
                </p>
                <p className="dash-card-sub line-clamp-1 text-[0.6875rem] leading-snug text-[#5f7083]">
                  {c.sousTitre}
                </p>
              </Link>
            ))}
          </div>

          {/* Aujourd'hui : en bas. Séance, sinon réunion de thèse, sinon jalon. */}
          <div className="dash-bottom dash-bottom-today">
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
      </div>
    </DoctorantAppShell>
  );
}
