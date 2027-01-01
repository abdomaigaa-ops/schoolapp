import { NextResponse } from "next/server";
import { listerDocumentsOfficiels } from "@/features/documents/server/document-officiel";
import { getStudentId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const studentId = await getStudentId();
  if (!studentId) {
    return NextResponse.json({ erreur: "NON_AUTORISE" }, { status: 401 });
  }
  const documents = await listerDocumentsOfficiels(studentId);
  return NextResponse.json({ documents });
}
