import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getSeanceDetailDoctorant } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../../../doctorant-shell";
import { AppelView } from "./appel-view";

export const metadata = { title: "Espace doctorant · Appel" };

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function DoctorantAttendancePage({ params }: PageProps) {
  const student = await requireStudent();
  const { id } = await params;
  const detail = await getSeanceDetailDoctorant(student, id);
  if (!detail) notFound();

  return (
    <DoctorantAppShell student={student}>
      <AppelView
        seanceId={id}
        seance={detail.seance}
        students={detail.students}
        savedAttendance={detail.attendance}
      />
    </DoctorantAppShell>
  );
}