import io

def edit(path, reps):
    s = io.open(path, encoding='utf-8').read()
    for old, new in reps:
        if old not in s:
            raise SystemExit('MISSING in ' + path + ': ' + repr(old[:70]))
        s = s.replace(old, new, 1)
    io.open(path, 'w', encoding='utf-8').write(s)

# 1 support list
edit('src/app/(app)/support-de-cours/page.tsx', [
    ('import { StudentFooter } from "@/components/student-footer";',
     'import { StudentFooter } from "@/components/student-footer";\nimport { EnTetePilote } from "@/components/en-tete-pilote";'),
    ('''      <header className="page-head px-4 pb-3 pt-3 md:px-8">
        <h1 className="page-title text-[1.5rem] font-bold leading-tight text-[#16202b] md:text-[1.875rem]">
          Supports de cours
        </h1>
        <p className="muted mt-0.5 text-[0.875rem] text-[#5f7083]">
          {count} mati\u00e8re{count > 1 ? "s" : ""}
        </p>
      </header>''',
     '''      <EnTetePilote
        title="Supports de cours"
        subtitle={`${count} mati\u00e8re${count > 1 ? "s" : ""}`}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
      />'''),
])

# 2 support course page props
edit('src/app/(app)/support-de-cours/[courseId]/page.tsx', [
    ('''      basePath="/support-de-cours"
      downloadBase="/api/etudiant/support-de-cours"''',
     '''      basePath="/support-de-cours"
      rootBackHref="/tableau-de-bord"
      rootBackParent="Tableau de bord"
      downloadBase="/api/etudiant/support-de-cours"'''),
])

# 3 course view
edit('src/features/support-cours/components/course-view.tsx', [
    ('import Link from "next/link";', 'import { EnTetePilote } from "@/components/en-tete-pilote";'),
    ('''  basePath = "/enseignant/support-de-cours",
  downloadBase = "/api/enseignant/support-de-cours",''',
     '''  basePath = "/enseignant/support-de-cours",
  rootBackHref,
  rootBackParent,
  downloadBase = "/api/enseignant/support-de-cours",'''),
    ('''  basePath?: string;
  downloadBase?: string;''',
     '''  basePath?: string;
  rootBackHref?: string;
  rootBackParent?: string;
  downloadBase?: string;'''),
    ('''      {dossier ? (
        <header className="page-head flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 pb-1 pt-1 md:px-8">
          <Link
            href={backHref}
            className="inline-flex min-h-8 shrink-0 items-center text-[13px] font-medium text-[#1B4B89] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
          >
            \u2039 {backLabel}
          </Link>
          <h1 className="min-w-0 break-words text-[1.125rem] font-bold leading-tight text-[#16202b] md:text-[1.25rem]">
            {dossier.name}
          </h1>
          <p className="muted w-full text-[12px] leading-snug text-[#5f7083]">
            {course.title} \u00b7 {accordElement(view.totalChildren)}
          </p>
        </header>
      ) : (
        <header className="page-head flex items-center gap-3 px-4 pb-1 pt-1 md:px-8">
          <Link
            href={basePath}
            className="inline-flex min-h-8 shrink-0 items-center text-[13px] font-medium text-[#1B4B89] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
          >
            \u2039 Mes mati\u00e8res
          </Link>
          <h1 className="min-w-0 truncate text-[1.125rem] font-bold leading-tight text-[#16202b] md:text-[1.25rem]">
            Supports de cours
          </h1>
        </header>
      )}''',
     '''      {dossier ? (
        <EnTetePilote
          title={dossier.name}
          subtitle={`${course.title} \u00b7 ${accordElement(view.totalChildren)}`}
          backHref={backHref}
          backParent={backLabel}
        />
      ) : (
        <EnTetePilote
          title="Supports de cours"
          backHref={rootBackHref ?? basePath}
          backParent={rootBackParent ?? "Mes mati\u00e8res"}
        />
      )}'''),
])

# 4 student edt list props
edit('src/app/(app)/emploi-du-temps/page.tsx', [
    ('''      baseHref="/emploi-du-temps"''',
     '''      baseHref="/emploi-du-temps"
      backHref="/tableau-de-bord"
      backParent="Tableau de bord"'''),
])

# 5 student edt detail
edit('src/app/(app)/emploi-du-temps/[slotId]/page.tsx', [
    ('import Link from "next/link";', 'import { EnTetePilote } from "@/components/en-tete-pilote";'),
    ('''      <header className={styles.detailHead}>
        <Link href="/emploi-du-temps" className={styles.backLink}>
          \u2190 Emploi du temps
        </Link>
        <h1 className={styles.detailTitle}>{slot.title}</h1>
        <p className={styles.detailSub}>
          {slot.code} \u00b7 {slot.kind}
        </p>
      </header>''',
     '''      <EnTetePilote
        title={slot.title}
        subtitle={`${slot.code} \u00b7 ${slot.kind}`}
        backHref="/emploi-du-temps"
        backParent="Emploi du temps"
      />'''),
])

# 6 choix filiere header
io.open('src/features/choix-filiere/components/EnTete.tsx', 'w', encoding='utf-8').write('''import type { ReactNode } from "react";
import { formatPeriode, resteCampagne } from "../domain/format";
import { EnTetePilote } from "@/components/en-tete-pilote";

type Props = {
  titre?: string;
  statut: "ouvert" | "valide" | "cloture";
  ouvertureLe: string;
  clotureLe: string;
  maintenant: Date;
  /** Contenu affich\u00e9 \u00e0 droite quand la campagne est ouverte (ex. bouton Valider). */
  action?: ReactNode;
};

const VERT = "#166534";
const GRIS = "#6B7280";

/** En-t\u00eate fixe : titre, sous-titre, p\u00e9riode et \u00e9tat. */
export function EnTete({ statut, ouvertureLe, clotureLe, maintenant, titre, action }: Props) {
  const reste = resteCampagne(clotureLe, maintenant, statut === "valide");

  const droite =
    statut === "ouvert" ? (
      action ?? (
        <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold" style={{ color: VERT }}>
          <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
            <circle cx="4" cy="4" r="4" fill="currentColor" />
          </svg>
          Ouvert
        </span>
      )
    ) : statut === "valide" ? (
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold" style={{ color: VERT }}>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 10.5 L8 14.5 L16 5.5" />
        </svg>
        Valid\u00e9
      </span>
    ) : (
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold" style={{ color: GRIS }}>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="8.5" width="12" height="8.5" rx="1.5" />
          <path d="M7 8.5V6.5a3 3 0 0 1 6 0v2" />
        </svg>
        Inactif
      </span>
    );

  return (
    <EnTetePilote
      title={titre ?? "Choix de fili\u00e8re"}
      subtitle={`Classement des v\u0153ux par ordre de pr\u00e9f\u00e9rence \u00b7 ${formatPeriode(ouvertureLe, clotureLe)} \u00b7 ${reste.texte}`}
      backHref="/tableau-de-bord"
      backParent="Tableau de bord"
      right={droite}
    />
  );
}
''')
print('EDITS OK')
