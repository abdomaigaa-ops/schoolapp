import Link from "next/link";
import { adapter } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { DAYS_SHORT, formatYearLabel } from "@/lib/format";
import { getBrand } from "@/lib/brand";
import { vocabulaire } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";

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
    href: "/annonces",
    title: "Annonces & avis",
        icon: (
      <>
        <path d="M4 9.5h3.5L15 5.5v13L7.5 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" />
        <path d="M17.5 9a4.5 4.5 0 0 1 0 6" />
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
];

export default async function DashboardPage() {
  const brand = await getBrand();
  // Sous-titre générique de la tuile Annonces : jamais tronqué, jamais
  // « de Université » (le nom de l'établissement est sur l'écran Annonces).
  const cardsWithBrand = cards.map((card) =>
    card.href === "/annonces" ? { ...card, subtitle: "Actualités de l'université" } : card,
  );
  const student = await requireStudent();
  const voc = vocabulaire(brand.profilEtablissement);
  const structureDash = structureEtudiant(
    { program: student.program, level: student.level },
    brand.profilEtablissement,
    brand.extra?.structure as never,
  );
  const years = await adapter.getYears(student.id);
  const year = years[0] ?? "2026/2027";
  const schedule = await adapter.getSchedule(student.id, year);
  const grades = await adapter.getGrades(student.id, year);

  const now = new Date();
  const todayIndex = (now.getDay() + 6) % 7;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const nextSlot =
    schedule.find((s) => s.day === todayIndex + 1 && toMinutes(s.end) > nowMinutes) ??
    schedule.find((s) => s.day > todayIndex + 1) ??
    schedule[0];

  const semester = grades[0]?.semester ?? "S3";

  return (
    <div className="page bg-white">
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

      <div className="dash-body flex min-h-0 flex-1 flex-col px-3 pt-2.5">
        {/* 6 tuiles : hauteurs fluides, jamais de défilement */}
        <div className="dash-grid grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2">
          {cardsWithBrand.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="dash-card flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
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
              <p className="dash-card-sub mt-0.5 text-[0.6875rem] leading-snug text-[#5f7083]">
                {card.subtitle}
              </p>
            </Link>
          ))}
        </div>

        <Link
          href="/emploi-du-temps"
          className="dash-today mt-2 flex shrink-0 items-start gap-2.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
        >
          <span className="block w-[3px] shrink-0 self-stretch rounded-full bg-[var(--brand)]" />
          <span className="min-w-0">
            <span className="dash-today-title block text-[0.8125rem] font-bold text-[#16202b]">Aujourd&apos;hui</span>
            <span className="dash-today-sub mt-0.5 line-clamp-2 block text-[0.75rem] leading-snug text-[#3b4a59]">
              {nextSlot
                ? `Prochain cours : ${DAYS_SHORT[nextSlot.day - 1]} ${nextSlot.start} — ${nextSlot.courseCode} (${nextSlot.room})`
                : "Aucune séance programmée."}
            </span>
          </span>
        </Link>

      </div>
      <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-3 text-center sm:px-6" style={{ marginTop: "auto" }}>
        <p className="foot-note justify-center text-xs text-[#6b7b8c]">
          {brand.appName} {brand.schoolName} © {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  );
}
