import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getIdentiteEtudiant, getConvocationEtudiant } from "@/features/discipline/server/discipline-service";
import { getStudentId } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { modeCentral } from "@/lib/central/config";
import { relayerOuErreur } from "@/lib/central/relais";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const studentId = await getStudentId();
  if (!studentId) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await params;
  if (modeCentral() === "http") {
    // Chemin porté par l'étudiant authentifié : le central ne peut pas servir
    // la convocation d'un autre étudiant.
    const reponse = await relayerOuErreur(
      `/etudiants/${encodeURIComponent(studentId)}/convocations/${encodeURIComponent(id)}/pdf`,
      undefined,
      { type: "ETUDIANT", id: studentId },
    );
    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  const conv = await getConvocationEtudiant(id, studentId);
  if (!conv) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  if (conv.status === "Annulée") {
    return NextResponse.json({ error: "ANNULEE", message: "Cette convocation a été annulée." }, { status: 410 });
  }

  const student = await getIdentiteEtudiant(studentId);
  if (!student) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const brand = await getBrand();

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = 780;
  const line = (text: string, size = 11, useBold = false, gap = 20) => {
    page.drawText(text, { x: 56, y, size, font: useBold ? bold : font, color: rgb(0.1, 0.12, 0.17) });
    y -= gap;
  };

  line(`${brand.schoolName} — ${brand.appName}`.toUpperCase(), 9, true, 14);
  y -= 10;
  line("CONVOCATION OFFICIELLE", 16, true, 28);
  if (conv.reference) line(`Reference : ${conv.reference}`, 10, false, 16);
  line(`Objet : ${conv.object}`, 11, true, 16);
  line(
    `Date : ${conv.date.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })} a ${conv.date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}`,
    11,
    false,
    16
  );
  line(`Lieu : ${conv.location}`, 11, false, 16);
  if (conv.notifiedAt) {
    line(`Notifiee par email le : ${conv.notifiedAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })}`, 10, false, 16);
  }
  y -= 16;
  line(`Etudiant : ${student.firstName} ${student.lastName}`, 11, true);
  line(`Numero etudiant : ${student.studentNumber}`, 11);
  line(`Filiere : ${student.program}`, 11);
  y -= 16;
  if (conv.origin) line(`Origine : ${conv.origin}`, 10, false, 16);
  if (conv.convenedBy) line(`Convoque(e) par : ${conv.convenedBy}`, 10, false, 16);
  y -= 8;
  line("Votre presence est obligatoire. En cas d'empechement, contactez la scolarite.", 10, true, 16);
  if (conv.deadline) {
    line(`Date limite : ${conv.deadline.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })}`, 10, false, 16);
  }
  y -= 30;
  line(`Document genere automatiquement par ${brand.appName}.`, 9);
  line("Donnees de demonstration — ne pas utiliser comme document officiel.", 9);
  page.drawText("La scolarite", { x: 400, y: 150, size: 11, font: bold, color: rgb(0.1, 0.12, 0.17) });

  const bytes = await pdf.save();
  const empreinte = createHash("sha256").update(bytes).digest("hex");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="convocation-${conv.reference ?? conv.id}.pdf"`,
      "Content-Length": String(bytes.length),
      "X-Content-SHA256": empreinte,
    },
  });
}
