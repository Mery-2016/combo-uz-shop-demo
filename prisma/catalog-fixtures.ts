import { DimoutLevel, PricingRuleType, type Prisma } from "@prisma/client";

// Product ranges come from PLAN.md. Sample colors, names, and unconfirmed limits are illustrative.
export const catalogFamilies = [
  { slug: "rollo", ru: "Ролло на общем карнизе", uz: "Umumiy karnizdagi Rollo", maxWidth: 260, maxHeight: 300,
    samples: [
      { code: "SAND", ru: "Песочный Dimout", uz: "Qumrang Dimout", group: "beige", color: "#C2A686", dimout: "DIMOUT", price: 130000 },
      { code: "STONE", ru: "Серый Blackout", uz: "Kulrang Blackout", group: "gray", color: "#64696D", dimout: "BLACKOUT", price: 280000 },
    ] },
  { slug: "double", ru: "Double, тюль и плотное полотно", uz: "Double, tyul va zich mato", maxWidth: 240, maxHeight: 300,
    samples: [{ code: "LINEN", ru: "Льняной дуэт", uz: "Zig‘ir dueti", group: "beige", color: "#C8BBA7", dimout: "DIMOUT", price: 250000 }] },
  { slug: "dikey", ru: "Вертикальные жалюзи Dikey", uz: "Dikey vertikal jalyuzi", maxWidth: 280, maxHeight: 400,
    samples: [{ code: "PEARL", ru: "Жемчужные ламели", uz: "Marvarid tusli lamellar", group: "white", color: "#DAD4CA", dimout: "DIMOUT", price: 230000 }] },
  { slug: "tulle", ru: "Тюлевые вертикальные жалюзи", uz: "Vertikal tyul jalyuzi", maxWidth: 240, maxHeight: 400,
    samples: [{ code: "IVORY", ru: "Молочная вуаль", uz: "Sutrang vual", group: "white", color: "#EEE7D5", dimout: "TULLE", price: 290000 }] },
  { slug: "vertical-tulle", ru: "Вертикальный тюль", uz: "Vertikal tyul", maxWidth: 280, maxHeight: 400,
    samples: [{ code: "CLOUD", ru: "Белый тюль", uz: "Oq tyul", group: "white", color: "#F3F1E9", dimout: "TULLE", price: 290000 }] },
  { slug: "plisse", ru: "Плиссе на створку", uz: "Tabaqaga o‘rnatiladigan Plisse", maxWidth: 140, maxHeight: 220, perSash: true,
    samples: [
      { code: "COTTON", ru: "Хлопковый белый", uz: "Paxta oqi", group: "white", color: "#E9E2D1", dimout: "DIMOUT", price: 125000, half: 100000, one: 125000 },
      { code: "OLIVE", ru: "Оливковый Honeycomb", uz: "Zaytunrang Honeycomb", group: "olive", color: "#80846D", dimout: "BLACKOUT", price: 430000, half: 330000, one: 430000 },
    ] },
  { slug: "horizontal-alu", ru: "Алюминиевые жалюзи 16 и 25 мм", uz: "16 va 25 mm alyuminiy jalyuzi", maxWidth: 220, maxHeight: 250,
    samples: [
      { code: "SILVER16", ru: "Серебро 16 мм", uz: "Kumush 16 mm", group: "gray", color: "#BCC3C8", dimout: "DIMOUT", price: 200000 },
      { code: "WHITE25", ru: "Белый 25 мм", uz: "Oq 25 mm", group: "white", color: "#EFEFEF", dimout: "DIMOUT", price: 200000 },
    ] },
  { slug: "photo-print", ru: "Рулонные шторы с фотопечатью", uz: "Fotobosma rulonli pardalar", maxWidth: 240, maxHeight: 300,
    samples: [{ code: "BASE", ru: "Основа Blackout для УФ-печати", uz: "UB bosma uchun Blackout matosi", group: "white", color: "#E6DAC6", dimout: "BLACKOUT", price: 250000 }] },
  { slug: "roman", ru: "Римские шторы на цепочном карнизе", uz: "Zanjirli karnizdagi Rim pardalari", maxWidth: 220, maxHeight: 280,
    samples: [
      { code: "OAT", ru: "Овсяный лён", uz: "Suli tusli zig‘ir", group: "beige", color: "#B8A58A", dimout: "DIMOUT", price: 270000 },
      { code: "INK", ru: "Графит", uz: "Grafit", group: "gray", color: "#4D535A", dimout: "BLACKOUT", price: 310000 },
    ] },
] satisfies { slug: string; ru: string; uz: string; maxWidth: number; maxHeight: number; perSash?: boolean;
  samples: { code: string; ru: string; uz: string; group: string; color: string; dimout: keyof typeof DimoutLevel; price: number; half?: number; one?: number }[] }[];

export async function seedCatalogFamilies(tx: Prisma.TransactionClient, categoryIds: Record<string, string>, optionIds: Record<string, string>) {
  for (const family of catalogFamilies) {
    const perSash = "perSash" in family && family.perSash === true;
    const slug = `${family.slug}-standard`;
    const product = await tx.product.upsert({
      where: { slug }, update: {},
      create: {
        slug, categoryId: categoryIds[family.slug], nameRu: family.ru, nameUz: family.uz,
        descriptionRu: "Демонстрационная модель. Совместимость и размеры проверяет замерщик.",
        descriptionUz: "Namoyish modeli. Moslik va o‘lchamlarni o‘lchovchi tekshiradi.",
        pricingRuleType: perSash ? PricingRuleType.PLISSE : PricingRuleType.COMMON_RAIL,
        supportsPerSash: perSash, maxWidthCm: family.maxWidth, maxHeightCm: family.maxHeight,
        basePricePerSqmUzs: Math.min(...family.samples.map(({ price }) => price)), isDemo: true,
        optionCompatibility: { create: (perSash
          ? ["mech_plisse_handle", "mount_frame_screw"]
          : ["mech_common_chain", "mount_wall", "mount_ceiling", "mount_opening", "side_right", "side_left"]
        ).map((code) => ({
          optionId: optionIds[code],
          isDefault: !["mount_ceiling", "mount_opening", "side_left"].includes(code),
        })) },
      },
    });
    for (const sample of family.samples) {
      const sku = `DEMO-${family.slug.toUpperCase()}-${sample.code}`;
      const fabric = await tx.fabric.upsert({
        where: { sku }, update: {},
        create: {
          sku, nameRu: sample.ru, nameUz: sample.uz, colorGroup: sample.group,
          colorHex: sample.color, collection: family.ru, isDemo: true,
          dimoutLevel: DimoutLevel[sample.dimout], pricePerSqmUzs: sample.price,
          ...("half" in sample ? { plisseUpToHalfUzs: sample.half, plisseUpToOneUzs: sample.one } : {}),
        },
      });
      await tx.productFabric.upsert({
        where: { productId_fabricId: { productId: product.id, fabricId: fabric.id } },
        update: {}, create: { productId: product.id, fabricId: fabric.id },
      });
    }
  }
}
