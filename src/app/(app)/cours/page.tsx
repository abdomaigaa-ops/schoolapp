import { adapter } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { periodeCouranteEtudiant } from "@/lib/inscription-courante";
import { StudentFooter } from "@/components/student-footer";
import { EnTetePilote } from "@/components/en-tete-pilote";

export const metadata = { title: "Espace étudiant · Cours" };

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const years = await adapter.getYears(student.id);
  const periode = await periodeCouranteEtudiant(student.id);
  const year = years[0] ?? periode.year;
  const courses = await adapter.getCourses(student.id, year);
  const semestreAffiche = periode.semester.replace(/^S/i, "");
  const sousTitre = [year, semestreAffiche ? `semestre ${semestreAffiche}` : null, `${courses.length} cours`]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="page bg-white">
      <EnTetePilote
        title="Mes cours"
        subtitle={sousTitre}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
      />

      <div className="page-scroll px-4 pb-2">
        <div className="space-y-3">
          {courses.map((course) => (
            <section key={course.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--brand)]">{course.code.replace(/-/g, "")}</p>
                  <h2 className="mt-0.5 text-base font-semibold text-slate-900">{course.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {course.teacher || "—"} · {course.credits ?? "—"} crédits · {course.semester}
                  </p>
                </div>
                <span className="rounded-full bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                  {course.resources.length} support(s)
                </span>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-600">{course.description}</p>

              <ul className="mt-3 space-y-2">
                {course.resources.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-sm text-slate-800">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {r.kind}
                      </span>
                      {r.title}
                    </span>
                    <span className="text-xs text-slate-400">Phase 2</span>
                  </li>
                ))}
                {course.resources.length === 0 && (
                  <li className="text-xs text-slate-400">Aucun support déposé.</li>
                )}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <StudentFooter text={`${brand.appName} · Espace étudiant`} />
    </div>
  );
}
