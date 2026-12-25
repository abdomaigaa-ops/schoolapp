import { db } from "@/lib/db";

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
  await db.$transaction(async (tx) => {
    for (const n of notes) {
      if (n.valeur === null) continue;
      const studentId = parCle.get(n.etudiantId) ?? parCle.get(n.etudiantId.toUpperCase());
      if (!studentId) continue;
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
  return publiees;
}
