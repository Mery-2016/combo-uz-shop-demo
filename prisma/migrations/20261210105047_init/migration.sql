-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('BUYER', 'SELLER', 'ADMIN');

-- CreateEnum
CREATE TYPE "PricingRuleType" AS ENUM ('COMMON_RAIL', 'CASSETTE_MINI', 'PLISSE');

-- CreateEnum
CREATE TYPE "DimoutLevel" AS ENUM ('TULLE', 'DIMOUT', 'BLACKOUT', 'DAY_NIGHT');

-- CreateEnum
CREATE TYPE "OptionGroup" AS ENUM ('MECHANISM', 'CONTROL_SIDE', 'MOUNTING');

-- CreateEnum
CREATE TYPE "MediaAssetType" AS ENUM ('PHOTO', 'TEXTURE', 'PROFILE_SCHEMA', 'MODEL_3D');

-- CreateEnum
CREATE TYPE "CityType" AS ENUM ('TASHKENT', 'REGION');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'ASSIGNED', 'MEASURED', 'ESTIMATE_SENT', 'APPROVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PRELIMINARY_CALC', 'MEASUREMENT', 'ESTIMATE_APPROVED', 'PREPAYMENT_PAID', 'IN_PRODUCTION', 'INSTALLATION', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EstimateStatus" AS ENUM ('DRAFT', 'SENT_TO_BUYER', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('DOO_PAYMENTS_DEMO', 'DOO_PAYMENTS');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'BUYER',
    "preferredLocale" TEXT NOT NULL DEFAULT 'ru',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameRu" TEXT NOT NULL,
    "nameUz" TEXT NOT NULL,
    "descriptionRu" TEXT NOT NULL,
    "descriptionUz" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameRu" TEXT NOT NULL,
    "nameUz" TEXT NOT NULL,
    "descriptionRu" TEXT NOT NULL,
    "descriptionUz" TEXT NOT NULL,
    "collection" TEXT,
    "pricingRuleType" "PricingRuleType" NOT NULL DEFAULT 'COMMON_RAIL',
    "supportsPerSash" BOOLEAN NOT NULL DEFAULT false,
    "minWidthCm" INTEGER NOT NULL DEFAULT 30,
    "maxWidthCm" INTEGER NOT NULL DEFAULT 260,
    "minHeightCm" INTEGER NOT NULL DEFAULT 30,
    "maxHeightCm" INTEGER NOT NULL DEFAULT 300,
    "boxDepthMm" INTEGER,
    "wallProjectionMm" INTEGER,
    "basePricePerSqmUzs" INTEGER NOT NULL,
    "sunProtection" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fabric" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "collection" TEXT NOT NULL,
    "nameRu" TEXT NOT NULL,
    "nameUz" TEXT NOT NULL,
    "colorGroup" TEXT NOT NULL,
    "colorHex" TEXT NOT NULL,
    "dimoutLevel" "DimoutLevel" NOT NULL,
    "pricePerSqmUzs" INTEGER NOT NULL,
    "cassettePricePerSqmUzs" INTEGER,
    "miniPricePerSqmUzs" INTEGER,
    "plisseUpToHalfUzs" INTEGER,
    "plisseUpToOneUzs" INTEGER,
    "textureUrl" TEXT,
    "stripePatternJson" JSONB,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fabric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductFabric" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "fabricId" TEXT NOT NULL,
    "overridePricePerSqmUzs" INTEGER,

    CONSTRAINT "ProductFabric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Option" (
    "id" TEXT NOT NULL,
    "group" "OptionGroup" NOT NULL,
    "code" TEXT NOT NULL,
    "nameRu" TEXT NOT NULL,
    "nameUz" TEXT NOT NULL,
    "priceDeltaUzs" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductOptionCompatibility" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "boxDepthMmOverride" INTEGER,
    "wallProjectionMmOverride" INTEGER,

    CONSTRAINT "ProductOptionCompatibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "productId" TEXT,
    "fabricId" TEXT,
    "assetType" "MediaAssetType" NOT NULL,
    "url" TEXT NOT NULL,
    "metaJson" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteSetting" (
    "key" TEXT NOT NULL,
    "valueJson" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "SitePage" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleRu" TEXT NOT NULL,
    "titleUz" TEXT NOT NULL,
    "bodyRu" TEXT NOT NULL,
    "bodyUz" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SitePage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceAuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "oldValueJson" JSONB,
    "newValueJson" JSONB NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedConfiguration" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "guestToken" TEXT,
    "title" TEXT NOT NULL,
    "totalActualSqm" DECIMAL(10,4) NOT NULL,
    "totalBillableSqm" DECIMAL(10,4) NOT NULL,
    "estimatedTotalUzs" INTEGER NOT NULL,
    "requiresManagerReview" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigWindow" (
    "id" TEXT NOT NULL,
    "configurationId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "fabricId" TEXT NOT NULL,
    "mountingOptionId" TEXT,
    "mechanismOptionId" TEXT,
    "controlSideOptionId" TEXT,
    "totalActualSqm" DECIMAL(10,4) NOT NULL,
    "totalBillableSqm" DECIMAL(10,4) NOT NULL,
    "optionsCostUzs" INTEGER NOT NULL DEFAULT 0,
    "subtotalUzs" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ConfigWindow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigSash" (
    "id" TEXT NOT NULL,
    "windowId" TEXT NOT NULL,
    "widthCm" INTEGER NOT NULL,
    "heightCm" INTEGER NOT NULL,
    "actualSqm" DECIMAL(10,4) NOT NULL,
    "billableSqm" DECIMAL(10,4) NOT NULL,
    "unitPricePerSqmUzs" INTEGER NOT NULL,
    "subtotalUzs" INTEGER NOT NULL,
    "requiresManagerReview" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ConfigSash_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeasurementLead" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "guestName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "cityType" "CityType" NOT NULL DEFAULT 'TASHKENT',
    "district" TEXT,
    "address" TEXT,
    "agreedTerms" BOOLEAN NOT NULL DEFAULT false,
    "noMeasurementsYet" BOOLEAN NOT NULL DEFAULT false,
    "linkedConfigurationId" TEXT,
    "preferredProductId" TEXT,
    "preferredFabricId" TEXT,
    "assignedSellerId" TEXT,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeasurementLead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "buyerId" TEXT,
    "sellerId" TEXT,
    "leadId" TEXT,
    "status" "OrderStatus" NOT NULL DEFAULT 'PRELIMINARY_CALC',
    "initialCalculationJson" JSONB NOT NULL,
    "finalTotalUzs" INTEGER NOT NULL,
    "requiredPrepaymentUzs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Estimate" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "leadId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdBySellerId" TEXT NOT NULL,
    "snapshotJson" JSONB NOT NULL,
    "totalUzs" INTEGER NOT NULL,
    "prepaymentPercent" INTEGER NOT NULL DEFAULT 50,
    "prepaymentUzs" INTEGER NOT NULL,
    "status" "EstimateStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedByBuyerAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Estimate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "estimateId" TEXT,
    "windowLabel" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "fabricId" TEXT NOT NULL,
    "dimensionsJson" JSONB NOT NULL,
    "actualSqm" DECIMAL(10,4) NOT NULL,
    "billableSqm" DECIMAL(10,4) NOT NULL,
    "pricePerSqmUzs" INTEGER NOT NULL,
    "optionsCostUzs" INTEGER NOT NULL DEFAULT 0,
    "lineTotalUzs" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "estimateId" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'DOO_PAYMENTS_DEMO',
    "externalTransactionId" TEXT,
    "amountUzs" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'UZS',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "failureReason" TEXT,
    "demoScenario" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentWebhookEvent" (
    "id" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'DOO_PAYMENTS_DEMO',
    "externalEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_categoryId_isActive_idx" ON "Product"("categoryId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Fabric_sku_key" ON "Fabric"("sku");

-- CreateIndex
CREATE INDEX "Fabric_isActive_dimoutLevel_colorGroup_idx" ON "Fabric"("isActive", "dimoutLevel", "colorGroup");

-- CreateIndex
CREATE INDEX "Fabric_pricePerSqmUzs_idx" ON "Fabric"("pricePerSqmUzs");

-- CreateIndex
CREATE UNIQUE INDEX "ProductFabric_productId_fabricId_key" ON "ProductFabric"("productId", "fabricId");

-- CreateIndex
CREATE UNIQUE INDEX "Option_code_key" ON "Option"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProductOptionCompatibility_productId_optionId_key" ON "ProductOptionCompatibility"("productId", "optionId");

-- CreateIndex
CREATE UNIQUE INDEX "SitePage_slug_key" ON "SitePage"("slug");

-- CreateIndex
CREATE INDEX "PriceAuditLog_entityType_entityId_idx" ON "PriceAuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "SavedConfiguration_guestToken_idx" ON "SavedConfiguration"("guestToken");

-- CreateIndex
CREATE INDEX "MeasurementLead_assignedSellerId_status_idx" ON "MeasurementLead"("assignedSellerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE INDEX "Order_buyerId_status_idx" ON "Order"("buyerId", "status");

-- CreateIndex
CREATE INDEX "Order_sellerId_status_idx" ON "Order"("sellerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_externalTransactionId_key" ON "Payment"("externalTransactionId");

-- CreateIndex
CREATE INDEX "Payment_estimateId_status_idx" ON "Payment"("estimateId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentWebhookEvent_externalEventId_key" ON "PaymentWebhookEvent"("externalEventId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductFabric" ADD CONSTRAINT "ProductFabric_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductFabric" ADD CONSTRAINT "ProductFabric_fabricId_fkey" FOREIGN KEY ("fabricId") REFERENCES "Fabric"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductOptionCompatibility" ADD CONSTRAINT "ProductOptionCompatibility_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductOptionCompatibility" ADD CONSTRAINT "ProductOptionCompatibility_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "Option"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_fabricId_fkey" FOREIGN KEY ("fabricId") REFERENCES "Fabric"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAuditLog" ADD CONSTRAINT "PriceAuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedConfiguration" ADD CONSTRAINT "SavedConfiguration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigWindow" ADD CONSTRAINT "ConfigWindow_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "SavedConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigWindow" ADD CONSTRAINT "ConfigWindow_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigWindow" ADD CONSTRAINT "ConfigWindow_fabricId_fkey" FOREIGN KEY ("fabricId") REFERENCES "Fabric"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigWindow" ADD CONSTRAINT "ConfigWindow_mountingOptionId_fkey" FOREIGN KEY ("mountingOptionId") REFERENCES "Option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigWindow" ADD CONSTRAINT "ConfigWindow_mechanismOptionId_fkey" FOREIGN KEY ("mechanismOptionId") REFERENCES "Option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigWindow" ADD CONSTRAINT "ConfigWindow_controlSideOptionId_fkey" FOREIGN KEY ("controlSideOptionId") REFERENCES "Option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigSash" ADD CONSTRAINT "ConfigSash_windowId_fkey" FOREIGN KEY ("windowId") REFERENCES "ConfigWindow"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeasurementLead" ADD CONSTRAINT "MeasurementLead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeasurementLead" ADD CONSTRAINT "MeasurementLead_assignedSellerId_fkey" FOREIGN KEY ("assignedSellerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeasurementLead" ADD CONSTRAINT "MeasurementLead_linkedConfigurationId_fkey" FOREIGN KEY ("linkedConfigurationId") REFERENCES "SavedConfiguration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeasurementLead" ADD CONSTRAINT "MeasurementLead_preferredProductId_fkey" FOREIGN KEY ("preferredProductId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeasurementLead" ADD CONSTRAINT "MeasurementLead_preferredFabricId_fkey" FOREIGN KEY ("preferredFabricId") REFERENCES "Fabric"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "MeasurementLead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Estimate" ADD CONSTRAINT "Estimate_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Estimate" ADD CONSTRAINT "Estimate_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "MeasurementLead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Estimate" ADD CONSTRAINT "Estimate_createdBySellerId_fkey" FOREIGN KEY ("createdBySellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_estimateId_fkey" FOREIGN KEY ("estimateId") REFERENCES "Estimate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_fabricId_fkey" FOREIGN KEY ("fabricId") REFERENCES "Fabric"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_estimateId_fkey" FOREIGN KEY ("estimateId") REFERENCES "Estimate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
