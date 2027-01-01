import Link from "next/link";
import { adapter } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { DAYS_SHORT, formatYearLabel } from "@/lib/format";
import { getBrand } from "@/lib/brand";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { prochainCours } from "@/lib/prochain-cours";
import { vocabulaire } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import { periodeCouranteEtudiant } from "@/lib/inscription-courante";
import { getPinnedStudentAnnouncement } from "@/lib/announcements";
import { ANNONCE_ACCENT, ANNONCE_CATEGORY_LABEL } from "../annonces/annonce-style";

export const metadata = { title: "Espace étudiant · Tableau de bord" };

export const dynamic = "force-dynamic";

const cards = [
  {
    href: "/emploi-du-temps",
    title: "Emploi du temps",
    subtitle: "Planning de la semaine",
    icon: (
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        <path d="M12 12.5v3.2l2.2 1.2" />
      </>
    ),
  },
  {
    href: "/notes",
    title: "Notes & Résultats",
    subtitle: "Modules & relevés",
    icon: (
      <>
        <path d="M2.5 8.5 12 4l9.5 4.5L12 13 2.5 8.5Z" />
        <path d="M6 10.5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5" />
      </>
    ),
  },
  {
    href: "/absences",
    title: "Absences",
    subtitle: "Historique & justificatifs",
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3.2 1.9" />
      </>
    ),
  },
  {
    href: "/documents",
    title: "Documents",
    subtitle: "Attestations & demandes",
    icon: (
      <>
        <path d="M6 3.5h7l5 5v12H6z" />
        <path d="M13 3.5v5h5" />
      </>
    ),
  },
  {
    href: "/support-de-cours",
    title: "Supports de cours",
    subtitle: "Documents & ressources",
    icon: (
      <>
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M3 9h18" />
      </>
    ),
  },
  {
    href: "/profil",
    title: "Mon profil",
    subtitle: "Informations & scolarité",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="11" r="2" />
        <path d="M6 16c.4-1.6 1.6-2.4 3-2.4s2.6.8 3 2.4M15 10h3M15 13h3" />
      </>
    ),
  },
  {
    href: "/annonces",
    title: "Annonces & avis",
    subtitle: "Communiqués & informations",
    icon: (
      <>
        <path d="M4 10h3l9-4v12l-9-4H4z" />
        <path d="M7 14l1.5 4.5" />
      </>
    ),
  },
  {
    href: "/historique",
    title: "Historique",
    subtitle: "Activité du compte",
    icon: (
      <>
        <path d="M4 12a8 8 0 1 0 2.3-5.6" />
        <path d="M4 5v4h4" />
        <path d="M12 8v4l3 2" />
      </>
    ),
  },
];

export default async function DashboardPage() {
  const brand = await getBrand();
  await getCalendrierPedagogique();
  const student = await requireStudent();
  const voc = vocabulaire(brand.profilEtablissement);
  const structureDash = structureEtudiant(
    { program: student.program, level: student.level },
    brand.profilEtablissement,
    brand.extra?.structure as never,
  );
  const years = await adapter.getYears(student.id);
  const periode = await periodeCouranteEtudiant(student.id);
  const year = years[0] ?? periode.year;
  const schedule = await adapter.getSchedule(student.id, year);
  const grades = await adapter.getGrades(student.id, year);

  // Prochain cours réel (date du calendrier actif) ; jamais un cours passé.
  const nextSlot = prochainCours(schedule);

  const cartes = cards
    .filter((card) => card.href !== "/emploi-du-temps" || schedule.length > 0)
    .slice(0, 6);

  const semester = grades[0]?.semester ?? periode.semester;

  // Annonce épinglée par l'administration : bandeau du haut, absent si aucune.
  const annonceEpinglee = await getPinnedStudentAnnouncement(student);
  const shortDate = (iso: string) => {
    const d = new Date(iso);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  };

  return (
    <div className={`page bg-white student-dash${annonceEpinglee ? " has-pin" : ""}`}>
      {/* Bloc d'accueil : fixe, compact, jamais replié */}
      <section className="dash-hero brand-head shrink-0 px-4 pb-3 pt-3">
        <h1 className="dash-title relative z-10 text-[1.25rem] font-bold leading-tight">
          Bonjour, {student.firstName} {student.lastName}
        </h1>
        <p className="dash-sub relative z-10 mt-0.5 text-[0.8125rem] leading-snug text-white/85">
          {voc.accueilLigne({
            niveau: student.level,
            niveauLibelle: structureDash.niveau.libelle,
            parcoursLibelle: structureDash.parcours.libelle,
            faculteCode: structureDash.faculte.code,
            programme: student.program,
            semestre: semester,
            studentNumber: student.studentNumber,
          })}
        </p>
        <p className="dash-year relative z-10 mt-2 inline-flex rounded-full bg-white px-3 py-0.5 text-[0.6875rem] font-semibold text-[var(--brand)]">
          Année {formatYearLabel(year)} • Semestre {semester.replace("S", "")}
        </p>
      </section>

      <div className="dash-body flex min-h-0 flex-1 flex-col px-3 pb-3 pt-2.5">
        {/* Annonce épinglée par l'administration : en haut, juste au-dessus des tuiles. */}
        {annonceEpinglee && (
          <div className="dash-bottom dash-bottom-top dash-bottom-pin">
            <div className="dash-bottom-list">
              <Link
                href={`/annonces/${annonceEpinglee.id}`}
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

        {/* 6 tuiles : hauteurs fixes, jamais de défilement */}
        <div
          className="dash-grid grid min-h-0 grid-cols-2 gap-2"
          style={
            {
              "--dash-rows-sm": Math.ceil(cartes.length / 2),
              "--dash-rows-lg": Math.ceil(cartes.length / 3),
            } as React.CSSProperties
          }
        >
          {cartes.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="dash-card flex min-h-0 flex-col justify-center overflow-hidden rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--brand)"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0"
              >
                {card.icon}
              </svg>
              <p className="dash-card-title mt-1.5 text-[0.8125rem] font-bold leading-tight text-[#16202b]">
                {card.title}
              </p>
              <p className="dash-card-sub mt-0.5 line-clamp-1 text-[0.6875rem] leading-snug text-[#5f7083]">
                {card.subtitle}
              </p>
            </Link>
          ))}
        </div>

        {/* Aujourd'hui : en bas, centré dans la place restante ; masqué sans cours à venir. */}
        {nextSlot && (
          <div className="dash-bottom dash-bottom-today">
            <div className="dash-bottom-list">
              <Link
                href="/emploi-du-temps"
                className="dash-today flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
              >
                <span className="block w-[3px] shrink-0 self-stretch rounded-full bg-[var(--brand)]" />
                <span className="min-w-0">
                  <span className="dash-today-title block text-[0.8125rem] font-bold text-[#16202b]">Aujourd&apos;hui</span>
                  <span className="dash-today-sub mt-0.5 line-clamp-2 block text-[0.75rem] leading-snug text-[#3b4a59]">
                    Prochain cours : {DAYS_SHORT[nextSlot.day - 1]} {nextSlot.start} — {nextSlot.courseCode} ({nextSlot.room})
                  </span>
                </span>
              </Link>
            </div>
          </div>
        )}
      </div>
      <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          {brand.espaces.etudiant}
        </p>
      </footer>
    </div>
  );
}
