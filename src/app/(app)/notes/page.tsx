import { redirect } from "next/navigation";
import { adapter, average } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { SemesterPicker } from "./semester-picker";
import { getBrand } from "@/lib/brand";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import {
  exigencesParMatiere,
  inscriptionsEtudiant,
  lignesNotesEtudiant,
  matieresInscritesPourEtudiant,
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
import { MESSAGE_REGLES_ABSENTES, validerReglesDepuisMarque } from "@/lib/modules";
import { EnTetePilote } from "@/components/en-tete-pilote";

export const metadata = { title: "Espace étudiant · Notes" };

export const dynamic = "force-dynamic";

export default async function NotesPage({
  searchParams,
}: {
  searchParams?: Promise<{ s?: string; y?: string }>;
}) {
  const student = await requireStudent();
  const brand = await getBrand();
  const vocNotes = vocabulaire(brand.profilEtablissement);
  const years = await adapter.getYears(student.id);
  const params = (await searchParams) ?? {};
  const requestedYear = params.y;

  // Années : inscriptions centrales et années de résultats. Aucune année inventée.
  let year: string;
  if (requestedYear && years.includes(requestedYear)) {
    year = requestedYear;
  } else if (requestedYear) {
    redirect("/historique");
  } else {
    year = years[0] ?? "";
  }

  // Inscription annuelle : formation, niveau, année, semestres et groupes.
  const inscriptions = await inscriptionsEtudiant(student.id);
  const inscriptionsAnnee = year ? inscriptions.filter((i) => i.anneeCode === year) : [];
  const inscription = inscriptionsAnnee[0] ?? null;
  const stNotes = structureEtudiant(
    {
      program: inscription ? `${inscription.formationCode} — ${inscription.formationLibelle}` : student.program,
      level: inscription ? inscription.niveauLibelle : student.level,
    },
    brand.profilEtablissement,
    brand.extra?.structure as never,
  );

  const allGrades = year ? await adapter.getGrades(student.id, year) : [];
  // Semestres : ceux du niveau de l'inscription centrale, sinon ceux des notes.
  const semestresInscription = [
    ...new Set(inscriptionsAnnee.flatMap((i) => i.semestres.map((s) => s.code))),
  ];
  const semesters = (semestresInscription.length > 0
    ? semestresInscription
    : [...new Set(allGrades.map((g) => g.semester))]
  ).sort();
  const requested = params.s;
  const semester =
    requested && semesters.includes(requested)
      ? requested
      : (semesters[0] ?? "");

  // Toutes les matières inscrites du semestre apparaissent, même sans note.
  const matieres = await matieresInscritesPourEtudiant(student.id, year, semester);
  const codesMatiere = new Set(matieres.map((m) => m.code));
  const gradesSemestre = allGrades.filter(
    (g) => g.semester === semester && (codesMatiere.size === 0 || codesMatiere.has(g.courseCode)),
  );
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
  const decisionsJury = year && semester ? await estJuryActif(year, semester) : false;

  const isPastYear = year !== "" && year !== years[0];
  const backHref = isPastYear ? `/historique?y=${encodeURIComponent(year)}` : "/tableau-de-bord";
  const backParent = isPastYear ? "Historique" : "Tableau de bord";

  const isLMD = brand.profilEtablissement === "UNIVERSITE_LMD";
  const resultatRegles = validerReglesDepuisMarque(brand);
  const regles = resultatRegles.ok ? resultatRegles.regles : null;

  return (
    <div className="page bg-white">
      <EnTetePilote
        title="Notes & Résultats"
        subtitle={vocNotes.entetePage(enteteArgs(student, stNotes, year, semester))}
        backHref={backHref}
        backParent={backParent}
        right={semesters.length > 0 ? <SemesterPicker value={semester} options={semesters} /> : undefined}
      />

      {grades.length === 0 ? (
        <p className="px-4 py-6 text-[0.875rem] text-[#5f7083]">
          Aucune matière inscrite pour ce semestre.
        </p>
      ) : isLMD && !regles ? (
        <p role="alert" className="px-4 py-6 text-[0.875rem] font-medium text-[#c62828]">
          {MESSAGE_REGLES_ABSENTES}
        </p>
      ) : isLMD && regles ? (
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
