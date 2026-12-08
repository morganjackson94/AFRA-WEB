-- Per-operator screening model (December 2026). Additive: existing operators
-- get the default "knockouts", so their questions and billing are unchanged;
-- provision() sets "instahire" for new operators. Safe to auto-apply.

-- AlterTable
ALTER TABLE "Operator" ADD COLUMN     "screeningModel" TEXT NOT NULL DEFAULT 'knockouts';
