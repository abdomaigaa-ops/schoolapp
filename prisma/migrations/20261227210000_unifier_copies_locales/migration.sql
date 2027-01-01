-- Un seul systeme de fichiers officiels : CopieLocale.
ALTER TABLE "CopieLocale" ADD COLUMN "studentId" TEXT,
ADD COLUMN "typeDocument" TEXT,
ADD COLUMN "titre" TEXT;

INSERT INTO "CopieLocale" (
    "id", "entite", "idCentral", "version", "nomFichier", "typeMime", "taille",
    "sha256", "contenu", "statut", "studentId", "typeDocument", "titre",
    "createdAt", "annuleLe"
)
SELECT
    v."id", 'DOCUMENT', d."id", v."numero", v."nomFichier", v."typeMime", v."taille",
    v."sha256", v."contenu", d."statut", d."studentId", d."type", d."titre",
    COALESCE(v."createdAt", d."createdAt"), d."annuleLe"
FROM "DocumentOfficielVersion" v
JOIN "DocumentOfficiel" d ON d."id" = v."documentId";

ALTER TABLE "DocumentOfficielVersion" DROP CONSTRAINT "DocumentOfficielVersion_documentId_fkey";
ALTER TABLE "DocumentOfficiel" DROP CONSTRAINT "DocumentOfficiel_studentId_fkey";
DROP TABLE "DocumentOfficielVersion";
DROP TABLE "DocumentOfficiel";

CREATE INDEX "CopieLocale_studentId_entite_statut_idx" ON "CopieLocale"("studentId", "entite", "statut");
