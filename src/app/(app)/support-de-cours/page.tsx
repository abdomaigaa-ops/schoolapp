import Link from "next/link";
import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { StudentFooter } from "@/components/student-footer";
import { getStudentSupportCourses } from "@/features/support-cours/server/support-service";

export const dynamic = "force-dynamic";

export default async function StudentSupportCoursesPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const courses = await getStudentSupportCourses(student.id);
  const count = courses.length;

  return (
    <div className="page bg-white">
      <header className="page-head px-4 pb-3 pt-3 md:px-8">
        <h1 className="page-title text-[1.5rem] font-bold leading-tight text-[#16202b] md:text-[1.875rem]">
          Supports de cours
        </h1>
        <p className="muted mt-0.5 text-[0.875rem] text-[#5f7083]">
          {count} matière{count > 1 ? "s" : ""}
        </p>
      </header>

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
        {count === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#26313d]">Aucune matière ne vous est proposée.</p>
            <p className="muted mt-1">Les matières apparaissent dès votre inscription.</p>
          </div>
        ) : (
          <ul aria-label="Mes matières" className="border-t border-[#dbe3ed]">
            {courses.map((course) => (
              <li key={course.id} className="border-b-2 border-white">
                <Link
                  href={`/support-de-cours/${course.id}`}
                  className="grid min-h-[56px] grid-cols-[5.75rem_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 bg-[#EEF1F6] px-4 py-2.5 transition-colors hover:bg-[#e4eaf2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1B4B89] md:grid-cols-[8rem_minmax(0,1fr)_auto] md:gap-x-4 md:px-8"
                >
                  <span className="whitespace-nowrap text-[14px] font-semibold leading-snug tabular-nums text-[#1B4B89] md:text-[16px]">
                    {course.displayCode}
                  </span>
                  <span className="col-start-2 min-w-0 break-words text-[15px] font-bold leading-snug text-[#16202b] md:text-[17px]">
                    {course.title}
                  </span>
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
                    className="col-start-3 mt-0.5 shrink-0 justify-self-end"
                  >
                    <polyline points="9 6 15 12 9 18" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <StudentFooter text={`${brand.appName} · Espace étudiant`} />
    </div>
  );
}
