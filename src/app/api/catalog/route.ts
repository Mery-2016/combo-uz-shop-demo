import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DimoutLevel } from "@prisma/client";
import { listCatalogCards } from "@/lib/catalog-query";
import { fabricPricing } from "@/lib/calculator";
import { displayBlindName } from "@/lib/blind-visual";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const colorGroup = searchParams.get("color");
  const rawDimout = searchParams.get("dimout");
  const dimoutLevel = Object.values(DimoutLevel).find((level) => level === rawDimout) ?? null;
  const maxPriceRaw = searchParams.get("maxPrice");
  const maxPriceNumber = maxPriceRaw ? Number(maxPriceRaw) : NaN;
  const maxPrice = Number.isInteger(maxPriceNumber) && maxPriceNumber >= 0 && maxPriceNumber <= 2147483647 ? maxPriceNumber : null;

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  if (searchParams.get("view") === "cards") {
    const page = Math.min(10000, Math.max(1, Number.parseInt(searchParams.get("page") ?? "", 10) || 1));
    const search = (searchParams.get("q") ?? "").trim().slice(0, 100);
    const result = await listCatalogCards({ category, colorGroup, dimout: dimoutLevel, maxPrice, search, page });
    const previewModels = category && page === 1 && !result.cards.length && !colorGroup && !rawDimout && maxPrice === null && !search
      ? await prisma.product.findMany({
        where: { isActive: true, category: { isActive: true, slug: category } },
        select: { id: true, slug: true, nameRu: true, nameUz: true },
        orderBy: { nameRu: "asc" },
      })
      : [];
    return NextResponse.json({ categories, ...result, cards: result.cards.map(card => ({
      ...card,
      productNameRu: displayBlindName(card.productSlug, card.productNameRu),
      productNameUz: displayBlindName(card.productSlug, card.productNameUz),
    })), previewModels });
  }

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      category: { isActive: true, ...(category ? { slug: category } : {}) },
    },
    include: {
      category: true,
      optionCompatibility: {
        include: { option: true },
      },
      mediaAssets: { where: { assetType: { in: ["MODEL_3D", "PROFILE_SCHEMA"] } }, select: { id: true, url: true, assetType: true }, orderBy: { sortOrder: "asc" } },
      productFabrics: {
        where: { fabric: { isActive: true } },
        include: { fabric: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const fabrics = await prisma.fabric.findMany({
    where: {
      isActive: true,
      ...(colorGroup ? { colorGroup } : {}),
      ...(dimoutLevel ? { dimoutLevel } : {}),
      ...(maxPrice !== null
        ? { pricePerSqmUzs: { lte: maxPrice } }
        : {}),
      ...(category
        ? {
            productFabrics: {
              some: {
                product: { category: { slug: category } },
              },
            },
          }
        : {}),
    },
    orderBy: { pricePerSqmUzs: "asc" },
  });

  const prepaymentSetting = await prisma.siteSetting.findUnique({
    where: { key: "prepaymentConfig" },
  });
  const publicFabric = <T extends { retailSource: unknown }>(fabric: T) => ({
    ...fabric, retailSource: fabric.retailSource ? { imported: true } : null,
  });

  return NextResponse.json({
    categories,
    products: products.map((product) => ({
      ...product,
      nameRu: displayBlindName(product.slug, product.nameRu),
      nameUz: displayBlindName(product.slug, product.nameUz),
      productFabrics: product.productFabrics.filter(({ fabric, overridePricePerSqmUzs }) =>
        fabricPricing(product, fabric, overridePricePerSqmUzs))
        .map((link) => ({ ...link, fabric: publicFabric(link.fabric) })),
    })),
    fabrics: fabrics.map(publicFabric),
    prepaymentConfig: prepaymentSetting?.valueJson ?? { defaultPercent: 50 },
  });
}
