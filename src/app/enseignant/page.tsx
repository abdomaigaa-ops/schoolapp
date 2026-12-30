import { EspacePied } from "@/components/espace-pied";
import Link from "next/link";
import { requireTeacher } from "@/lib/teacher-session";
import { titreEnseignant } from "@/lib/teacher-title";
import { TeacherAppShell } from "./teacher-app-shell";
import { getBrand } from "@/lib/brand";
import { formatYearLabel } from "@/lib/format";
import { getTeacherDashboardData } from "@/lib/teacher-dashboard";
import { getSurveillancesEnseignant } from "@/features/surveillances/server/surveillances";

export const dynamic = "force-dynamic";

const cards = [
  {
    href: "/enseignant/emploi-du-temps",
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
    href: "/enseignant/enseignements",
    title: "Mes enseignements",
    subtitle: "Cours & groupes",
    icon: (
      <>
        <path d="M3 7h18M3 12h18M3 17h18" />
        <rect x="3" y="4" width="18" height="16" rx="2" />
      </>
    ),
  },
  {
    href: "/enseignant/notes",
    title: "Notes et évaluations",
    subtitle: "Saisie & consultation",
    icon: (
      <>
        <path d="M2.5 8.5 12 4l9.5 4.5L12 13 2.5 8.5Z" />
        <path d="M6 10.5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5" />
      </>
    ),
  },
  {
    href: "/enseignant/support-de-cours",
    title: "Supports de cours",
    subtitle: "Ressources & fichiers",
    icon: (
      <>
        <path d="M6 3.5h7l5 5v12H6z" />
        <path d="M13 3.5v5h5" />
      </>
    ),
  },
  {
    href: "/enseignant/encadres",
    title: "Mes encadrés",
    subtitle: "Suivi des étudiants",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="11" r="2" />
        <path d="M6 16c.4-1.6 1.6-2.4 3-2.4s2.6.8 3 2.4M15 10h3M15 13h3" />
      </>
    ),
  },
  {
    href: "/enseignant/messages",
    title: "Messagerie",
    subtitle: "Conversations",
    icon: (
      <>
        <path d="M4 6h16v11H7l-3 3V6z" />
        <path d="M8 10h8M8 13h5" />
      </>
    ),
  },
  {
    href: "/enseignant/surveillances",
    title: "Surveillances",
    subtitle: "Examens à surveiller",
    icon: (
      <>
        <path d="M12 3 4 6v6c0 4.4 3.2 7.5 8 9 4.8-1.5 8-4.6 8-9V6l-8-3Z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
  {
    href: "/enseignant/annonces",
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
    href: "/enseignant/profil",
    title: "Mon profil",
    subtitle: "Informations professionnelles",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="11" r="2" />
        <path d="M6 16c.4-1.6 1.6-2.4 3-2.4s2.6.8 3 2.4M15 10h3M15 13h3" />
      </>
    ),
  },
];

