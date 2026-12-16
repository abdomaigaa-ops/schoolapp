import { redirect } from "next/navigation";
import { adapter, average } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { SemesterPicker } from "./semester-picker";
import { getBrand } from "@/lib/brand";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";

function entetePageDe(
  brand: VBrand,
  student: { program: string; level: string },
  annee: string,
  semestre: string,
  semestreNum: string | null,
): string {
  const voc = vocabulaire(brand.profilEtablissement);
  const st = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  return voc.entetePage({
    faculteCode: st.faculte.code,
    niveauLibelle: st.niveau.libelle,
    parcoursCode: st.parcours.code,
    parcoursLibelle: st.parcours.libelle,
    programme: student.program,
    niveau: student.level,
    annee,
    semestreNum: semestreNum ?? semestre.replace(/^S/, ""),
  });
}
type VBrand = Awaited<ReturnType<typeof getBrand>>;

import { NotesView } from "./notes-view";
import { NotesModulesView } from "./notes-modules-view";
import { reglesDepuisMarque } from "@/lib/modules";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function NotesPage({
  searchParams,
}: {
  searchParams?: Promise<{ s?: string; y?: string }>;
}) {
  const student = await requireStudent();
  const brand = await getBrand();
  const vocNotes = vocabulaire(brand.profilEtablissement);
  const stNotes = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  const years = await adapter.getYears(student.id);
  const params = (await searchParams) ?? {};
  const requestedYear = params.y;

  // Validation : l'année demandée doit être une année où l'étudiant était inscrit.
  let year: string;
  if (requestedYear && years.includes(requestedYear)) {
    year = requestedYear;
  } else if (requestedYear) {
    redirect("/historique");
  } else {
    year = years[0] ?? "2026/2027";
  }

  const allGrades = await adapter.getGrades(student.id, year);
  const semesters = [...new Set(allGrades.map((g) => g.semester))].sort();
  const requested = params.s;
  const semester =
    requested && semesters.includes(requested)
      ? requested
      : (semesters[0] ?? "S3");
  const grades = allGrades.filter((g) => g.semester === semester);
  const stats = average(grades);

  const isPastYear = year !== (years[0] ?? year);
  const backHref = isPastYear ? `/historique?y=${encodeURIComponent(year)}` : "/historique";

  const isLMD = brand.profilEtablissement === "UNIVERSITE_LMD";
  const regles = reglesDepuisMarque(brand);

  return (
    <div className="page bg-white">
      <div className="page-head notes-toolbar px-4 pb-2 pt-3">
        {isPastYear ? (
          <Link
            href={backHref}
            className="mb-1 inline-flex items-center text-[0.8125rem] font-semibold text-[#1B4F8F]"
            style={{ minHeight: 44 }}
          >
            ‹ Historique
          </Link>
        ) : null}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="page-title">Notes &amp; Résultats</h1>
            <p className="muted mt-0.5">
              {vocNotes.entetePage(enteteArgs(student, stNotes, year, semester))}
            </p>
          </div>
          <SemesterPicker value={semester} options={semesters} />
        </div>
      </div>

      {grades.length === 0 ? (
        <p className="px-4 py-6 text-[0.875rem] text-[#5f7083]">
          Aucune note publiée pour ce semestre.
        </p>
      ) : isLMD ? (
        <NotesModulesView
          grades={grades}
          year={year}
          semester={semester}
          regles={regles}
          separateurDecimal={vocNotes.separateurDecimal}
        />
      ) : (
        <NotesView grades={grades} year={year} semester={semester} />
      )}

      {!isLMD ? (
        <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-3 text-center sm:px-6" style={{ marginTop: "auto" }}>
          <p className="text-[0.75rem] text-[#26313d]">
            Moyenne du semestre :{" "}
            <strong className="text-[0.8125rem] text-[#16202b]">
              {stats.average === null ? "—" : stats.average.toFixed(2)}
            </strong>{" "}
            / 20
          </p>
          <p className="mt-0.5 text-[0.75rem] text-[#5f6b7a]">
            {stats.validated} / {grades.length} matières validées
          </p>
          <p className="mt-1 text-[0.6875rem] leading-snug text-[#6b7b8c]" aria-label="Légende des statuts">
            <span style={{ color: "#166534", fontWeight: 700 }}>VO</span> = validé en session ordinaire ·{" "}
            <span style={{ color: "#0E7490", fontWeight: 700 }}>VRAT</span> = validé au rattrapage ·{" "}
            <span style={{ color: "#B91C1C", fontWeight: 700 }}>NV</span> = non validé · Ord. = session
            ordinaire · Rat. = rattrapage
          </p>
        </footer>
      ) : null}
    </div>
  );
}
