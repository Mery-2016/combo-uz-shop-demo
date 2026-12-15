import { Prisma, type DimoutLevel } from "@prisma/client";
import { prisma } from "./db";

export interface CatalogPreviewModel {
  id: string;
  slug: string;
  nameRu: string;
  nameUz: string;
}

export interface CatalogCard {
  id: string;
  sku: string | null;
  nameRu: string;
  nameUz: string;
  collection: string;
  colorHex: string;
  textureUrl: string | null;
  pricePerSqmUzs: number;
  pricePerSash: boolean;
  isRetail: boolean;
  isDemo: boolean;
  productId: string;
  productSlug: string;
  productNameRu: string;
  productNameUz: string;
  categorySlug: string;
}

const PAGE_SIZE = 12;
const cassetteOrMini = Prisma.sql`CASE
  WHEN c.slug IN ('cassette', 'mini') THEN c.slug
  ELSE substring(p.slug FROM '(?:^|-)(cassette|mini)(?:-|$)')
END`;
const effectiveRate = Prisma.sql`CASE p."pricingRuleType"
  WHEN 'PLISSE' THEN CASE WHEN f."plisseUpToOneUzs" > 0 THEN f."plisseUpToHalfUzs" END
  WHEN 'COMMON_RAIL' THEN COALESCE(pf."overridePricePerSqmUzs", f."pricePerSqmUzs")
  WHEN 'CASSETTE_MINI' THEN CASE (${cassetteOrMini})
    WHEN 'cassette' THEN COALESCE(pf."overridePricePerSqmUzs", f."cassettePricePerSqmUzs")
    WHEN 'mini' THEN COALESCE(pf."overridePricePerSqmUzs", f."miniPricePerSqmUzs")
  END
END`;

export async function listCatalogCards({ category, colorGroup, dimout, maxPrice, search, page }: {
  category: string | null; colorGroup: string | null; dimout: DimoutLevel | null; maxPrice: number | null; search: string; page: number;
}) {
  const filters = [
    Prisma.sql`f."isActive" AND p."isActive" AND c."isActive"`,
    Prisma.sql`${effectiveRate} > 0`,
    ...(category ? [Prisma.sql`c.slug = ${category}`] : []),
    ...(colorGroup ? [Prisma.sql`f."colorGroup" = ${colorGroup}`] : []),
    ...(search ? [Prisma.sql`(strpos(lower(f."nameRu"), lower(${search})) > 0 OR
      strpos(lower(f."nameUz"), lower(${search})) > 0 OR strpos(lower(f.collection), lower(${search})) > 0 OR
      (f."retailSource" IS NULL AND strpos(lower(f.sku), lower(${search})) > 0))`] : []),
    ...(dimout ? [Prisma.sql`f."dimoutLevel" = ${dimout}::"DimoutLevel"`] : []),
    ...(maxPrice === null ? [] : [Prisma.sql`${effectiveRate} <= ${maxPrice}`]),
  ];
  const rows = await prisma.$queryRaw<CatalogCard[]>`
    SELECT f.id, CASE WHEN f."retailSource" IS NULL THEN f.sku END AS sku, f."nameRu", f."nameUz", f.collection, f."colorHex", f."textureUrl",
      f."retailSource" IS NOT NULL AS "isRetail",
      f."isDemo" OR (p."isDemo" AND f."retailSource" IS NULL) AS "isDemo", ${effectiveRate} AS "pricePerSqmUzs",
      p."pricingRuleType" = 'PLISSE' AS "pricePerSash",
      p.id AS "productId", p.slug AS "productSlug", p."nameRu" AS "productNameRu",
      p."nameUz" AS "productNameUz", c.slug AS "categorySlug"
    FROM "ProductFabric" pf
    JOIN "Fabric" f ON f.id = pf."fabricId"
    JOIN "Product" p ON p.id = pf."productId"
    JOIN "Category" c ON c.id = p."categoryId"
    WHERE ${Prisma.join(filters, " AND ")}
    ORDER BY "pricePerSqmUzs", c."sortOrder", f.sku, p.slug
    LIMIT ${PAGE_SIZE + 1} OFFSET ${(page - 1) * PAGE_SIZE}
  `;
  return { cards: rows.slice(0, PAGE_SIZE), hasNext: rows.length > PAGE_SIZE, page };
}
