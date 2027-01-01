-- Groupe.anneeId devient obligatoire : la clé étrangère passe de SET NULL à RESTRICT.
ALTER TABLE "Groupe" DROP CONSTRAINT "Groupe_anneeId_fkey";
ALTER TABLE "Groupe" ADD CONSTRAINT "Groupe_anneeId_fkey"
  FOREIGN KEY ("anneeId") REFERENCES "AnneeScolaire"("idCentral")
  ON DELETE RESTRICT ON UPDATE CASCADE;
