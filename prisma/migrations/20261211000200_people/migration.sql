BEGIN;
CREATE TYPE "PersonStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TABLE "Person" (
 "id" UUID NOT NULL DEFAULT gen_random_uuid(),
 "organizationId" UUID NOT NULL,
 "firstName" TEXT NOT NULL, "lastName" TEXT NOT NULL,
 "employeeNumber" TEXT, "email" TEXT, "phone" TEXT, "department" TEXT, "position" TEXT,
 "status" "PersonStatus" NOT NULL DEFAULT 'ACTIVE',
 "version" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Person_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "Person_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Person_organizationId_id_key" ON "Person"("organizationId", "id");
CREATE INDEX "Person_organizationId_lastName_firstName_id_idx" ON "Person"("organizationId", "lastName", "firstName", "id");
ALTER TABLE "User" ADD COLUMN "personId" UUID;
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_personId_fkey" FOREIGN KEY ("organizationId", "personId") REFERENCES "Person"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;
COMMIT;
