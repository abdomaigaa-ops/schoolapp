import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { estDoctorant, getMoi } from "@/features/doctorant/server/moi";
import { peut } from "@/features/doctorant/domain/capacites";
import { getDoctorantSupportCourses } from "@/features/support-cours/server/support-service";
import { DoctorantAppShell } from "../doctorant-shell";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { DoctorantFooter } from "../ui";

export const metadata = { title: "Espace doctorant · Supports de cours" };

export const dynamic = "force-dynamic";

export default async function DoctorantSupportPage() {
  const student = await requireStudent();
  if (!estDoctorant(student)) {
    // fallback: ne devrait pas arriver
  }
  // Restriction côté serveur : les supports ne sont accessibles qu'avec une
  // affectation active (même règle que l'emploi du temps doctorant).
  const moi = await getMoi(student);
  if (!peut(moi.capacites, "seances.voir")) redirect("/doctorant");
  const courses = await getDoctorantSupportCourses(student.id);
  const count = courses.length;

  return (
    <DoctorantAppShell student={student}>
      <section className="page support-page bg-white">
        <EnTetePilote
          title="Supports de cours"
          subtitle={`${count} matière${count > 1 ? "s" : ""}`}
          backHref="/doctorant"
          backParent="Tableau de bord"
        />

        <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
          {count === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-[#26313d]">Aucune matière ne vous est affectée.</p>
              <p className="muted mt-1">Les matières apparaissent dès votre affectation.</p>
            </div>
          ) : (
            <ul aria-label="Mes matières" className="border-t border-[#dbe3ed]">
              {courses.map((course) => (
                <li key={course.id} className="border-b-2 border-white">
                  <Link
                    href={`/doctorant/support-de-cours/${course.id}`}
                    className="grid min-h-[56px] grid-cols-[5.75rem_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 bg-[#EEF1F6] px-4 py-2.5 transition-colors hover:bg-[#e4eaf2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1B4B89] md:grid-cols-[8rem_minmax(0,1fr)_12rem_auto] md:gap-x-4 md:px-8"
                  >
                    <span className="whitespace-nowrap text-[14px] font-semibold leading-snug tabular-nums text-[#1B4B89] md:text-[16px]">
                      {course.displayCode}
                    </span>
                    <span className="col-start-2 min-w-0 break-words text-[15px] font-bold leading-snug text-[#16202b] md:text-[17px]">
                      {course.title}
                    </span>
                    {course.labels.length > 0 && (
                      <span className="col-start-2 row-start-2 flex min-w-0 flex-col items-start gap-0.5 md:col-start-3 md:row-start-1 md:gap-1">
                        {course.labels.map((label) => (
                          <span
                            key={label}
                            className="whitespace-nowrap text-[13px] font-semibold leading-snug text-[#1B4B89] md:text-[14px]"
                          >
                            {label}
                          </span>
                        ))}
                      </span>
                    )}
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
                      className="col-start-3 row-start-1 mt-0.5 shrink-0 justify-self-end md:col-start-4"
                    >
                      <polyline points="9 6 15 12 9 18" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DoctorantFooter />
      </section>
    </DoctorantAppShell>
  );
}
