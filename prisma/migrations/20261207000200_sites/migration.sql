BEGIN;

CREATE TYPE "SiteStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "Site" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizationId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "status" "SiteStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Site_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Site_code_format" CHECK ("code" ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
    CONSTRAINT "Site_organizationId_fkey" FOREIGN KEY ("organizationId")
      REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Site_organizationId_id_key" ON "Site"("organizationId", "id");
CREATE UNIQUE INDEX "Site_organizationId_code_key" ON "Site"("organizationId", "code");
CREATE INDEX "Site_organizationId_name_id_idx" ON "Site"("organizationId", "name", "id");

COMMIT;
