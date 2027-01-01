import Link from "next/link";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { requireStudent } from "@/lib/session";
import { getMaThese } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../../doctorant-shell";
import { DoctorantFooter, EmptyState, StatutPuce, dateFr } from "../../ui";
import { repondreReunionAction } from "../../actions";

export const metadata = { title: "Espace doctorant · Réunions" };

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantReunionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const sp = await searchParams;
  const these = await getMaThese(student);
  const reunions = these?.reunions ?? [];
  const ok = premier(sp.ok) === "1";
  const erreur = premier(sp.erreur);
  return (
    <DoctorantAppShell student={student}>
      <section className="page">
        <EnTetePilote
          title="Réunions de thèse"
          subtitle="Réunions proposées par votre directeur ou vos co-encadrants"
          backHref="/doctorant/ma-these"
          backParent="Ma thèse"
        />
        <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-8">
          <div className="w-full space-y-2.5">
            {ok ? (
              <p role="status" className="rounded-[6px] bg-[#dfe8f7] px-4 py-2.5 text-sm font-medium text-[#1b4a8a]">
                Votre réponse a été transmise au directeur.
              </p>
            ) : null}
            {erreur ? (
              <p role="alert" className="rounded-[6px] bg-[#fdecea] px-4 py-2.5 text-sm font-medium text-[#c62828]">
                {erreur}
              </p>
            ) : null}
            {reunions.length === 0 ? (
              <div className="rounded-[6px] border border-[#dde1e8] bg-white">
                <EmptyState titre="Aucune réunion proposée." />
              </div>
            ) : (
              reunions.map((r) => (
                <article key={r.id} className="rounded-[6px] border border-[#dde1e8] bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-[#111827]">
                        {dateFr(r.date)} · {r.debut}–{r.fin}
                      </p>
                      <p className="mt-0.5 break-words text-sm text-[#4b5563]">
                        {r.lieu} · {r.ordre_du_jour || "Réunion de thèse"}
                      </p>
                    </div>
                    <StatutPuce label={r.statut_label} />
                  </div>
                  {r.statut === "proposee" ? (
                    <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-[#dde1e8] pt-3">
                      <form action={repondreReunionAction.bind(null, r.id, "confirmer")}>
                        <button
                          type="submit"
                          className="inline-flex min-h-11 items-center justify-center rounded-[12px] bg-[#1b4a8a] px-5 text-base font-semibold text-white hover:opacity-90"
                        >
                          Confirmer
                        </button>
                      </form>
                      <form action={repondreReunionAction.bind(null, r.id, "refuser")} className="flex flex-wrap items-end gap-2">
                        <label className="flex flex-col gap-1 text-[13px] text-[#4b5563]">
                          Motif du refus
                          <input
                            type="text"
                            name="motif"
                            required
                            className="h-11 w-64 max-w-full rounded-[12px] border border-[#8a93a6] bg-white px-3 text-base text-[#111827]"
                          />
                        </label>
                        <button
                          type="submit"
                          className="inline-flex min-h-11 items-center justify-center rounded-[12px] border border-[#8a93a6] bg-white px-5 text-base font-semibold text-[#1b4a8a] hover:bg-[#f6f8fb]"
                        >
                          Refuser
                        </button>
                      </form>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </div>
        </div>
        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
