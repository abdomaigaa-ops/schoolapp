-- CreateTable
CREATE TABLE "DocumentOfficiel" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'ACTIF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "annuleLe" TIMESTAMP(3),

    CONSTRAINT "DocumentOfficiel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentOfficielVersion" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "nomFichier" TEXT NOT NULL,
    "typeMime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "contenu" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentOfficielVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentOfficiel_studentId_statut_updatedAt_idx" ON "DocumentOfficiel"("studentId", "statut", "updatedAt");

-- CreateIndex
CREATE INDEX "DocumentOfficielVersion_documentId_createdAt_idx" ON "DocumentOfficielVersion"("documentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentOfficielVersion_documentId_numero_key" ON "DocumentOfficielVersion"("documentId", "numero");

-- AddForeignKey
ALTER TABLE "DocumentOfficiel" ADD CONSTRAINT "DocumentOfficiel_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentOfficielVersion" ADD CONSTRAINT "DocumentOfficielVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "DocumentOfficiel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
