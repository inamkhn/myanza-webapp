-- AlterTable
ALTER TABLE "public"."Attachment" ADD COLUMN     "waveform" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[];
