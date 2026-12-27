import { NextResponse } from "next/server";
import { getStudentId } from "@/lib/session";
import { accesCopieLocale, servirCopieLocale } from "@/features/documents/server/copie-locale";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const studentId = await getStudentId();
  if (!studentId) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await params;
  const acces = await accesCopieLocale("CONVOCATION", id, { teacherId: null, studentId });
  if (acces === 410) {
    return NextResponse.json(
      { error: "ANNULEE", message: "Cette convocation a été annulée." },
      { status: 410 },
    );
  }
  if (acces !== null) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  return servirCopieLocale("CONVOCATION", id);
}
