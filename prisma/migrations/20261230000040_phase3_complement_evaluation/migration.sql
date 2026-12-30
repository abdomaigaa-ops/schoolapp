-- Évaluation : version, session, séquence ; aucun type par défaut.
-- Aucune suppression en cascade sur EvaluationEtudiant.
-- Migration additive : colonnes ajoutées, lignes et notes conservées.

ALTER TABLE "EvaluationCentrale"
  ADD COLUMN "version" INTEGER,
  ADD COLUMN "session" TEXT,
  ADD COLUMN "sequence" INTEGER;
ALTER TABLE "EvaluationCentrale" ALTER COLUMN "type" DROP DEFAULT;

ALTER TABLE "EvaluationEtudiant" DROP CONSTRAINT "EvaluationEtudiant_evaluationId_fkey";
ALTER TABLE "EvaluationEtudiant" ADD CONSTRAINT "EvaluationEtudiant_evaluationId_fkey"
  FOREIGN KEY ("evaluationId") REFERENCES "EvaluationCentrale"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EvaluationEtudiant" DROP CONSTRAINT "EvaluationEtudiant_studentId_fkey";
ALTER TABLE "EvaluationEtudiant" ADD CONSTRAINT "EvaluationEtudiant_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "Student"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
