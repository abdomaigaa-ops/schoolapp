import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { getSeanceDetailDoctorant } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../../../doctorant-shell";
import { SignalementForm } from "./signalement-form";

export const metadata = { title: "Espace doctorant · Signalement" };

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const student = await requireStudent();
  const { id } = await params;
  const detail = await getSeanceDetailDoctorant(student, id);
  if (!detail) notFound();
  return (
    <DoctorantAppShell student={student}>
      <SignalementForm seanceId={id} />
    </DoctorantAppShell>
  );
}