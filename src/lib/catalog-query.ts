import { Prisma, type DimoutLevel } from "@prisma/client";
import { prisma } from "./db";

export interface CatalogCard {
  id: string;
  sku: string;
  nameRu: string;
  nameUz: string;
  collection: string;
  colorHex: string;
  textureUrl: string | null;
  pricePerSqmUzs: number;
  pricePerSash: boolean;
  isDemo: boolean;
  productId: string;
  productSlug: string;
  productNameRu: string;
  productNameUz: string;
  categorySlug: string;
}

const PAGE_SIZE = 12;
const effectiveRate = Prisma.sql`COALESCE(pf."overridePricePerSqmUzs",
  CASE WHEN p."pricingRuleType" = 'PLISSE' THEN f."plisseUpToHalfUzs"
       WHEN p."slug" LIKE '%cassette%' THEN NULLIF(f."cassettePricePerSqmUzs", 0)
       WHEN p."slug" LIKE '%mini%' THEN NULLIF(f."miniPricePerSqmUzs", 0) END,
  f."pricePerSqmUzs")`;

export async function listCatalogCards({ category, colorGroup, dimout, maxPrice, page }: {
  category: string | null; colorGroup: string | null; dimout: DimoutLevel | null; maxPrice: number | null; page: number;
}) {
  const filters = [
    Prisma.sql`f."isActive" AND p."isActive" AND c."isActive"`,
    ...(category ? [Prisma.sql`c.slug = ${category}`] : []),
    ...(colorGroup ? [Prisma.sql`f."colorGroup" = ${colorGroup}`] : []),
    ...(dimout ? [Prisma.sql`f."dimoutLevel" = ${dimout}::"DimoutLevel"`] : []),
    ...(maxPrice === null ? [] : [Prisma.sql`${effectiveRate} <= ${maxPrice}`]),
  ];
  const rows = await prisma.$queryRaw<CatalogCard[]>`
    SELECT f.id, f.sku, f."nameRu", f."nameUz", f.collection, f."colorHex", f."textureUrl",
      f."isDemo" OR p."isDemo" AS "isDemo", ${effectiveRate} AS "pricePerSqmUzs",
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
