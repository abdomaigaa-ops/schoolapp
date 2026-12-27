-- Stockage local des copies des documents officiels reçus de la plateforme centrale.
CREATE TABLE "DocumentOfficiel" (
    "id" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "studentId" TEXT,
    "audience" TEXT,
    "content" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "sha256" TEXT NOT NULL,
    "etat" TEXT NOT NULL DEFAULT 'disponible',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentOfficiel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentOfficiel_idCentral_version_key" ON "DocumentOfficiel"("idCentral", "version");

CREATE INDEX "DocumentOfficiel_idCentral_idx" ON "DocumentOfficiel"("idCentral");

CREATE INDEX "DocumentOfficiel_studentId_idx" ON "DocumentOfficiel"("studentId");
