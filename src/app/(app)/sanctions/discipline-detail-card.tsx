import type { ReactNode } from "react";
import Link from "next/link";
import type { DisciplineEvent } from "@/lib/adapter";
import type { AnnouncementCategory } from "@/lib/announcements";
import { IconeFichier } from "@/features/support-cours/components/icone-fichier";
import { ANNONCE_ACCENT, HighlightedBody } from "../annonces/annonce-style";

function dateStr(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 font-semibold text-[#16202b]">{label} :</dt>
      <dd className="min-w-0 flex-1 break-words text-[#26313d]">{children}</dd>
    </div>
  );
}

/**
 * Détail d'une sanction ou d'une convocation : même cadre qu'une annonce.
 * Coins arrondis (6 px), fin filet de couleur à gauche selon le statut, mots clés
 * colorés, puis le document officiel téléchargeable en bas.
 */
export function DisciplineDetailCard({
  e,
  downloadHref,
}: {
  e: DisciplineEvent;
  downloadHref: string;
}) {
  const isConvocation = e.kind === "CONVOCATION";
  const category: AnnouncementCategory = isConvocation
    ? e.statut === "Programmée" || e.statut === "Reportée"
      ? "EXAMENS"
      : "INFORMATION"
    : e.statut === "Active"
    ? "URGENT"
    : "INFORMATION";
  const tone = ANNONCE_ACCENT[category];

  const mainText = isConvocation
    ? e.statut === "Programmée" || e.statut === "Reportée"
      ? `Votre présence est obligatoire. En cas d'empêchement, contactez la scolarité${
          e.deadline ? ` avant le ${dateStr(e.deadline)}` : ""
        }.`
      : e.statut === "Annulée"
      ? "Cette convocation est annulée."
      : "Cette convocation a été tenue."
    : `Décision : ${e.decision}`;

  const docName = isConvocation
    ? `Convocation officielle${e.ref ? ` (${e.ref})` : ""}.pdf`
    : `Décision officielle${e.ref ? ` (${e.ref})` : ""}.pdf`;

  return (
    <article className="relative overflow-hidden rounded-[6px] border border-[#E1E7EE] bg-white shadow-[0_1px_4px_rgba(27,79,143,0.05)]">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: tone.line }} />

      <div className="px-5 py-5">
        <p className="text-[12px] font-semibold" style={{ color: tone.accent }}>
          {isConvocation ? "Convocation" : "Sanction"} · {e.statut}
        </p>
        <div className="mt-1.5">
          <HighlightedBody text={mainText} category={category} />
        </div>

        <dl className="mt-4 space-y-1.5 border-t border-[#EEF2F6] pt-3 text-[13px] leading-[19px]">
          {e.ref && <Row label="Référence">{e.ref}</Row>}

          {isConvocation ? (
            <>
              <Row label="Date">
                {dateStr(e.date)} à {e.heure}
              </Row>
              <Row label="Lieu">{e.lieu}</Row>
              {e.origine && (
                <Row label="Origine">
                  {e.origine}
                  {e.autoFromAbsences && (
                    <>
                      {" "}
                      <Link href="/absences" className="font-semibold text-[#1B4F8F]">
                        Voir mes absences ›
                      </Link>
                    </>
                  )}
                </Row>
              )}
              {e.convenedBy && <Row label="Convoqué(e) par">{e.convenedBy}</Row>}
              {e.notifiedAt && <Row label="Notifiée le">{dateStr(e.notifiedAt)}</Row>}
              {e.deadline && <Row label="Date limite">{dateStr(e.deadline)}</Row>}
            </>
          ) : (
            <>
              <Row label="Date">{dateStr(e.date)}</Row>
              {(e.startDate || e.endDate) && (
                <Row label="Période">
                  {e.startDate ? dateStr(e.startDate) : "—"}
                  {e.endDate ? ` au ${dateStr(e.endDate)}` : ""}
                </Row>
              )}
              {e.appealDelay && <Row label="Délai de recours">{e.appealDelay}</Row>}
            </>
          )}
        </dl>

        {!isConvocation && e.detailedMotif && (
          <p className="mt-3 text-[13px] leading-[19px] text-[#26313d]">
            <span className="font-semibold text-[#16202b]">Motif détaillé : </span>
            {e.detailedMotif}
          </p>
        )}
      </div>

      {/* Document officiel : même présentation que la pièce jointe d'une annonce */}
      <div className="flex items-center gap-3 border-t border-[#E5EAF1] bg-[#F7FAFD] px-5 py-3">
        <IconeFichier nom={docName} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-[#16202b]">{docName}</span>
          <span className="block text-[12px] text-[#5f7083]">PDF</span>
        </span>
        <a
          href={downloadHref}
          download
          aria-label={`Télécharger ${docName}`}
          title="Télécharger"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center bg-[#1B4F8F] text-white"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12" />
            <path d="M7 11l5 5 5-5" />
            <path d="M5 21h14" />
          </svg>
        </a>
      </div>
    </article>
  );
}
