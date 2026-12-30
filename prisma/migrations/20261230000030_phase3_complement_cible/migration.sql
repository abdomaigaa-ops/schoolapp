-- Cible du résultat et de l'évaluation : UE ou ECUE.
-- Migration additive : colonnes nullables, aucune donnée supprimée.

ALTER TABLE "Grade" ADD COLUMN "targetType" TEXT, ADD COLUMN "targetId" TEXT;
ALTER TABLE "EvaluationCentrale" ADD COLUMN "targetType" TEXT, ADD COLUMN "targetId" TEXT;
