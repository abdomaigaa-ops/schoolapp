import Link from "next/link";
import { requireStudent } from "@/lib/session";
import { getMaThese } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../../doctorant-shell";
import { DoctorantFooter, EmptyState, InfoBanner, PageHead, StatutPuce } from "../../ui";

export const dynamic = "force-dynamic";

export default async function DoctorantJalonsPage() {
  const student = await requireStudent();
  const these = await getMaThese(student);
  return (
    <DoctorantAppShell student={student}>
      <section className="page bg-white">
        <PageHead
          titre="Jalons et réunions"
          sousTitre={these ? `${these.niveau_label} · ${these.directeur}` : student.studentNumber}
          action={
            <Link href="/doctorant/ma-these" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-[#1b4a8a] underline">
              Retour
            </Link>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden px-4 py-2 md:px-8">
          {!these ? (
            <div className="rounded-[6px] border border-[#dde1e8] bg-white">
              <EmptyState titre="Aucune thèse n'est associée à ce compte." />
            </div>
          ) : (
            <>
              <InfoBanner>
                Documents, jalons et réunions : accessibles au directeur, aux co-encadrants et à l&apos;encadré. Messages : visibles uniquement par leurs destinataires.
              </InfoBanner>

              <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[6px] border border-[#dde1e8] bg-white">
                <header className="shrink-0 bg-[#edf0f5] px-4 py-2">
                  <h2 className="text-[13px] font-bold text-[#16202b]">Jalons de la thèse</h2>
                </header>
                {these.jalons.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-[#4b5563]">Aucun jalon défini.</p>
                ) : (
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead className="sticky top-0 z-[1] bg-white">
                        <tr className="border-b border-[#dde1e8] text-[11px] uppercase tracking-wide text-[#4b5563]">
                          <th scope="col" className="px-4 py-1.5 font-semibold">Jalon</th>
                          <th scope="col" className="px-4 py-1.5 font-semibold">Échéance</th>
                          <th scope="col" className="px-4 py-1.5 text-right font-semibold">Statut</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#dde1e8]">
                        {these.jalons.map((j) => (
                          <tr key={j.id}>
                            <td className="break-words px-4 py-1.5 font-medium text-[#111827]">{j.intitule}</td>
                            <td className="whitespace-nowrap px-4 py-1.5 text-[12px] text-[#4b5563]">{j.date_label}</td>
                            <td className="px-4 py-1.5 text-right">
                              <StatutPuce label={j.fait ? "Terminé" : "À venir"} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="mt-auto grid shrink-0 grid-cols-3 gap-2 pt-1">
                <Link
                  href="/doctorant/ma-these/documents"
                  className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-[#8a93a6] bg-white px-3.5 text-[13px] font-semibold text-[#1b4a8a] hover:bg-[#f6f8fb]"
                >
                  Documents
                </Link>
                <Link
                  href="/doctorant/ma-these/reunions"
                  className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-[#8a93a6] bg-white px-3.5 text-[13px] font-semibold text-[#1b4a8a] hover:bg-[#f6f8fb]"
                >
                  Réunions
                </Link>
                <Link
                  href="/doctorant/messages"
                  className="inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-[#1b4a8a] px-3.5 text-[13px] font-semibold text-white hover:opacity-90"
                >
                  Messages
                </Link>
              </div>
            </>
          )}
        </div>
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
