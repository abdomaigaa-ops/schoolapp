import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getEvaluationsTp, getMoi } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../doctorant-shell";
import { BoutonRetour } from "@/components/bouton-retour";
import { DoctorantNotesTable } from "./doctorant-notes";

export const dynamic = "force-dynamic";

export default async function DoctorantNotesPage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  const autorise = peut(moi.capacites, "notes.enregistrer", { type: "TP" });
  const evaluations = autorise ? await getEvaluationsTp(student) : [];

  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>
      <DoctorantNotesTable
          options={moi.options}
          evaluations={evaluations.map((ev) => ({
            id: ev.id,
            intitule: ev.intitule,
            ue: ev.ue,
            ueTitre: ev.ueTitre,
            groupe: ev.groupe,
            statut: ev.statut,
          }))}
        />
      </section>
    </DoctorantAppShell>
  );
}
