-- Location-based pricing + ICP floor (December 2026)
ALTER TABLE "Operator" ADD COLUMN "locationCount" INTEGER;
ALTER TABLE "Operator" ADD COLUMN "icpException" BOOLEAN NOT NULL DEFAULT false;
