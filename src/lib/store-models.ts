import { prisma } from "@/lib/db";
import { fabricPricing } from "@/lib/calculator";
import { displayBlindName } from "@/lib/blind-visual";




export async function getModels() {
  const products = await prisma.product.findMany({
    where: { isActive: true, category: { isActive: true } },
    orderBy: [{ category: { sortOrder: "asc" } }, { nameRu: "asc" }],
    include: {
      category: true,
      productFabrics: { where: { fabric: { isActive: true } }, include: { fabric: true } },
    },
  });
  const models = products.map((product) => {
    const samples = product.productFabrics.flatMap(({ fabric, overridePricePerSqmUzs }) => {
      const tariff = fabricPricing(product, fabric, overridePricePerSqmUzs);
      if (!tariff) return [];
      const price = tariff.ruleType === "PLISSE"
        ? Math.min(tariff.plisseUpToHalfUzs, tariff.plisseUpToOneUzs)
        : tariff.pricePerSqmUzs;
      return [{ price, id: fabric.id, nameRu: fabric.nameRu, nameUz: fabric.nameUz, created: fabric.createdAt.getTime() }];
    });
    const sample = samples.sort((a, b) => a.price - b.price)[0] ?? null;
    const newest = samples.sort((a,b) => b.created - a.created)[0] ?? null;
    return {
      id: product.id, nameRu: displayBlindName(product.slug, product.nameRu), nameUz: displayBlindName(product.slug, product.nameUz),
      category: product.category.slug, labelRu: product.category.nameRu, labelUz: product.category.nameUz,
      sample, newest,
    };
  });
  return models;
}
