-- Statuts centraux exacts des notes : recue, en_controle, validee, rejetee, publiee, annulee.
-- Conversion des anciennes valeurs, sans suppression de ligne.
UPDATE "EvaluationCentrale" SET "statutCentral" = 'recue' WHERE "statutCentral" IN ('recu', 'RECU', 'received', 'RECEIVED');
UPDATE "EvaluationCentrale" SET "statutCentral" = 'validee' WHERE "statutCentral" IN ('valide', 'VALIDE', 'VALIDATED', 'validated');
UPDATE "EvaluationCentrale" SET "statutCentral" = 'rejetee' WHERE "statutCentral" IN ('rejete', 'REJETE', 'REJECTED', 'rejected');
UPDATE "EvaluationCentrale" SET "statutCentral" = 'publiee' WHERE "statutCentral" IN ('publie', 'PUBLIE', 'PUBLISHED', 'published');
UPDATE "EvaluationCentrale" SET "statutCentral" = 'annulee' WHERE "statutCentral" IN ('annule', 'ANNULE', 'cancelled', 'CANCELLED');
