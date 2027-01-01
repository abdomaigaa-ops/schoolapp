import { adapter } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import { getBrand } from "@/lib/brand";
import { periodeCouranteEtudiant } from "@/lib/inscription-courante";

import { getDemandesDocumentEtudiant, getPeriodeDocumentsEtudiant } from "@/features/documents/server/document-service";
import { toDocumentRow } from "@/lib/documents";
import { DocumentsView } from "./documents-view";

export const metadata = { title: "Espace étudiant · Documents" };

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const voc = vocabulaire(brand.profilEtablissement);
  const st = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  const years = await adapter.getYears(student.id);
  const periode = await periodeCouranteEtudiant(student.id);
  const year = years[0] ?? periode.year;

  // Années et semestres de l'étudiant en une seule requête (formulaire).
  const gradeRows = await getPeriodeDocumentsEtudiant(student.id);
  const byYear = new Map<string, string[]>();
  for (const row of gradeRows) {
    const list = byYear.get(row.year) ?? [];
    if (!list.includes(row.semester)) list.push(row.semester);
    byYear.set(row.year, list);
  }
  const periods = [...byYear.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([y, sems]) => ({
      year: y,
      semesters: sems.sort(),
      finished: y !== year,
    }));

  const semesters = (byYear.get(year) ?? []).slice().sort();
  const semester = periode.semester || semesters[0] || "";

  // Une seule requête (pas de N+1), tri par demande la plus récente.
  const requests = await getDemandesDocumentEtudiant(student.id);

  return (
    <DocumentsView
      program={voc.entetePage(enteteArgs(student, st, year, semester))}
      year={year}
      semester={semester}
      years={years}
      periods={periods}
      initialRows={requests.map(toDocumentRow)}
      conventionStageActive={brand.extra?.conventionStage !== false}
    />
  );
}
