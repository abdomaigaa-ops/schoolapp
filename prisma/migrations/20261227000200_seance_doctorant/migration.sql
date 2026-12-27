-- Séances hebdomadaires des affectations doctorant (TP/TD) en base.
CREATE TABLE "SeanceDoctorant" (
    "id" TEXT NOT NULL,
    "affectationId" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 1,
    "jour" TEXT NOT NULL,
    "debut" TEXT NOT NULL,
    "fin" TEXT NOT NULL,
    "salle" TEXT NOT NULL,
    "groupe" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeanceDoctorant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SeanceDoctorant_affectationId_idx" ON "SeanceDoctorant"("affectationId");
