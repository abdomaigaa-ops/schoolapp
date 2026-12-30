-- Référentiel : niveau rattaché à une version de programme, semestre rattaché
-- à une année, groupe rattaché à une version et à une année obligatoire.
-- Migration additive : aucune colonne ni ligne supprimée.

ALTER TABLE "Niveau" ADD COLUMN "versionProgrammeId" TEXT NOT NULL;
CREATE INDEX "Niveau_versionProgrammeId_idx" ON "Niveau"("versionProgrammeId");
ALTER TABLE "Niveau" ADD CONSTRAINT "Niveau_versionProgrammeId_fkey"
  FOREIGN KEY ("versionProgrammeId") REFERENCES "VersionProgramme"("idCentral")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Semestre" ADD COLUMN "anneeId" TEXT NOT NULL;
CREATE INDEX "Semestre_anneeId_idx" ON "Semestre"("anneeId");
ALTER TABLE "Semestre" ADD CONSTRAINT "Semestre_anneeId_fkey"
  FOREIGN KEY ("anneeId") REFERENCES "AnneeScolaire"("idCentral")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Groupe" ADD COLUMN "versionProgrammeId" TEXT NOT NULL;
ALTER TABLE "Groupe" ALTER COLUMN "anneeId" SET NOT NULL;
CREATE UNIQUE INDEX "Groupe_anneeId_versionProgrammeId_niveauId_type_code_key"
  ON "Groupe"("anneeId", "versionProgrammeId", "niveauId", "type", "code");
CREATE INDEX "Groupe_versionProgrammeId_idx" ON "Groupe"("versionProgrammeId");
ALTER TABLE "Groupe" ADD CONSTRAINT "Groupe_versionProgrammeId_fkey"
  FOREIGN KEY ("versionProgrammeId") REFERENCES "VersionProgramme"("idCentral")
  ON DELETE RESTRICT ON UPDATE CASCADE;
