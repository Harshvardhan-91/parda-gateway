-- AlterTable
ALTER TABLE "Project" ADD COLUMN "hiddenTypes" TEXT[] DEFAULT ARRAY[]::TEXT[];
