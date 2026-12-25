import { db } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { invalidate } from "@/lib/cache";

type Creneau = "cc" | "tp" | "value";

/** Colonne de la note selon la nature de l'évaluation. */
function creneauDe(type: string, intitule: string): Creneau {
  if (type === "TP") return "tp";
  const t = intitule.toLowerCase();
  if (t.includes("contrôle continu") || t.includes("controle continu")) return "cc";
  if (t.includes("travaux pratiques") || /\btp\b/.test(t)) return "tp";
  return "value";
}

/**
 * Rend visibles aux étudiants les notes d'une évaluation transmise.
 * Pour le développement, la transmission publie tout de suite les notes dans
 * le relevé de l'étudiant. À terme, cette fonction sera appelée seulement
 * après la validation des notes par l'administration.
 */
export async function publierNotesAuxEtudiants(evaluationId: string): Promise<number> {
  const ev = await db.evaluationCentrale.findUnique({ where: { id: evaluationId } });
  if (!ev) return 0;
  const course = await db.course.findFirst({ where: { code: ev.ue } });
  if (!course) return 0;
  const notes = await db.noteEvaluation.findMany({ where: { evaluationId } });
  if (notes.length === 0) return 0;

  const creneau = creneauDe(ev.type, ev.intitule);
  const cles = [...new Set(notes.map((n) => n.etudiantId))];
  const etudiants = await db.student.findMany({
    where: { OR: [{ id: { in: cles } }, { studentNumber: { in: cles } }] },
    select: { id: true, studentNumber: true },
  });
  const parCle = new Map<string, string>();
  for (const e of etudiants) {
    parCle.set(e.id, e.id);
    parCle.set(e.studentNumber, e.id);
    parCle.set(e.studentNumber.toUpperCase(), e.id);
  }

  const maintenant = new Date();
  let publiees = 0;
  const publies: string[] = [];
  await db.$transaction(async (tx) => {
    for (const n of notes) {
      if (n.valeur === null) continue;
      const studentId = parCle.get(n.etudiantId) ?? parCle.get(n.etudiantId.toUpperCase());
      if (!studentId) continue;
      publies.push(studentId);
      const donnees =
        creneau === "cc" ? { cc: n.valeur } : creneau === "tp" ? { tp: n.valeur } : { value: n.valeur };
      const existant = await tx.grade.findFirst({ where: { studentId, courseId: course.id } });
      if (existant) {
        await tx.grade.update({ where: { id: existant.id }, data: { ...donnees, publishedAt: maintenant } });
      } else {
        await tx.grade.create({
          data: {
            studentId,
            courseId: course.id,
            ...donnees,
            coefficient: 1,
            credits: course.credits,
            semester: course.semester,
            year: course.year,
            publishedAt: maintenant,
          },
        });
      }
      publiees++;
    }
  });

  // Une notification par étudiant dont les notes viennent d'être publiées.
  for (const studentId of publies) {
    await createNotification({
      studentId,
      type: "NOTE",
      title: `Notes disponibles — ${course.title}`,
      body: `Les notes de ${ev.intitule} en ${course.code} (${course.title}) sont disponibles dans votre relevé.`,
      link: `/notes?s=${encodeURIComponent(course.semester)}`,
      targetSemester: course.semester,
      important: false,
      dedupeKey: `note:${evaluationId}:${studentId}`,
    });
    invalidate(`notif-unread:${studentId}`);
  }
  return publiees;
}
