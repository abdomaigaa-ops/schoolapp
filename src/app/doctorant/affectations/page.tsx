import { requireStudent } from "@/lib/session";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi } from "@/features/doctorant/server/moi";
import { TableScroller } from "@/components/table-scroller";
import { BoutonRetour } from "@/components/bouton-retour";
import { DoctorantAppShell } from "../doctorant-shell";
import { DoctorantFooter, EmptyState } from "../ui";

export const dynamic = "force-dynamic";

const STATUTS: Record<string, string> = {
  active: "Actif",
  a_venir: "À venir",
  terminee: "Terminée",
  revoquee: "Révoquée",
};

const codePropre = (ue: string) => ue.replace(/-/g, "");

const matiereCourte = (titre: string) => {
  const morceaux = titre.split(" et ");
  return morceaux.length > 1 ? morceaux[morceaux.length - 1].trim() : titre;
};

const groupeLabel = (groupe: string) =>
  groupe.toUpperCase().startsWith("MPI") ? groupe.toUpperCase() : `MPI-${groupe}`;

export default async function DoctorantAffectationsPage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  const autorise = peut(moi.capacites, "seances.voir");
  // Uniquement les TD/TP ; jamais de cours magistral pour un doctorant.
  const affectations = autorise
    ? moi.affectations.filter((a) => a.type === "TD" || a.type === "TP")
    : [];

  return (
    <DoctorantAppShell student={student}>
      <section className="page bg-white">
        <div className="px-4 pt-2 sm:px-6"><BoutonRetour href="/doctorant" /></div>
        <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
          <div className="min-w-0">
            <h1 className="page-title text-[1.125rem] font-bold leading-tight sm:text-[1.25rem]">Mes affectations</h1>
            <p className="muted text-[12px] leading-snug sm:text-[13px]">
              {affectations.length} affectation{affectations.length > 1 ? "s" : ""} · TD et TP
            </p>
          </div>
        </header>
        {affectations.length === 0 ? (
          <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <EmptyState
              titre="Aucune affectation active."
              texte={autorise ? "Vous n'êtes chargé d'aucun TD ni TP pour le moment." : "Aucune affectation ne vous est attribuée."}
            />
          </div>
        ) : (
          <TableScroller
            cols={["15%", "34%", "11%", "20%", "20%"]}
            className="flex-1 min-h-0 border-b border-[var(--border)] aff-table"
            tableClassName="notes-table"
            tableStyle={{ width: "100%", tableLayout: "fixed" }}
            ariaLabel="Mes affectations"
            head={
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Matière</th>
                <th scope="col">Type</th>
                <th scope="col">Groupe</th>
                <th scope="col">Statut</th>
              </tr>
            }
          >
            {affectations.map((a) => (
              <tr key={a.id}>
                <td className="aff-cell-code">{codePropre(a.ue)}</td>
                <td className="aff-cell-matiere">{matiereCourte(a.ueTitre)}</td>
                <td className="aff-cell-type">{a.type}</td>
                <td className="aff-cell-groupe">{a.groupes.map(groupeLabel).join(", ")}</td>
                <td className="aff-cell-statut">{STATUTS[a.statut] ?? a.statut}</td>
              </tr>
            ))}
          </TableScroller>
        )}
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
