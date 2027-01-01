"use client";

import { EspacePied } from "@/components/espace-pied";
import { EnTetePilote } from "@/components/en-tete-pilote";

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
  options: { annee: string | null; semestre: string | null };
}) {
  const router = useRouter();

  const vues = evaluations.reduce<DoctorantEval[]>((acc, ev) => {
    if (acc.some((e) => e.ue === ev.ue)) return acc;
    acc.push(ev);
    return acc;
  }, []);

  return (
    <>
      <EnTetePilote
        title="Notes et évaluations"
        subtitle="Liste des évaluations."
        backHref="/doctorant"
        backParent="Tableau de bord"
        right={
          <div className="flex shrink-0 flex-col items-end justify-center gap-0.5 text-right text-[11px] leading-tight text-[#5f7083] sm:text-[12px]">
            <span className="whitespace-nowrap">Année : {options.annee ?? "—"}</span>
            <span className="whitespace-nowrap">Semestre : <strong className="font-semibold text-[#16202b]">{options.semestre ?? "—"}</strong></span>
          </div>
        }
      />

      {vues.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#26313d]">Aucune évaluation de TP à saisir.</p>
          <p className="muted mt-1">Seuls les groupes de TP dont vous êtes chargé apparaissent ici.</p>
        </div>
      ) : (
        <TableScroller
          cols={["15%", "17%", "29%", "18%", "calc(16% - 8px)", "28px"]}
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
                  <path d="M16 4h2a2 2 0 0 1 2 2v2" />
                  <path d="M21.34 15.664a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />
                  <path d="M8 22H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                  <rect x="8" y="2" width="8" height="4" rx="1" />
                </svg>
              </td>
            </tr>
          ))}
        </TableScroller>
      )}
      <footer className="page-foot border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#5f7083]">
          <EspacePied espace="doctorant" />
        </p>
      </footer>
    </>
  );
}
