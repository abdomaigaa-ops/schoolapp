import Link from "next/link";
import type { AnnouncementView } from "@/lib/announcements";
import { IconeFichier } from "@/features/support-cours/components/icone-fichier";
import { ANNONCE_ACCENT, HighlightedBody } from "./annonce-style";

/**
 * Détail d'une annonce : cadre blanc aux coins arrondis (6 px), un fin filet de
 * couleur à gauche selon la criticité, mots clés et dates dans cette même couleur.
 * Pièce jointe téléchargeable en bas, puis action éventuelle.
 */
export function AnnonceDetailCard({ a, downloadHref }: { a: AnnouncementView; downloadHref: string }) {
  const p = ANNONCE_ACCENT[a.category];
  return (
    <article
      className="relative overflow-hidden rounded-[6px] border border-[#E1E7EE] bg-white shadow-[0_1px_4px_rgba(27,79,143,0.05)]"
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: p.line }} />

      <div className="px-5 py-5">
        <HighlightedBody text={a.body} category={a.category} />
      </div>

      {a.attachment && (
        <div className="flex items-center gap-3 border-t border-[#E5EAF1] bg-[#F7FAFD] px-5 py-3">
          <IconeFichier nom={a.attachment.name} size={44} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-[#16202b]">{a.attachment.name}</span>
            <span className="block text-[12px] text-[#5f7083]">
              PDF{a.attachment.sizeKb ? ` · ${a.attachment.sizeKb} Ko` : ""}
            </span>
          </span>
          <a
            href={downloadHref}
            download
            aria-label={`Télécharger ${a.attachment.name}`}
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
      )}

      {a.action && (
        <div className="border-t border-[#E5EAF1] px-5 py-3">
          <Link href={a.action.url} className="inline-flex items-center gap-1 text-[14px] font-semibold text-[#1B4F8F]">
            {a.action.label} <span aria-hidden="true">›</span>
          </Link>
        </div>
      )}
    </article>
  );
}
