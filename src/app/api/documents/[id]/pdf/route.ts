import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/lib/db";
import { getStudentId } from "@/lib/session";
import { adapter } from "@/lib/adapter";
import { getBrand } from "@/lib/brand";
import { modeCentral } from "@/lib/central/config";
import { relayerOuErreur } from "@/lib/central/relais";
import { documentDetail, pdfFilename } from "@/lib/documents";
import { structureEtudiant } from "@/lib/structure";
import { reglesDepuisMarque, modulesAffichage, resumeModules } from "@/lib/modules";
import { estJuryActif } from "@/lib/jury";

export const dynamic = "force-dynamic";

function label(type: string) {
  if (type === "ATTESTATION_INSCRIPTION") return "ATTESTATION D'INSCRIPTION";
  if (type === "ATTESTATION_SCOLARITE") return "ATTESTATION DE SCOLARITE";
  if (type === "CONVENTION_STAGE") return "CONVENTION DE STAGE";
  return "RELEVE DE NOTES";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const studentId = await getStudentId();
  if (!studentId) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await params;
  if (modeCentral() === "http") {
    const reponse = await relayerOuErreur(
      `/etudiants/${encodeURIComponent(studentId)}/documents/${encodeURIComponent(id)}/pdf`,
      undefined,
      { type: "ETUDIANT", id: studentId },
    );
    return reponse ?? NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  const request = await db.documentRequest.findUnique({ where: { id } });
  if (!request || request.studentId !== studentId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  if (request.status !== "DISPONIBLE") {
    return NextResponse.json({ error: "NOT_READY" }, { status: 409 });
  }

  // Date de délivrance d'origine : figée à la première émission, jamais modifiée.
  if (!request.deliveredAt) {
    const origin = request.processedAt ?? request.createdAt;
    await db.documentRequest.update({
      where: { id: request.id },
      data: { deliveredAt: origin, processedAt: request.processedAt ?? origin },
    });
    request.deliveredAt = origin;
  }

  // Journal du téléchargement : étudiant, document, date.
  await db.documentDownload.create({ data: { requestId: request.id, studentId } });

  const student = await db.student.findUnique({ where: { id: studentId } });
  if (!student) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const brand = await getBrand();

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = 780;
  const line = (text: string, size = 11, useBold = false, gap = 20) => {
    page.drawText(text, {
      x: 56,
      y,
      size,
      font: useBold ? bold : font,
      color: rgb(0.1, 0.12, 0.17),
    });
    y -= gap;
  };

  line(`${brand.schoolName} — ${brand.appName}`.toUpperCase(), 9, true, 14);
  y -= 10;
  line(label(request.type), 16, true, 28);
  line(`Numero : ${request.serialNumber ?? "—"}`, 10, false, 16);
  const delivered = request.deliveredAt ?? request.processedAt ?? request.createdAt;
  line(
    `Delivre le : ${delivered.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })}`,
    10,
    false,
    16
  );
  y -= 16;

  const isLMD = brand.profilEtablissement === "UNIVERSITE_LMD";
  const st = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  line(`Etudiant : ${student.firstName} ${student.lastName}`, 11, true);
  line(`Numero etudiant : ${student.studentNumber}`, 11);
  if (isLMD) {
    line(`Faculte : ${st.faculte.nom || st.faculte.code} (${st.faculte.code})`, 11);
    line(`Niveau : ${st.niveau.libelle}`, 11);
    line(`Parcours : ${st.parcours.libelle} (${st.parcours.code})`, 11);
  } else {
    line(`Filiere : ${student.program}`, 11);
    line(`Niveau : ${student.level} — ${student.group}`, 11);
  }
  line(`Periode : ${documentDetail(request, request.createdAt)}`, 11);
  y -= 16;

  if (request.type === "RELEVE_NOTES") {
    const year = request.academicYear ?? request.period.slice(0, 9);
    const grades = await adapter.getGrades(studentId, year);
    if (isLMD) {
      const regles = reglesDepuisMarque(brand);
      const sem = request.semesterCode ?? undefined;
      const lignes = grades.filter((g) => !sem || g.semester === sem).map((g) => ({
        id: g.id, courseCode: g.courseCode, courseTitle: g.courseTitle,
        cc: g.cc, tp: g.tp, value: g.value, retake: g.retake, jury: g.jury,
        final: g.final, coefficient: g.coefficient, credits: g.credits,
        semester: g.semester, year: g.year, published: g.published,
        statutDefaillance: g.statutDefaillance, motifDefaillance: g.motifDefaillance, sourceDefaillance: g.sourceDefaillance,
      }));
      const juryActif = sem ? await estJuryActif(year, sem) : false;
      const mods = modulesAffichage(lignes, regles, { juryActif });
      const resume = resumeModules(mods);
      line("Module — Matiere (ECUE) — Note — Decision — Credits", 10, true, 16);
      for (const m of mods) {
        const dec = m.note.decision;
        const val = m.note.finale !== null ? m.note.finale.toFixed(2).replace(".", ",") : dec === "DEF" ? "DEF" : "...";
        line(`${m.codeAffiche}  ${m.titre}  —  ${val}/20  —  ${dec}  (credits ${m.credits})`, 9.5, false, 15);
        for (const e of m.ecues) {
          const v = e.ligne.final !== null && e.ligne.final !== undefined ? Number(e.ligne.final).toFixed(2).replace(".", ",") : "...";
          line(`      ${e.codeAffiche}  ${e.ligne.courseTitle}  —  ${v}/20`, 9, false, 14);
          if (y < 140) break;
        }
        if (y < 140) break;
      }
      if (y > 140) {
        line(`Moyenne du semestre : ${resume.moyenne === null ? "..." : resume.moyenne.toFixed(2).replace(".", ",")}/20${resume.aDefaillant ? " (provisoire)" : ""}`, 10, true, 16);
        line(`Modules valides : ${resume.valides} / ${resume.total} — Credits valides : ${resume.creditsValides} / ${resume.creditsTotal}`, 10, false, 16);
      }
    } else {
      line("Matiere", 10, true, 16);
      for (const g of grades) {
        const value = g.final !== null ? g.final.toFixed(2).replace(".", ",") : "—";
        line(`${g.courseCode}  ${g.courseTitle}  —  ${value}/20  (coef. ${g.coefficient})`, 10, false, 16);
        if (y < 120) break;
      }
    }
  } else {
    line(
      "Le directeur des etudes certifie que l'etudiant designe ci-dessus est regulierement",
      10,
      false,
      16
    );
    line("inscrit dans l'etablissement pour la periode indiquee.", 10, false, 16);
  }

  y -= 30;
  line(`Document genere automatiquement par ${brand.appName}.`, 9);
  line("Donnees de demonstration — ne pas utiliser comme document officiel.", 9);
  page.drawText("La scolarite", { x: 400, y: 150, size: 11, font: bold, color: rgb(0.1, 0.12, 0.17) });

  const bytes = await pdf.save();

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdfFilename(request)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
