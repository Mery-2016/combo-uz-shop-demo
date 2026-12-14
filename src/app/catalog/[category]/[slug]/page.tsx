import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ProductDetails } from "./ProductDetails";
import { hasFabricTariff } from "@/lib/calculator";

export default async function ProductPage({ params, searchParams }: {
  params: Promise<{ category: string; slug: string }>;
  searchParams: Promise<{ fabric?: string }>;
}) {
  const [{ category, slug }, search] = await Promise.all([params, searchParams]);
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true, category: { slug: category, isActive: true } },
    include: {
      category: true,
      productFabrics: { where: { fabric: { isActive: true } }, include: { fabric: true }, orderBy: { fabric: { sku: "asc" } } },
      optionCompatibility: { where: { option: { isActive: true, group: { not: "CONTROL_SIDE" } } }, include: { option: true } },
      mediaAssets: { where: { assetType: "PHOTO" }, orderBy: { sortOrder: "asc" }, select: { id: true, url: true } },
    },
  });
  if (!product) notFound();
  const productFabrics = product.productFabrics.filter(({ fabric, overridePricePerSqmUzs }) =>
    hasFabricTariff(product.slug, product.pricingRuleType, fabric, overridePricePerSqmUzs))
    .map((link) => ({ ...link, fabric: { ...link.fabric, retailSource: link.fabric.retailSource ? { imported: true } : null } }));
  return <ProductDetails product={{ ...product, productFabrics }} initialFabric={search.fabric} />;
}
