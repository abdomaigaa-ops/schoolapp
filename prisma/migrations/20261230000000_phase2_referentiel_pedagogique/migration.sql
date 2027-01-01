-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "annule" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "annuleLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Grade" ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "ecueId" TEXT,
ADD COLUMN     "final" DOUBLE PRECISION,
ADD COLUMN     "idCentral" TEXT,
ADD COLUMN     "inscriptionId" TEXT,
ADD COLUMN     "status" TEXT,
ADD COLUMN     "validationCode" TEXT;

-- AlterTable
ALTER TABLE "ScheduleSlot" ADD COLUMN     "groupeId" TEXT;

-- AlterTable
ALTER TABLE "Campagne" ADD COLUMN     "annule" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "motifAnnulation" TEXT,
ADD COLUMN     "statut" TEXT;

-- AlterTable
ALTER TABLE "Filiere" ADD COLUMN     "annule" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "idCentral" TEXT;

-- AlterTable
ALTER TABLE "Teacher" ADD COLUMN     "annule" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "annuleLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "TeachingAssignment" ADD COLUMN     "annule" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "ecueId" TEXT,
ADD COLUMN     "groupeId" TEXT,
ADD COLUMN     "idCentral" TEXT,
ADD COLUMN     "semestreId" TEXT,
ADD COLUMN     "ueId" TEXT;

-- AlterTable
ALTER TABLE "EvaluationCentrale" ADD COLUMN     "anneeId" TEXT,
ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "ecueId" TEXT,
ADD COLUMN     "groupeId" TEXT,
ADD COLUMN     "motifCorrection" TEXT,
ADD COLUMN     "publieLe" TIMESTAMP(3),
ADD COLUMN     "semestreId" TEXT,
ADD COLUMN     "statutCentral" TEXT,
ADD COLUMN     "valideLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "NoteEvaluation" ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "idCentral" TEXT,
ADD COLUMN     "inscriptionId" TEXT;

-- AlterTable
ALTER TABLE "SemainePedagogique" ADD COLUMN     "annuleLe" TIMESTAMP(3),
ADD COLUMN     "semestreId" TEXT;

-- CreateTable
CREATE TABLE "EvaluationEtudiant" (
    "id" TEXT NOT NULL,
    "evaluationId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "inscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvaluationEtudiant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Formation" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Formation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersionProgramme" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "formationId" TEXT NOT NULL,
    "code" TEXT,
    "libelle" TEXT,
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VersionProgramme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnneeScolaire" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT,
    "dateDebut" TIMESTAMP(3),
    "dateFin" TIMESTAMP(3),
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnneeScolaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersionProgrammeAnnee" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT,
    "versionId" TEXT NOT NULL,
    "anneeId" TEXT NOT NULL,
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),

    CONSTRAINT "VersionProgrammeAnnee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Niveau" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "formationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "ordre" INTEGER,
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Niveau_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Semestre" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "ordre" INTEGER,
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Semestre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NiveauSemestre" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT,
    "niveauId" TEXT NOT NULL,
    "semestreId" TEXT NOT NULL,
    "ordre" INTEGER,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),

    CONSTRAINT "NiveauSemestre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UE" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "semestreId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "credits" DECIMAL(65,30),
    "coefficient" DECIMAL(65,30),
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UE_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ECUE" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "ueId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "credits" DECIMAL(65,30),
    "coefficient" DECIMAL(65,30),
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ECUE_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Groupe" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "niveauId" TEXT NOT NULL,
    "anneeId" TEXT,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "statut" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Groupe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InscriptionAnnuelle" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "formationId" TEXT NOT NULL,
    "niveauId" TEXT NOT NULL,
    "anneeId" TEXT NOT NULL,
    "groupeTdId" TEXT,
    "groupeTpId" TEXT,
    "statut" TEXT NOT NULL,
    "dateDebut" TIMESTAMP(3),
    "dateFin" TIMESTAMP(3),
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "annuleLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InscriptionAnnuelle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EvaluationEtudiant_studentId_idx" ON "EvaluationEtudiant"("studentId");

