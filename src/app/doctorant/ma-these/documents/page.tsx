import Link from "next/link";
import { BoutonRetour } from "@/components/bouton-retour";
import { requireStudent } from "@/lib/session";
import { getMaThese } from "@/features/doctorant/server/moi";
import { getDocumentsViewEtudiant } from "@/features/encadrement/server/documents-service";
import { DoctorantAppShell } from "../../doctorant-shell";
import { DoctorantFooter, EmptyState, PageHead } from "../../ui";
import { DoctorantDocumentsView } from "./documents-view";

export const dynamic = "force-dynamic";

function premier(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
}

export default async function DoctorantDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await requireStudent();
  const sp = await searchParams;
  const dossierParam = premier(sp.dossier).trim() || null;
  const [these, view] = await Promise.all([
    getMaThese(student),
    getDocumentsViewEtudiant(student.id, dossierParam),
  ]);
  const contexte = these
    ? `${student.firstName} ${student.lastName} · ${these.niveau_label}`
    : `${student.firstName} ${student.lastName} · ${student.studentNumber}`;

  return (
    <DoctorantAppShell student={student}>
      <section className="page bg-white">
        {!view ? (
          <>
            <PageHead
              titre="Documents de la thèse"
              sousTitre={these ? `${these.niveau_label} · ${these.directeur}` : student.studentNumber}
              action={
                <BoutonRetour href="/doctorant/ma-these" />
              }
            />
            <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8">
              <div className="rounded-[6px] border border-[#dde1e8] bg-white">
                <EmptyState titre="Aucune thèse n'est associée à ce compte." />
              </div>
            </div>
            <DoctorantFooter />
          </>
        ) : (
          <>
            <DoctorantDocumentsView
              key={dossierParam ?? "racine"}
              initialView={view}
              contexte={contexte}
            />
            <DoctorantFooter />
          </>
        )}
      </section>
    </DoctorantAppShell>
  );
}
