ALTER TABLE "MediaAsset" ADD COLUMN "fileBytes" BYTEA,
ADD COLUMN "contentType" TEXT;

ALTER TABLE "MeasurementLead" ADD COLUMN "reviewOnly" BOOLEAN NOT NULL DEFAULT false;
