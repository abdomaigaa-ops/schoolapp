import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getStudentId } from "@/lib/session";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { getBrand } from "@/lib/brand";
import { modeCentral } from "@/lib/central/config";
import { relayerOuErreur } from "@/lib/central/relais";
import { verifierAccesAnnonce, type ActeurAnnonce } from "@/features/annonces/server/annonce-service";

export const dynamic = "force-dynamic";

function safeText(s: string): string {
  return s
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D\u00AB\u00BB]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u0153/g, "oe")
    .replace(/\u0152/g, "OE")
    .replace(/\u00A0/g, " ")
    .replace(/\u2022/g, "-")
    .replace(/[^\x00-\xFF]/g, "?");
}

function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const para of safeText(text).split(/\r?\n/)) {
    if (para.trim() === "") {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (const w of words) {
      const next = current ? `${current} ${w}` : w;
      if (next.length <= maxChars) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = w.length > maxChars ? w.slice(0, maxChars) : w;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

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

  // Contrôle d'accès côté web, même en mode http : les en-têtes X-Acteur seuls
  // ne suffisent pas, un central qui accepte tout doit rester sans effet.
  const acteur: ActeurAnnonce = teacher
    ? { type: "ENSEIGNANT", id: teacher.id }
    : { type: "ETUDIANT", id: studentId! };
  const acces = await verifierAccesAnnonce(acteur, id);
  if (!acces.ok) {
    return NextResponse.json(
      { error: acces.status === 404 ? "NOT_FOUND" : "FORBIDDEN" },
      { status: acces.status },
    );
  }

  if (modeCentral() === "http") {
    const reponse = await relayerOuErreur(`/annonces/${encodeURIComponent(id)}/pdf`, undefined, acteur);
    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  const ann = acces.annonce;

  const brand = await getBrand();
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const marginX = 56;
  let y = 786;

  const draw = (text: string, size: number, useBold: boolean, gap: number) => {
    if (y < 60) return;
    page.drawText(safeText(text), {
      x: marginX,
      y,
      size,
      font: useBold ? bold : font,
      color: rgb(0.1, 0.12, 0.17),
    });
    y -= gap;
  };

  draw(`${brand.schoolName} - ${brand.appName}`.toUpperCase(), 9, true, 16);
  y -= 6;
  for (const l of wrapText(ann.title, 40)) draw(l, 16, true, 22);
  const date = ann.publishedAt.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  draw(`${ann.category} - ${date}`, 10, false, 18);
  y -= 6;
  for (const l of wrapText(ann.body, 75)) {
    if (l === "") {
      y -= 10;
      continue;
    }
    draw(l, 11, false, 16);
  }
  y -= 20;
  draw(`Document genere par ${brand.appName}.`, 9, false, 14);

  const bytes = await pdf.save();
  const empreinte = createHash("sha256").update(bytes).digest("hex");
  const filename = (ann.attachmentName || `annonce-${ann.id}.pdf`).replace(/"/g, "");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(bytes.length),
      "X-Content-SHA256": empreinte,
    },
  });
}
