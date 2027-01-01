import { forbidden, notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getEvaluationTp, getMoi } from "@/features/doctorant/server/moi";
import { peut } from "@/features/doctorant/domain/capacites";
import { DoctorantAppShell } from "../../doctorant-shell";
import { DoctorantNoteSheet } from "../doctorant-note-sheet";

export const metadata = { title: "Espace doctorant · Évaluation" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantNoteSheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ evaluationId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const { evaluationId } = await params;
  const sp = await searchParams;
  const moi = await getMoi(student);
  const ok = premier(sp.ok) === "1";
  const soumis = premier(sp.soumis) === "1";
  const erreur = premier(sp.erreur);
  if (!peut(moi.capacites, "notes.enregistrer", { type: "TP" })) forbidden();
  const ev = await getEvaluationTp(student, evaluationId);
  if (!ev) notFound();

  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <DoctorantNoteSheet ev={ev} ok={ok} soumis={soumis} erreur={erreur} />
      </section>
    </DoctorantAppShell>
  );
}
