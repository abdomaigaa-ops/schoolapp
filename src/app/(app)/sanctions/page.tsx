import { adapter } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import { getBrand } from "@/lib/brand";
import { periodeCouranteEtudiant } from "@/lib/inscription-courante";

import { assurerConvocationAutoEtudiant } from "@/features/discipline/server/discipline-service";
import { ABSENCES_RULES, politiqueDepuisMarque } from "@/lib/absences-rules";
import { SanctionsView } from "./sanctions-view";

export const metadata = { title: "Espace étudiant · Sanctions" };

export const dynamic = "force-dynamic";

export default async function SanctionsPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const voc = vocabulaire(brand.profilEtablissement);
  const st = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  const years = await adapter.getYears(student.id);
  const periode = await periodeCouranteEtudiant(student.id);
  const year = years[0] ?? periode.year;
  const semester = periode.semester;
  // Étape 4 LMD : pas de convocation automatique (politique.autoConvocation
  // vaut false pour UNIVERSITE_LMD). Le profil école garde son comportement.
  const politique = politiqueDepuisMarque(brand);
  let nonJustified = 0;
  const autoConvocation = politique?.autoConvocation ?? false;
  if (autoConvocation) {
    const absences = await adapter.getAbsences(student.id, year);
    nonJustified = absences.filter((a) => a.status === "NON_JUSTIFIEE").length;
  }
  const threshold = ABSENCES_RULES.disciplineThreshold;

  if (autoConvocation && nonJustified >= threshold) {
    await assurerConvocationAutoEtudiant(student.id, nonJustified, threshold);
  }

  const events = await adapter.getDisciplineEvents(student.id);

  // En-tête sur deux lignes depuis le libellé du profil :
  // filière / niveau d'un côté, année / semestre de l'autre.
  const parts = voc.entetePage(enteteArgs(student, st, year, semester)).split(" • ");
  const yearLine =
    parts.length >= 2 ? parts.slice(-2).join(" · ") : parts.join(" · ");
  const programLine = parts.length >= 2 ? parts.slice(0, -2).join(" · ") : "";

  return (
    <SanctionsView
      studentId={student.id}
      program={programLine}
      yearLine={yearLine}
      year={year}
      semester={semester}
      footerText={`${brand.appName} · Espace étudiant`}
      events={events}
    />
  );
}
