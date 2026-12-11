BEGIN;

CREATE TYPE "LocationType" AS ENUM ('SITE', 'BUILDING', 'FLOOR', 'DEPARTMENT', 'ROOM', 'OFFICE', 'WAREHOUSE', 'AREA', 'OTHER');
CREATE TYPE "LocationStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "Location" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizationId" UUID NOT NULL,
    "siteId" UUID NOT NULL,
    "parentId" UUID,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "LocationType" NOT NULL,
    "status" "LocationStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Location_code_format" CHECK ("code" ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
    CONSTRAINT "Location_parent_not_self" CHECK ("parentId" <> "id"),
    CONSTRAINT "Location_organizationId_siteId_fkey" FOREIGN KEY ("organizationId", "siteId")
      REFERENCES "Site"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Location_organizationId_id_key" ON "Location"("organizationId", "id");
CREATE UNIQUE INDEX "Location_organizationId_siteId_id_key" ON "Location"("organizationId", "siteId", "id");
CREATE UNIQUE INDEX "Location_organizationId_siteId_code_key" ON "Location"("organizationId", "siteId", "code");
CREATE INDEX "Location_organizationId_name_id_idx" ON "Location"("organizationId", "name", "id");
CREATE INDEX "Location_organizationId_siteId_name_id_idx" ON "Location"("organizationId", "siteId", "name", "id");
CREATE INDEX "Location_organizationId_siteId_parentId_idx" ON "Location"("organizationId", "siteId", "parentId");

ALTER TABLE "Location" ADD CONSTRAINT "Location_organizationId_siteId_parentId_fkey"
  FOREIGN KEY ("organizationId", "siteId", "parentId")
  REFERENCES "Location"("organizationId", "siteId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
