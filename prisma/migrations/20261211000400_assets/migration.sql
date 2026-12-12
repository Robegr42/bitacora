BEGIN;

-- CreateEnum
CREATE TYPE "AssetStatus" AS ENUM ('DRAFT');

-- CreateTable
CREATE TABLE "Asset" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizationId" UUID NOT NULL,
    "publicId" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inventoryNumber" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "categoryId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "responsiblePersonId" UUID,
    "status" "AssetStatus" NOT NULL DEFAULT 'DRAFT',
    "serialNumber" TEXT,
    "manufacturer" TEXT,
    "model" TEXT,
    "purchaseDate" DATE,
    "purchasePrice" DECIMAL(19,4),
    "currency" VARCHAR(3),
    "supplierId" UUID,
    "invoiceNumber" TEXT,
    "warrantyUntil" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedBy" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Asset_publicId_key" ON "Asset"("publicId");

-- CreateIndex
CREATE INDEX "Asset_organizationId_createdAt_id_idx" ON "Asset"("organizationId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Asset_organizationId_id_key" ON "Asset"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_organizationId_inventoryNumber_key" ON "Asset"("organizationId", "inventoryNumber");

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_categoryId_fkey" FOREIGN KEY ("organizationId", "categoryId") REFERENCES "AssetCategory"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_locationId_fkey" FOREIGN KEY ("organizationId", "locationId") REFERENCES "Location"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_responsiblePersonId_fkey" FOREIGN KEY ("organizationId", "responsiblePersonId") REFERENCES "Person"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_supplierId_fkey" FOREIGN KEY ("organizationId", "supplierId") REFERENCES "Supplier"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_createdBy_fkey" FOREIGN KEY ("organizationId", "createdBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_organizationId_updatedBy_fkey" FOREIGN KEY ("organizationId", "updatedBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- Invariants not represented by Prisma's schema language.
ALTER TABLE "Asset"
    ADD CONSTRAINT "Asset_name_not_empty" CHECK (length(btrim("name")) > 0),
    ADD CONSTRAINT "Asset_inventory_number_not_empty" CHECK ("inventoryNumber" IS NULL OR length(btrim("inventoryNumber")) > 0),
    ADD CONSTRAINT "Asset_non_draft_requires_number" CHECK ("status" = 'DRAFT' OR "inventoryNumber" IS NOT NULL),
    ADD CONSTRAINT "Asset_purchase_price_nonnegative" CHECK ("purchasePrice" IS NULL OR ("purchasePrice" >= 0 AND "purchasePrice" <> 'NaN'::numeric)),
    ADD CONSTRAINT "Asset_purchase_price_currency_pair" CHECK (("purchasePrice" IS NULL) = ("currency" IS NULL)),
    ADD CONSTRAINT "Asset_currency_format" CHECK ("currency" IS NULL OR "currency" ~ '^[A-Z]{3}$');

COMMIT;
