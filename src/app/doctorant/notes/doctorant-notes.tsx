"use client";

import { EspacePied } from "@/components/espace-pied";

import { useRouter } from "next/navigation";
import { TableScroller } from "@/components/table-scroller";

export type DoctorantEval = {
  id: string;
  intitule: string;
  ue: string;
  ueTitre: string;
  groupe: string;
  statut: string;
};

const codePropre = (ue: string) => ue.replace(/-/g, "");

/** Cohorte sans le préfixe « Groupe » : « Groupe MPI-2 » → « MPI-2 ». */
const cohortePropre = (groupe: string) => {
  const s = groupe.replace(/^groupe\s+/i, "").trim();
  return /^MPI/i.test(s) ? s : `MPI-${s}`;
};

const matiereCourte = (titre: string) => {
  const morceaux = titre.split(" et ");
  return morceaux.length > 1 ? morceaux[morceaux.length - 1].trim() : titre;
};

export function DoctorantNotesTable({
  evaluations,
  options,
}: {
  evaluations: DoctorantEval[];
  options: { annee: string; semestre: string };
}) {
  const router = useRouter();

  const vues = evaluations.reduce<DoctorantEval[]>((acc, ev) => {
    if (acc.some((e) => e.ue === ev.ue)) return acc;
    acc.push(ev);
    return acc;
  }, []);

  return (
    <>
      <header className="page-head flex items-start justify-between gap-3 border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
        <div className="min-w-0">
          <h1 className="page-title text-[1.25rem] font-bold leading-tight text-[#16202b] sm:text-[1.375rem]">
            Notes et évaluations
          </h1>
          <p className="muted mt-0.5 text-[12px] leading-snug text-[#5f7083] sm:text-[13px]">
            Consultation des évaluations et aperçu des feuilles de notes.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5 text-[11px] leading-tight text-[#68798b] sm:flex-row sm:items-center sm:gap-4 sm:text-[12px]">
          <p className="whitespace-nowrap">Année : <strong className="font-semibold text-[#16202b]">{options.annee}</strong></p>
          <p className="whitespace-nowrap">Semestre : <strong className="font-semibold text-[#16202b]">{options.semestre}</strong></p>
        </div>
      </header>

      {vues.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#26313d]">Aucune évaluation de TP à saisir.</p>
          <p className="muted mt-1">Seuls les groupes de TP dont vous êtes chargé apparaissent ici.</p>
        </div>
      ) : (
        <TableScroller
          cols={["15%", "17%", "29%", "18%", "16%", "20px"]}
          ariaLabel="Évaluations"
          tableClassName="notes-table teacher-notes"
          className="flex-1 min-h-0 border-b border-[var(--border)]"
          head={
            <tr>
              <th scope="col">Code</th>
              <th scope="col" className="col-module"><span className="lbl-s">Éval.</span><span className="lbl-l">Évaluation</span></th>
              <th scope="col" className="col-module">Matière</th>
              <th scope="col">Session</th>
              <th scope="col">Cohorte</th>
              <th scope="col"><span className="sr-only">Ouvrir</span></th>
            </tr>
          }
        >
          {vues.map((item) => (
            <tr
              key={item.id}
              role="button"
              tabIndex={0}
              title={`Ouvrir la feuille de notes : ${codePropre(item.ue)} · Travaux pratiques`}
              onClick={() => router.push(`/doctorant/notes/${encodeURIComponent(item.id)}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(`/doctorant/notes/${encodeURIComponent(item.id)}`);
                }
              }}
              className="cursor-pointer hover:bg-[#eef2f7]"
            >
              <td className="text-center text-xs font-semibold">{codePropre(item.ue)}</td>
              <td className="col-module font-semibold">Travaux pratiques</td>
              <td className="col-module col-matiere">{matiereCourte(item.ueTitre)}</td>
              <td className="text-center !whitespace-normal">Ordinaire</td>
              <td className="text-center">{cohortePropre(item.groupe)}</td>
              <td className="text-center">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#1B4B89"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="inline-block align-middle"
                >
                  <polyline points="9 6 15 12 9 18" />
                </svg>
              </td>
            </tr>
          ))}
        </TableScroller>
      )}
      <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-2 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          <EspacePied espace="doctorant" />
        </p>
      </footer>
    </>
  );
}
