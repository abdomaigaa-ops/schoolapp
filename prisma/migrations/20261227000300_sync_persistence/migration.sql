-- Persistance de la synchronisation (API entrante + file sortante).
CREATE TABLE "SyncEvenementEntrant" (
    "id" TEXT NOT NULL,
    "idEvenement" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "idCentral" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "donnees" JSONB NOT NULL,
    "auteur" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "dateReception" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statut" TEXT NOT NULL,

    CONSTRAINT "SyncEvenementEntrant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SyncEvenementEntrant_idEvenement_key" ON "SyncEvenementEntrant"("idEvenement");

CREATE INDEX "SyncEvenementEntrant_entite_idCentral_idx" ON "SyncEvenementEntrant"("entite", "idCentral");

CREATE TABLE "SyncFileSortante" (
    "id" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "idCentral" TEXT,
    "operation" TEXT NOT NULL,
    "donnees" JSONB NOT NULL,
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'en_attente',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acquitteLe" TIMESTAMP(3),
    "erreur" TEXT,

    CONSTRAINT "SyncFileSortante_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SyncFileSortante_cle_key" ON "SyncFileSortante"("cle");

CREATE INDEX "SyncFileSortante_statut_creeLe_idx" ON "SyncFileSortante"("statut", "creeLe");