-- CreateIndex
CREATE INDEX "EvaluationEtudiant_inscriptionId_idx" ON "EvaluationEtudiant"("inscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationEtudiant_evaluationId_studentId_key" ON "EvaluationEtudiant"("evaluationId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Formation_idCentral_key" ON "Formation"("idCentral");

-- CreateIndex
CREATE INDEX "Formation_code_idx" ON "Formation"("code");

-- CreateIndex
CREATE UNIQUE INDEX "VersionProgramme_idCentral_key" ON "VersionProgramme"("idCentral");

-- CreateIndex
CREATE INDEX "VersionProgramme_formationId_idx" ON "VersionProgramme"("formationId");

-- CreateIndex
CREATE UNIQUE INDEX "AnneeScolaire_idCentral_key" ON "AnneeScolaire"("idCentral");

-- CreateIndex
CREATE INDEX "AnneeScolaire_code_idx" ON "AnneeScolaire"("code");

-- CreateIndex
CREATE UNIQUE INDEX "VersionProgrammeAnnee_idCentral_key" ON "VersionProgrammeAnnee"("idCentral");

-- CreateIndex
CREATE INDEX "VersionProgrammeAnnee_anneeId_idx" ON "VersionProgrammeAnnee"("anneeId");

-- CreateIndex
CREATE UNIQUE INDEX "VersionProgrammeAnnee_versionId_anneeId_key" ON "VersionProgrammeAnnee"("versionId", "anneeId");

-- CreateIndex
CREATE UNIQUE INDEX "Niveau_idCentral_key" ON "Niveau"("idCentral");

-- CreateIndex
CREATE INDEX "Niveau_formationId_idx" ON "Niveau"("formationId");

-- CreateIndex
CREATE UNIQUE INDEX "Semestre_idCentral_key" ON "Semestre"("idCentral");

-- CreateIndex
CREATE INDEX "Semestre_code_idx" ON "Semestre"("code");

-- CreateIndex
CREATE UNIQUE INDEX "NiveauSemestre_idCentral_key" ON "NiveauSemestre"("idCentral");

-- CreateIndex
CREATE INDEX "NiveauSemestre_semestreId_idx" ON "NiveauSemestre"("semestreId");

-- CreateIndex
CREATE UNIQUE INDEX "NiveauSemestre_niveauId_semestreId_key" ON "NiveauSemestre"("niveauId", "semestreId");

-- CreateIndex
CREATE UNIQUE INDEX "UE_idCentral_key" ON "UE"("idCentral");

-- CreateIndex
CREATE INDEX "UE_semestreId_idx" ON "UE"("semestreId");

-- CreateIndex
CREATE INDEX "UE_code_idx" ON "UE"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ECUE_idCentral_key" ON "ECUE"("idCentral");

-- CreateIndex
CREATE INDEX "ECUE_ueId_idx" ON "ECUE"("ueId");

-- CreateIndex
CREATE INDEX "ECUE_code_idx" ON "ECUE"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Groupe_idCentral_key" ON "Groupe"("idCentral");

-- CreateIndex
CREATE INDEX "Groupe_niveauId_idx" ON "Groupe"("niveauId");

-- CreateIndex
CREATE INDEX "Groupe_type_idx" ON "Groupe"("type");

-- CreateIndex
CREATE UNIQUE INDEX "InscriptionAnnuelle_idCentral_key" ON "InscriptionAnnuelle"("idCentral");

-- CreateIndex
CREATE INDEX "InscriptionAnnuelle_niveauId_anneeId_idx" ON "InscriptionAnnuelle"("niveauId", "anneeId");

-- CreateIndex
CREATE INDEX "InscriptionAnnuelle_formationId_idx" ON "InscriptionAnnuelle"("formationId");

-- CreateIndex
CREATE UNIQUE INDEX "InscriptionAnnuelle_studentId_anneeId_key" ON "InscriptionAnnuelle"("studentId", "anneeId");

-- CreateIndex
CREATE UNIQUE INDEX "Grade_idCentral_key" ON "Grade"("idCentral");

-- CreateIndex
CREATE INDEX "Grade_ecueId_idx" ON "Grade"("ecueId");

-- CreateIndex
CREATE INDEX "Grade_inscriptionId_idx" ON "Grade"("inscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "Filiere_idCentral_key" ON "Filiere"("idCentral");

-- CreateIndex
CREATE UNIQUE INDEX "TeachingAssignment_idCentral_key" ON "TeachingAssignment"("idCentral");

-- CreateIndex
CREATE INDEX "TeachingAssignment_ecueId_idx" ON "TeachingAssignment"("ecueId");

-- CreateIndex
CREATE INDEX "TeachingAssignment_groupeId_idx" ON "TeachingAssignment"("groupeId");

-- CreateIndex
CREATE INDEX "TeachingAssignment_semestreId_idx" ON "TeachingAssignment"("semestreId");

-- CreateIndex
CREATE INDEX "EvaluationCentrale_ecueId_idx" ON "EvaluationCentrale"("ecueId");

-- CreateIndex
CREATE INDEX "EvaluationCentrale_groupeId_idx" ON "EvaluationCentrale"("groupeId");

-- CreateIndex
CREATE INDEX "EvaluationCentrale_semestreId_idx" ON "EvaluationCentrale"("semestreId");

-- CreateIndex
CREATE UNIQUE INDEX "NoteEvaluation_idCentral_key" ON "NoteEvaluation"("idCentral");

-- CreateIndex
CREATE INDEX "NoteEvaluation_inscriptionId_idx" ON "NoteEvaluation"("inscriptionId");

-- CreateIndex
CREATE INDEX "SemainePedagogique_semestreId_idx" ON "SemainePedagogique"("semestreId");

-- AddForeignKey
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_ecueId_fkey" FOREIGN KEY ("ecueId") REFERENCES "ECUE"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "InscriptionAnnuelle"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleSlot" ADD CONSTRAINT "ScheduleSlot_groupeId_fkey" FOREIGN KEY ("groupeId") REFERENCES "Groupe"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingAssignment" ADD CONSTRAINT "TeachingAssignment_ueId_fkey" FOREIGN KEY ("ueId") REFERENCES "UE"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingAssignment" ADD CONSTRAINT "TeachingAssignment_ecueId_fkey" FOREIGN KEY ("ecueId") REFERENCES "ECUE"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingAssignment" ADD CONSTRAINT "TeachingAssignment_groupeId_fkey" FOREIGN KEY ("groupeId") REFERENCES "Groupe"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingAssignment" ADD CONSTRAINT "TeachingAssignment_semestreId_fkey" FOREIGN KEY ("semestreId") REFERENCES "Semestre"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationCentrale" ADD CONSTRAINT "EvaluationCentrale_ecueId_fkey" FOREIGN KEY ("ecueId") REFERENCES "ECUE"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationCentrale" ADD CONSTRAINT "EvaluationCentrale_groupeId_fkey" FOREIGN KEY ("groupeId") REFERENCES "Groupe"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationCentrale" ADD CONSTRAINT "EvaluationCentrale_semestreId_fkey" FOREIGN KEY ("semestreId") REFERENCES "Semestre"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationCentrale" ADD CONSTRAINT "EvaluationCentrale_anneeId_fkey" FOREIGN KEY ("anneeId") REFERENCES "AnneeScolaire"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteEvaluation" ADD CONSTRAINT "NoteEvaluation_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "InscriptionAnnuelle"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationEtudiant" ADD CONSTRAINT "EvaluationEtudiant_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "EvaluationCentrale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationEtudiant" ADD CONSTRAINT "EvaluationEtudiant_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationEtudiant" ADD CONSTRAINT "EvaluationEtudiant_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "InscriptionAnnuelle"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SemainePedagogique" ADD CONSTRAINT "SemainePedagogique_semestreId_fkey" FOREIGN KEY ("semestreId") REFERENCES "Semestre"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionProgramme" ADD CONSTRAINT "VersionProgramme_formationId_fkey" FOREIGN KEY ("formationId") REFERENCES "Formation"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionProgrammeAnnee" ADD CONSTRAINT "VersionProgrammeAnnee_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "VersionProgramme"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionProgrammeAnnee" ADD CONSTRAINT "VersionProgrammeAnnee_anneeId_fkey" FOREIGN KEY ("anneeId") REFERENCES "AnneeScolaire"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Niveau" ADD CONSTRAINT "Niveau_formationId_fkey" FOREIGN KEY ("formationId") REFERENCES "Formation"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NiveauSemestre" ADD CONSTRAINT "NiveauSemestre_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NiveauSemestre" ADD CONSTRAINT "NiveauSemestre_semestreId_fkey" FOREIGN KEY ("semestreId") REFERENCES "Semestre"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UE" ADD CONSTRAINT "UE_semestreId_fkey" FOREIGN KEY ("semestreId") REFERENCES "Semestre"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ECUE" ADD CONSTRAINT "ECUE_ueId_fkey" FOREIGN KEY ("ueId") REFERENCES "UE"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Groupe" ADD CONSTRAINT "Groupe_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Groupe" ADD CONSTRAINT "Groupe_anneeId_fkey" FOREIGN KEY ("anneeId") REFERENCES "AnneeScolaire"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionAnnuelle" ADD CONSTRAINT "InscriptionAnnuelle_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionAnnuelle" ADD CONSTRAINT "InscriptionAnnuelle_formationId_fkey" FOREIGN KEY ("formationId") REFERENCES "Formation"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionAnnuelle" ADD CONSTRAINT "InscriptionAnnuelle_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionAnnuelle" ADD CONSTRAINT "InscriptionAnnuelle_anneeId_fkey" FOREIGN KEY ("anneeId") REFERENCES "AnneeScolaire"("idCentral") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionAnnuelle" ADD CONSTRAINT "InscriptionAnnuelle_groupeTdId_fkey" FOREIGN KEY ("groupeTdId") REFERENCES "Groupe"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionAnnuelle" ADD CONSTRAINT "InscriptionAnnuelle_groupeTpId_fkey" FOREIGN KEY ("groupeTpId") REFERENCES "Groupe"("idCentral") ON DELETE SET NULL ON UPDATE CASCADE;

