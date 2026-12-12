BEGIN;
CREATE TYPE "SupplierStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TABLE "Supplier" (
 "id" UUID NOT NULL DEFAULT gen_random_uuid(),
 "organizationId" UUID NOT NULL,
 "name" TEXT NOT NULL,
 "taxId" TEXT, "email" TEXT, "phone" TEXT, "address" TEXT,
 "status" "SupplierStatus" NOT NULL DEFAULT 'ACTIVE',
 "version" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "Supplier_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Supplier_organizationId_id_key" ON "Supplier"("organizationId", "id");
CREATE INDEX "Supplier_organizationId_name_id_idx" ON "Supplier"("organizationId", "name", "id");
COMMIT;
