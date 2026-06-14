-- AlterTable
ALTER TABLE "public"."Attachment" ALTER COLUMN "waveform" DROP NOT NULL,
ALTER COLUMN "waveform" DROP DEFAULT,
ALTER COLUMN "waveform" SET DATA TYPE TEXT;
