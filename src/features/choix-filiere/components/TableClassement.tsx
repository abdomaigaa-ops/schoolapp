import type { Filiere } from "../domain/types";
import { formatRang } from "../domain/format";
import { ChevronsOrdre } from "./ChevronsOrdre";
import { TableScroller } from "@/components/table-scroller";

type Props = {
  filieres: Filiere[];
  bloque: boolean;
  flash: string[];
  onDeplacer: (index: number, sens: -1 | 1) => void;
};

/** Tableau pleine largeur, sans cadre : en-tête fixe hors scroller, lignes de 64 px. */
export function TableClassement({ filieres, bloque, flash, onDeplacer }: Props) {
  return (
    <TableScroller
      cols={["15%", "57%", "28%"]}
      tableClassName="w-full table-fixed border-collapse"
      ariaLabel="Classement des filières"
      className="cf-table bleed border-y border-[#D6DDE6]"
      head={
        <tr>
          <th className="h-10 bg-[#dbe6f2] px-1.5 text-center text-[13px] font-semibold text-[#1c3552]">
            Rang
          </th>
          <th className="entete-v h-10 bg-[#dbe6f2] px-2 text-center text-[13px] font-semibold text-[#1c3552]">
            Filière
          </th>
          <th className="entete-v h-10 bg-[#dbe6f2] px-1.5 text-center text-[13px] font-semibold text-[#1c3552]">
            Ordre
          </th>
        </tr>
      }
    >
      {filieres.map((f, i) => (
        <tr
          key={f.id}
          data-filiere={f.id}
          className={`h-16 ${i % 2 === 0 ? "bg-white" : "bg-[#FAF8F3]"} ${flash.includes(f.id) ? "ligne-deplacee" : ""}`}
        >
          <td className="h-16 px-1.5 text-center text-[14px] font-bold text-[#10233f]">{formatRang(i)}</td>
          <td className="cellule-v h-16 px-2 text-left text-[14px] font-medium leading-tight text-[#10233f]">
            {f.nom}
          </td>
          <td className="cellule-v h-16 px-1 py-0 text-center">
            <div className="flex items-center justify-center">
              <ChevronsOrdre
                nom={f.nom}
                premier={i === 0}
                dernier={i === filieres.length - 1}
                bloque={bloque}
                onDeplacer={(sens) => onDeplacer(i, sens)}
              />
            </div>
          </td>
        </tr>
      ))}
    </TableScroller>
  );
}
