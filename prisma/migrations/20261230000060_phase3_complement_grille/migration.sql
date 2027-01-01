-- Grille horaire : identifiant central, créneaux et pauses structurés.
-- Aucune valeur par défaut pour fuseau et jours ; les lignes existantes sont conservées.
ALTER TABLE "HoraireGrille"
  ADD COLUMN "idCentral" TEXT,
  ADD COLUMN "creneaux" TEXT,
  ADD COLUMN "pauses" TEXT;
ALTER TABLE "HoraireGrille" ALTER COLUMN "fuseau" DROP DEFAULT;
ALTER TABLE "HoraireGrille" ALTER COLUMN "jours" DROP DEFAULT;
CREATE UNIQUE INDEX "HoraireGrille_idCentral_key" ON "HoraireGrille"("idCentral");
