/*
  Warnings:

  - Added the required column `cleanText` to the `OCRPage` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OCRBlockType" AS ENUM ('HEADING', 'PARAGRAPH', 'LIST', 'TABLE', 'UNKNOWN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "WarningCode" ADD VALUE 'DIAGRAM_HEAVY';
ALTER TYPE "WarningCode" ADD VALUE 'MULTI_COLUMN_ORDER';
ALTER TYPE "WarningCode" ADD VALUE 'HANDWRITING_NOISE';
ALTER TYPE "WarningCode" ADD VALUE 'DOCX_VISUAL_LOSS';

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "coverageScore" DOUBLE PRECISION,
ADD COLUMN     "ocrQualityScore" DOUBLE PRECISION,
ADD COLUMN     "parseQualityScore" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "DocumentChunk" ADD COLUMN     "coverageScore" DOUBLE PRECISION,
ADD COLUMN     "parseQualityScore" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "OCRBlock" ADD COLUMN     "blockType" "OCRBlockType" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "rawText" TEXT;

-- AlterTable
ALTER TABLE "OCRPage" ADD COLUMN     "cleanText" TEXT NOT NULL,
ADD COLUMN     "qualityScore" DOUBLE PRECISION,
ADD COLUMN     "rawText" TEXT;

-- AlterTable
ALTER TABLE "OCRRun" ADD COLUMN     "qualityScore" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "ParsingJob" ALTER COLUMN "parseMode" DROP NOT NULL;
