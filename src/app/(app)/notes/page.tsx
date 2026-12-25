import { redirect } from "next/navigation";
import { adapter, average } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { SemesterPicker } from "./semester-picker";
import { getBrand } from "@/lib/brand";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import {
  anneeScolaireEnCours,
  exigencesParMatiere,
  lignesNotesEtudiant,
  matieresInscrites,
  semestresDuNiveau,
} from "@/lib/matieres";
import { estJuryActif } from "@/lib/jury";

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
  const anneeCourante = anneeScolaireEnCours();
  const years = await adapter.getYears(student.id);
  const annees = [...new Set([anneeCourante, ...years])];
  const params = (await searchParams) ?? {};
  const requestedYear = params.y;

  // Validation : l'année demandée doit être l'année en cours ou une année de notes.
  let year: string;
  if (requestedYear && annees.includes(requestedYear)) {
    year = requestedYear;
  } else if (requestedYear) {
    redirect("/historique");
  } else {
    year = anneeCourante;
  }

  const allGrades = await adapter.getGrades(student.id, year);
  // L'étudiant est inscrit aux deux semestres de son niveau (ex. Licence 2 :
  // S3 et S4). Pour une année passée, on garde les semestres de ses notes.
  const semestresNiveau = semestresDuNiveau(student.level);
  const semesters = (
    year === anneeCourante
      ? [...new Set([...semestresNiveau, ...allGrades.map((g) => g.semester)])]
      : [...new Set(allGrades.map((g) => g.semester))]
  ).sort();
  const semestresAffiches = semesters.length > 0 ? semesters : semestresNiveau;
  const requested = params.s;
  const semester =
    requested && semestresAffiches.includes(requested)
      ? requested
      : (semestresAffiches[0] ?? "S3");
  const gradesSemestre = allGrades.filter((g) => g.semester === semester);

  // Toutes les matières inscrites du semestre apparaissent, même sans note.
  const matieres = await matieresInscrites(year, semester);
  const exigences = await exigencesParMatiere([
    ...matieres.map((m) => m.code),
    ...gradesSemestre.map((g) => g.courseCode),
  ]);
  const grades = lignesNotesEtudiant({
    grades: gradesSemestre,
    matieres,
    exigences,
    year,
    semester,
  });
  const stats = average(grades);
  const decisionsJury = await estJuryActif(year, semester);

  const isPastYear = year !== anneeCourante;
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
          <SemesterPicker value={semester} options={semestresAffiches} />
        </div>
      </div>

      {grades.length === 0 ? (
        <p className="px-4 py-6 text-[0.875rem] text-[#5f7083]">
          Aucune matière inscrite pour ce semestre.
        </p>
      ) : isLMD ? (
        <NotesModulesView
          grades={grades}
          year={year}
          semester={semester}
          regles={regles}
          juryActif={decisionsJury}
        />
      ) : (
        <NotesView grades={grades} year={year} semester={semester} juryActif={decisionsJury} />
      )}

      {!isLMD && grades.length > 0 ? (
        <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6" style={{ marginTop: "auto" }}>
          <p className="text-[11px] leading-[15px] text-[#26313d]">
            Moyenne du semestre :{" "}
            <strong className="text-[12px] text-[#16202b]">
              {stats.average === null ? "—" : stats.average.toFixed(2)}
            </strong>{" "}
            / 20
            {decisionsJury ? ` · ${stats.validated} / ${grades.length} matières validées` : ""}
          </p>
          {decisionsJury ? (
            <p className="mt-0.5 text-[9.5px] leading-[13px] text-[#6b7b8c]" aria-label="Légende des statuts">
              <span style={{ color: "#166534", fontWeight: 700 }}>VO</span> = validé en session ordinaire ·{" "}
              <span style={{ color: "#0E7490", fontWeight: 700 }}>VRAT</span> = validé au rattrapage ·{" "}
              <span style={{ color: "#B91C1C", fontWeight: 700 }}>NV</span> = non validé · Ord. = session
              ordinaire · Rat. = rattrapage
            </p>
          ) : null}
        </footer>
      ) : null}
    </div>
  );
}
