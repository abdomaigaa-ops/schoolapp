-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "passwordExpiresAt" TIMESTAMP(3),
ADD COLUMN     "personalEmail" TEXT;

-- AlterTable
ALTER TABLE "Teacher" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "passwordExpiresAt" TIMESTAMP(3),
ADD COLUMN     "personalEmail" TEXT;

-- CreateTable
CREATE TABLE "SemainePedagogique" (
    "id" TEXT NOT NULL,
    "semestre" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "dateDebut" TEXT NOT NULL,
    "dateFin" TEXT NOT NULL,
    "affichee" BOOLEAN NOT NULL DEFAULT true,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SemainePedagogique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeriodeSurveillance" (
    "id" TEXT NOT NULL,
    "libelle" TEXT NOT NULL DEFAULT '',
    "du" TEXT NOT NULL,
    "au" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PeriodeSurveillance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DemandeReinitialisationMotDePasse" (
    "id" TEXT NOT NULL,
    "identifiant" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "emailAcademique" TEXT NOT NULL,
    "emailPersonnel" TEXT NOT NULL,
    "acteurType" TEXT,
    "acteurId" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'en_attente',
    "signalement" BOOLEAN NOT NULL DEFAULT false,
    "signalementMotif" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traiteeLe" TIMESTAMP(3),
    "traiteePar" TEXT,

    CONSTRAINT "DemandeReinitialisationMotDePasse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionChangementMotDePasse" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "acteurType" TEXT NOT NULL,
    "acteurId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionChangementMotDePasse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailSimule" (
    "id" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "corps" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailSimule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SemainePedagogique_semestre_idx" ON "SemainePedagogique"("semestre");

-- CreateIndex
CREATE UNIQUE INDEX "SemainePedagogique_semestre_numero_key" ON "SemainePedagogique"("semestre", "numero");

-- CreateIndex
CREATE INDEX "DemandeReinitialisationMotDePasse_statut_creeLe_idx" ON "DemandeReinitialisationMotDePasse"("statut", "creeLe");

-- CreateIndex
CREATE INDEX "DemandeReinitialisationMotDePasse_identifiant_creeLe_idx" ON "DemandeReinitialisationMotDePasse"("identifiant", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "SessionChangementMotDePasse_tokenHash_key" ON "SessionChangementMotDePasse"("tokenHash");

-- CreateIndex
CREATE INDEX "SessionChangementMotDePasse_acteurType_acteurId_idx" ON "SessionChangementMotDePasse"("acteurType", "acteurId");

