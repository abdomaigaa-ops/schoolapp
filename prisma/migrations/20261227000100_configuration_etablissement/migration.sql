-- Configuration de l'établissement en base : marque, calendrier et règles.
CREATE TABLE "ConfigurationEtablissement" (
    "id" TEXT NOT NULL,
    "document" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfigurationEtablissement_pkey" PRIMARY KEY ("id")
);
