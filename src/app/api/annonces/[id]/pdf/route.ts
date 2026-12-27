import { NextResponse } from "next/server";
import { getStudentId } from "@/lib/session";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { accesCopieLocale, servirCopieLocale } from "@/features/documents/server/copie-locale";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const teacher = await getCurrentTeacher();
  const studentId = teacher ? null : await getStudentId();
  if (!teacher && !studentId) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const acces = await accesCopieLocale("ANNONCE", id, {
    teacherId: teacher ? teacher.id : null,
    studentId,
  });
  if (acces !== null) {
    return NextResponse.json(
      { error: acces === 404 ? "NOT_FOUND" : "FORBIDDEN" },
      { status: acces },
    );
  }

  return servirCopieLocale("ANNONCE", id);
}