export default async function TeacherHomePage() {
  const teacher = await requireTeacher();
  const brand = await getBrand();
  const [data, surveillances] = await Promise.all([
    getTeacherDashboardData(
      teacher.id,
      brand.profilEtablissement,
      brand.extra?.structure as never,
    ),
    getSurveillancesEnseignant(teacher.id),
  ]);

  const titre = titreEnseignant(teacher.gradeCode);
  const next = data.nextCourse;
  const aEmploiDuTemps = data.assignments.length > 0;
  const aSurveillances = surveillances.length > 0;
  const cartes = cards
    .filter((card) => card.href !== "/enseignant/emploi-du-temps" || aEmploiDuTemps)
    .filter((card) => card.href !== "/enseignant/surveillances" || aSurveillances)
    .slice(0, 6);

  const firstAssignment = data.assignments[0];
  // Année et semestre de l'affectation centrale. Aucune valeur par défaut inventée.
  const year = firstAssignment?.academicYear ?? "";
  const semester = firstAssignment?.semester ?? "";

  const departmentLine =
    data.affiliation.departementLibelles.length > 0
      ? data.affiliation.departementLibelles.join(", ")
      : data.affiliation.departement;

  return (
    <TeacherAppShell teacher={teacher}>
      <div className="teacher-dash page bg-white">
        <section className="dash-hero brand-head shrink-0 px-4 pb-3 pt-3">
          <h1 className="dash-title relative z-10 text-[1.25rem] font-bold leading-tight text-white">
            Bonjour, {titre} {teacher.firstName} {teacher.lastName}
          </h1>
          <p className="dash-sub relative z-10 mt-0.5 text-[0.8125rem] leading-snug text-white/85">
            {[departmentLine, data.affiliation.faculte].filter(Boolean).join(" • ") || "Votre espace professionnel."}
          </p>
          <p className="dash-year relative z-10 mt-2 inline-flex rounded-full bg-white px-3 py-0.5 text-[0.6875rem] font-semibold text-[var(--brand)]">
            {teacher.teacherNumber}
            {year ? ` · Année ${formatYearLabel(year)}` : ""}
            {semester ? ` · Semestre ${semester.replace(/^S/i, "")}` : ""}
          </p>
        </section>

        <div className="dash-body flex min-h-0 flex-1 flex-col px-3 pb-3 pt-2.5">
          <div className="dash-grid grid min-h-0 grid-cols-2 gap-2">
            {cartes.map((card) => (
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
                <p className="dash-card-sub mt-0.5 line-clamp-1 text-[0.6875rem] leading-snug text-[#5f7083]">
                  {card.subtitle}
                </p>
              </Link>
            ))}
          </div>

          <div className="dash-bottom">
            <div className="dash-bottom-list">
            {/* Aujourd'hui : masqué s'il n'y a aucun cours à venir. */}
            {aEmploiDuTemps && next && (
              <Link
                href="/enseignant/emploi-du-temps"
                className="dash-today flex min-w-0 items-start gap-2.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]"
              >
                <span className="block w-[3px] shrink-0 self-stretch rounded-full bg-[var(--brand)]" />
                <span className="min-w-0">
                  <span className="dash-today-title block text-[0.8125rem] font-bold text-[#16202b]">Aujourd&apos;hui</span>
                  <span className="dash-today-sub mt-0.5 line-clamp-2 block text-[0.75rem] leading-snug text-[#3b4a59]">
                    Prochain cours : {next.start}–{next.end} — {next.course.code.replace(/-/g, "")} ({next.course.title}) · {next.publicLabel || next.group} · {next.room}
                  </span>
                </span>
              </Link>
            )}

            {/* À faire */}
            <div className="dash-bottom-card flex min-w-0 flex-1 flex-col gap-2 rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,40,70,0.06)]">
              <span className="dash-today-title block text-[0.8125rem] font-bold text-[#16202b]">À faire</span>
              <div className="grid grid-cols-3 gap-2">
                <Link
                  href="/enseignant/notes"
                  className="flex flex-col items-center justify-center rounded-md bg-[#f4f7fb] px-2 py-1.5 text-center"
                >
                  <span className="text-[1.125rem] font-bold text-[var(--brand)]">{data.notesASaisir}</span>
                  <span className="text-[0.625rem] leading-tight text-[#5f7083]">Notes à saisir</span>
                </Link>
                <div className="flex flex-col items-center justify-center rounded-md bg-[#f4f7fb] px-2 py-1.5 text-center">
                  <span className="text-[1.125rem] font-bold text-[#5f7083]">—</span>
                  <span className="text-[0.625rem] leading-tight text-[#5f7083]">Absences à valider</span>
                </div>
                <Link
                  href="/enseignant/messages"
                  className="flex flex-col items-center justify-center rounded-md bg-[#f4f7fb] px-2 py-1.5 text-center"
                >
                  <span className="text-[1.125rem] font-bold text-[var(--brand)]">{data.messagesNonLus}</span>
                  <span className="text-[0.625rem] leading-tight text-[#5f7083]">Messages non lus</span>
                </Link>
              </div>
            </div>
            </div>
          </div>
        </div>

        <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
          <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
            <EspacePied espace="enseignant" />
          </p>
        </footer>
      </div>
    </TeacherAppShell>
  );
}
