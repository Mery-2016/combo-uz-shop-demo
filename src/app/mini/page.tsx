import { prisma } from "@/lib/db";
import { fabricPricing } from "@/lib/calculator";
import { MiniStore } from "./MiniStore";

export const dynamic = "force-dynamic";

export default async function MiniPage() {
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
      return [{ price, id: fabric.id, color: fabric.colorHex, striped: !!fabric.stripePatternJson || fabric.dimoutLevel === "DAY_NIGHT" }];
    });
    const sample = samples.sort((a, b) => a.price - b.price)[0] ?? null;
    return { id: product.id, nameRu: product.nameRu, nameUz: product.nameUz,
      category: product.category.slug, sample };
  });
  return <MiniStore models={models} />;
}
