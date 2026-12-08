-- Featured Post owner approvals (December 2026). Additive: a new table that
-- nothing existing reads, so it is safe to auto-apply on deploy.

-- CreateTable
CREATE TABLE "FeaturedApproval" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "restaurantName" TEXT NOT NULL,
    "roles" TEXT NOT NULL,
    "mustHaves" TEXT NOT NULL,
    "previewUrl" TEXT,
    "sentToPhone" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "approverName" TEXT,
    "approverRole" TEXT,
    "authorityConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "termsVersion" TEXT,
    "approverIp" TEXT,
    "approverUserAgent" TEXT,

    CONSTRAINT "FeaturedApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FeaturedApproval_code_key" ON "FeaturedApproval"("code");
