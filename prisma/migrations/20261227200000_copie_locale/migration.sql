-- CreateTable
CREATE TABLE "CopieLocale" (
    "id" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "nomFichier" TEXT NOT NULL,
    "typeMime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "contenu" BYTEA,
    "statut" TEXT NOT NULL DEFAULT 'ACTIF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "annuleLe" TIMESTAMP(3),

    CONSTRAINT "CopieLocale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CopieLocale_entite_idCentral_statut_idx" ON "CopieLocale"("entite", "idCentral", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "CopieLocale_entite_idCentral_version_key" ON "CopieLocale"("entite", "idCentral", "version");
