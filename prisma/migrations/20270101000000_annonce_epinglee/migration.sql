-- Épinglage des annonces par l'administration : présence dans l'en-tête du
-- tableau de bord et durée de vie. Colonnes additives, sans suppression ni
-- modification de donnée existante.
ALTER TABLE "Announcement" ADD COLUMN "pinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Announcement" ADD COLUMN "pinnedUntil" TIMESTAMP(3);

CREATE INDEX "Announcement_pinned_pinnedUntil_idx" ON "Announcement"("pinned", "pinnedUntil");
