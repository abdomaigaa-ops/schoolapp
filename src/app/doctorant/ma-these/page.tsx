import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { requireStudent } from "@/lib/session";
import { getMaThese } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../doctorant-shell";
import { DoctorantFooter, EmptyState } from "../ui";

export const metadata = { title: "Espace doctorant · Ma thèse" };

export const dynamic = "force-dynamic";

export default async function DoctorantThesePage() {
  const student = await requireStudent();
  const these = await getMaThese(student);
  return (
    <DoctorantAppShell student={student}>
      <section className="page bg-white">
        <EnTetePilote
          title="Ma thèse"
          subtitle={`${student.studentNumber}${these ? ` · ${these.niveau_label}` : ""}`}
          backHref="/doctorant"
          backParent="Tableau de bord"
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 py-2 md:px-8">
          {!these ? (
            <div className="rounded-[6px] border border-[#dde1e8] bg-white">
              <EmptyState titre="Aucune thèse n'est associée à ce compte." />
            </div>
          ) : (
            <>
              <dl className="min-h-0 flex-1 divide-y divide-[#dde1e8] overflow-y-auto rounded-[6px] border border-[#dde1e8] bg-white">
                {[
                  ["Niveau", these.niveau_label],
                  ["Thèse", these.sujet],
                  ["Directeur de thèse", these.directeur],
                  ["Co-encadrants", these.co_encadrants.length ? these.co_encadrants.join(", ") : "Aucun"],
                  ["École doctorale", these.ecole_doctorale ?? "—"],
                  ["Statut", these.statut_label],
                  [
                    "Prochaine réunion",
                    these.prochaine_reunion
                      ? `${these.prochaine_reunion.date} à ${these.prochaine_reunion.debut} — ${these.prochaine_reunion.lieu}`
                      : "Aucune réunion programmée",
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="flex min-w-0 items-center justify-between gap-3 px-3.5 py-1.5">
                    <dt className="shrink-0 text-[13px] text-[#4b5563]">{k}</dt>
                    <dd className="min-w-0 break-words text-right text-[13px] font-semibold text-[#111827]">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex shrink-0 flex-wrap gap-2">
                <Link
                  href="/doctorant/ma-these/jalons"
                  className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#1b4a8a] px-4 text-[14px] font-semibold text-white hover:opacity-90"
                >
                  Voir les jalons et réunions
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
