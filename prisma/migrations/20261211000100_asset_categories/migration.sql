BEGIN;

CREATE TYPE "AssetCategoryStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "AssetCategory" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizationId" UUID NOT NULL,
    "parentId" UUID,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "status" "AssetCategoryStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetCategory_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AssetCategory_code_format" CHECK ("code" ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
    CONSTRAINT "AssetCategory_parent_not_self" CHECK ("parentId" <> "id"),
    CONSTRAINT "AssetCategory_organizationId_fkey" FOREIGN KEY ("organizationId")
      REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AssetCategory_organizationId_parentId_fkey" FOREIGN KEY ("organizationId", "parentId")
      REFERENCES "AssetCategory"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION,
    CONSTRAINT "AssetCategory_organizationId_id_key" UNIQUE ("organizationId", "id")
);

CREATE UNIQUE INDEX "AssetCategory_organizationId_code_key" ON "AssetCategory"("organizationId", "code");
CREATE INDEX "AssetCategory_organizationId_name_id_idx" ON "AssetCategory"("organizationId", "name", "id");
CREATE INDEX "AssetCategory_organizationId_parentId_idx" ON "AssetCategory"("organizationId", "parentId");

COMMIT;
