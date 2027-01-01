-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "annule" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "annuleLe" TIMESTAMP(3);
