"use client";

import { EspacePied } from "@/components/espace-pied";
import { EnTetePilote } from "@/components/en-tete-pilote";

import { useRouter } from "next/navigation";
import { TableScroller } from "@/components/table-scroller";
import type { FeuilleEvaluation } from "./types";
import { libellePeriode } from "@/lib/periode";

/** Libellé de l'évaluation : le nom de la matière est déjà dans sa colonne. */
function libelleEvaluation(intitule: string): string {
  if (/^TP\b/i.test(intitule)) return "Travaux pratiques";
  if (/rattrapage/i.test(intitule)) {
    const sansSession = intitule.replace(/\s*[—–-]\s*rattrapage\s*$/i, "").trim();
    return sansSession || "Rattrapage";
  }
  return intitule;
}

/** Cohorte sans le préfixe « Groupe » : « Groupe MPI-2 » → « MPI-2 ». */
function libelleCohorte(groupe: string): string {
  return groupe.replace(/^groupe\s+/i, "").trim();
}

export function TeacherNotesTable({ evaluations }: { evaluations: readonly FeuilleEvaluation[] }) {
  const router = useRouter();

  return (
    <>
      <EnTetePilote
        title="Notes et évaluations"
        subtitle="Liste des évaluations."
        backHref="/enseignant"
        backParent="Tableau de bord"
        right={
          <div className="flex shrink-0 flex-col items-end justify-center gap-0.5 text-right text-[11px] leading-tight text-[#5f7083] sm:text-[12px]">
            <span className="whitespace-nowrap">Année : {libellePeriode(evaluations.map((e) => e.year))}</span>
            <span className="whitespace-nowrap">Semestre : <strong className="font-semibold text-[#16202b]">{libellePeriode(evaluations.map((e) => e.semester))}</strong></span>
          </div>
        }
      />

      {evaluations.length === 0 ? (
        <div className="flex-1 bg-white">
          <p className="py-10 text-center text-[13px] text-[#5f7083]">
            Aucune feuille de notes ne vous est affectée pour ce semestre.
          </p>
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
        {evaluations.map((item) => (
          <tr
            key={item.id}
            role="button"
            tabIndex={0}
            title={`Ouvrir la feuille de notes : ${item.code} · ${libelleEvaluation(item.evaluation)}`}
            onClick={() => router.push(`/enseignant/notes/${item.id}`)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                router.push(`/enseignant/notes/${item.id}`);
              }
            }}
            className="cursor-pointer hover:bg-[#eef2f7]"
          >
            <td className="text-center text-xs font-semibold">{item.code.replace(/-/g, "")}</td>
            <td className="col-module font-semibold">{libelleEvaluation(item.evaluation)}</td>
            <td className="col-module col-matiere">{item.course}</td>
            <td className="text-center !whitespace-normal">{item.session}</td>
            <td className="text-center">{libelleCohorte(item.group)}</td>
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
          <EspacePied espace="enseignant" />
        </p>
      </footer>
    </>
  );
}
