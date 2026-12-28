import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi } from "@/features/doctorant/server/moi";
import { SurveillancesListeView } from "@/features/surveillances/components/surveillances-ui";
import { DoctorantAppShell } from "../doctorant-shell";
import { BoutonRetour } from "@/components/bouton-retour";
import { DoctorantFooter } from "../ui";

export const dynamic = "force-dynamic";

export default async function DoctorantSurveillancesPage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  const autorise = peut(moi.capacites, "examens.surveiller", {}, { portee: "surveillance" });
  const liste = autorise
    ? [...moi.surveillances].sort((a, b) => `${a.date}${a.debut}`.localeCompare(`${b.date}${b.debut}`))
    : [];
  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>
        <SurveillancesListeView
          basePath="/doctorant/surveillances"
          titre="Surveillances"
          sousTitre={`${liste.length} session${liste.length > 1 ? "s" : ""} affectée${liste.length > 1 ? "s" : ""}`}
          liste={liste}
          texteVide="Aucune surveillance affectée. Les sessions d'examen qui vous sont confiées apparaissent ici."
        />
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
