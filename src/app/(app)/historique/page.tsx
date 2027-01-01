import Link from "next/link";
import { adapter, average } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { HistoriqueView } from "./historique-view";
import { getBrand } from "@/lib/brand";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import { EnTetePilote } from "@/components/en-tete-pilote";

export const metadata = { title: "Espace étudiant · Historique" };

export const dynamic = "force-dynamic";

type SemRow = {
  semester: string;
  year: string;
  average: number | null;
  status: "Validé" | "Non validé" | null;
  hasNotes: boolean;
  creditsEarned: number;
  creditsTotal: number;
};

export default async function HistoriquePage({
  searchParams,
}: {
  searchParams?: Promise<{ y?: string }>;
}) {
  const student = await requireStudent();
  const brand = await getBrand();
  const voc = vocabulaire(brand.profilEtablissement);
  const st = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  const years = await adapter.getYears(student.id);
  const pastYears = years.slice(1); // toutes sauf l'année en cours

  // Première année : aucun historique.
  if (pastYears.length === 0) {
    return (
      <div className="page bg-white">
        <EnTetePilote
          title="Historique"
          subtitle={`${voc.enteteMenu({ ...enteteArgs(student, st, "", ""), semestreNum: "" }).replace(/ • Semestre S$/, "")} • Années antérieures`}
          backHref="/tableau-de-bord"
          backParent="Tableau de bord"
        />
        <div className="flex flex-1 items-center justify-center px-4 text-center">
          <p className="text-[0.9375rem] text-[#5f7083]">
            Aucune année antérieure. Votre historique apparaîtra après votre première année.
          </p>
        </div>
        <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6" style={{ marginTop: "auto" }}>
          <Link
            href="/documents"
            className="inline-flex items-center text-[12px] font-semibold text-[#1B4F8F]"
            style={{ minHeight: 28 }}
          >
            Documents ›
          </Link>
        </footer>
      </div>
    );
  }

  const params = (await searchParams) ?? {};
  const initialYear = params.y && pastYears.includes(params.y) ? params.y : null;

  // Semestres de toutes les années antérieures, en une seule liste.
  const perYear = await Promise.all(
    pastYears.map((year) => adapter.getGrades(student.id, year)),
  );

  const semesters: SemRow[] = [];
  perYear.forEach((allGrades, i) => {
    const year = pastYears[i];
    const semesterSet = [...new Set(allGrades.map((g) => g.semester))].sort();
    for (const sem of semesterSet) {
      const g = allGrades.filter((x) => x.semester === sem);
      const published = g.filter((x) => x.final !== null);
      const stats = average(g);
      const avg = published.length > 0 ? stats.average : null;
      const hasNotes = g.some((x) => x.published);
      let status: "Validé" | "Non validé" | null = null;
      if (published.length > 0 && avg !== null) {
        status = avg >= 10 ? "Validé" : "Non validé";
      }
      semesters.push({
        semester: sem,
        year,
        average: avg,
        status,
        hasNotes,
        creditsEarned: stats.earnedCredits,
        creditsTotal: stats.totalCredits,
      });
    }
  });

  return (
    <HistoriqueView
      pastYears={pastYears}
      initialYear={initialYear}
      program={voc.enteteMenu({ ...enteteArgs(student, st, "", ""), semestreNum: "" }).replace(/ • Semestre S$/, "") + " • Années antérieures"}
      formationLabel={voc.historiqueColonneFormation}
      formationValeur={student.program}
      semesters={semesters}
    />
  );
}
