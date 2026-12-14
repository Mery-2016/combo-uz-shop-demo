import { describe, expect, it } from "vitest";
import { calculateOrder, calculateWindow, fabricPricing, type WindowCalcInput } from "./calculator";

const plisse = {
  ruleType: "PLISSE", pricePerSqmUzs: 140000, plisseUpToHalfUzs: 108000, plisseUpToOneUzs: 140000,
} as const;

describe("Плиссе", () => {
  it.each([
    [30, 100, 0.30, 0.5, 108000, "PIECE"],
    [49, 100, 0.49, 0.5, 108000, "PIECE"],
    [55, 90, 0.495, 0.5, 108000, "PIECE"],
    [49, 102, 0.4998, 0.5, 108000, "PIECE"],
    [50, 100, 0.50, 1, 140000, "PIECE"],
    [51, 100, 0.51, 1, 140000, "PIECE"],
    [75, 100, 0.75, 1, 140000, "PIECE"],
    [99, 100, 0.99, 1, 140000, "PIECE"],
    [50, 199, 0.995, 1, 140000, "PIECE"],
    [99, 101, 0.9999, 1, 140000, "PIECE"],
    [100, 100, 1, 1, 140000, "PIECE"],
    [73, 137, 1.0001, 1.0001, 140014, "SQM"],
    [90, 150, 1.35, 1.35, 189000, "SQM"],
    [120, 150, 1.80, 1.80, 252000, "SQM"],
  ] as const)("%i × %i см → %d м², к оплате %d м², %i UZS", (widthCm, heightCm, actual, billed, amount, tariffUnit) => {
    const result = calculateWindow({ ...plisse, windowLabel: "Плиссе", sashes: [{ widthCm, heightCm }] });
    expect(result.sashes[0]).toMatchObject({ actualSqm: actual, billableSqm: billed, subtotalUzs: amount, tariffUnit });
    expect(result.totalUzs).toBe(amount);
  });

  it("применяет стоимость каждой створки отдельно", () => {
    const result = calculateWindow({ ...plisse, windowLabel: "Плиссе", sashes: [
      { widthCm: 30, heightCm: 100 }, { widthCm: 50, heightCm: 100 }, { widthCm: 90, heightCm: 150 },
    ] });
    expect(result.sashes.map(({ subtotalUzs }) => subtotalUzs)).toEqual([108000, 140000, 189000]);
    expect(result.totalActualSqm).toBe(2.15);
    expect(result.totalBillableSqm).toBe(2.85);
    expect(result.totalUzs).toBe(437000);
  });

  it("отклоняет расчёт, если фиксированный тариф отсутствует", () => {
    expect(() => calculateWindow({ ...plisse, plisseUpToHalfUzs: 0, windowLabel: "Плиссе", sashes: [{ widthCm: 30, heightCm: 100 }] }))
      .toThrow("Confirmed tariff is required");
  });
});

describe.each([["Кассета", 220000], ["Мини", 130000]] as const)("%s", (_, pricePerSqmUzs) => {
  it.each([
    [35, 100, 0.35, 1], [50, 100, 0.50, 1], [85, 100, 0.85, 1], [100, 100, 1, 1],
    [125, 100, 1.25, 1.25], [85, 200, 1.70, 1.70],
  ])("%i × %i см → %d м², к оплате %d м²", (widthCm, heightCm, actualSqm, billableSqm) => {
    const result = calculateWindow({ windowLabel: "Окно", ruleType: "CASSETTE_MINI", pricePerSqmUzs, sashes: [{ widthCm, heightCm }] });
    expect(result.sashes[0]).toMatchObject({ actualSqm, billableSqm, tariffUzs: pricePerSqmUzs });
    expect(result.totalUzs).toBe(Math.round(billableSqm * pricePerSqmUzs));
  });

  it("начисляет минимум 1 м² каждой из трёх створок", () => {
    const result = calculateWindow({ windowLabel: "Окно", ruleType: "CASSETTE_MINI", pricePerSqmUzs,
      sashes: Array.from({ length: 3 }, () => ({ widthCm: 50, heightCm: 100 })),
    });
    expect(result.totalActualSqm).toBe(1.5);
    expect(result.totalBillableSqm).toBe(3);
    expect(result.totalUzs).toBe(pricePerSqmUzs * 3);
  });
});

describe("Общий карниз", () => {
  it.each([
    [50, 100, 0.5, 1], [60, 100, 0.6, 1], [100, 100, 1, 1], [120, 150, 1.8, 1.8], [150, 200, 3, 3],
  ])("%i × %i см → %d м², к оплате %d м²", (widthCm, heightCm, actualSqm, billableSqm) => {
    const result = calculateWindow({ windowLabel: "Карниз", ruleType: "COMMON_RAIL", pricePerSqmUzs: 100000, sashes: [{ widthCm, heightCm }] });
    expect(result.sashes[0]).toMatchObject({ actualSqm, billableSqm });
    expect(result.totalUzs).toBe(Math.round(billableSqm * 100000));
  });

  it("принимает один размер изделия", () => {
    expect(() => calculateWindow({ windowLabel: "Карниз", ruleType: "COMMON_RAIL", pricePerSqmUzs: 100000,
      sashes: [{ widthCm: 50, heightCm: 100 }, { widthCm: 50, heightCm: 100 }],
    })).toThrow("Valid product dimensions are required");
  });
});

describe("Тарифы и итог заказа", () => {
  const fabric = { pricePerSqmUzs: 105000, cassettePricePerSqmUzs: 220000, miniPricePerSqmUzs: 130000 };
  const cassette = { slug: "rollo-cassette", pricingRuleType: "CASSETTE_MINI", category: { slug: "cassette" } } as const;
  const mini = { slug: "rollo-mini", pricingRuleType: "CASSETTE_MINI", category: { slug: "mini" } } as const;

  it("берёт отдельный тариф выбранной системы", () => {
    expect(fabricPricing(cassette, fabric)?.pricePerSqmUzs).toBe(220000);
    expect(fabricPricing(mini, fabric)?.pricePerSqmUzs).toBe(130000);
    expect(fabricPricing({ ...mini, slug: "new-product" }, fabric)?.pricePerSqmUzs).toBe(130000);
  });

  it("использует явно заданный администратором тариф совместимой системы", () => {
    expect(fabricPricing(mini, fabric, 140000)?.pricePerSqmUzs).toBe(140000);
  });

  it("не заменяет отсутствующие тарифы ценой другой системы", () => {
    expect(fabricPricing(cassette, { ...fabric, cassettePricePerSqmUzs: null })).toBeNull();
    expect(fabricPricing(mini, { ...fabric, miniPricePerSqmUzs: null })).toBeNull();
    expect(fabricPricing({ ...mini, pricingRuleType: "PLISSE" }, fabric)).toBeNull();
  });

  it("складывает несколько окон и доплаты", () => {
    const input: WindowCalcInput[] = [
      { windowLabel: "Гостиная", ruleType: "COMMON_RAIL", pricePerSqmUzs: 120000, optionsCostUzs: 25000,
        sashes: [{ widthCm: 150, heightCm: 200 }] },
      { windowLabel: "Кухня", ruleType: "CASSETTE_MINI", pricePerSqmUzs: 130000,
        sashes: [{ widthCm: 50, heightCm: 100 }, { widthCm: 60, heightCm: 100 }] },
    ];
    expect(calculateOrder(input)).toMatchObject({ totalActualSqm: 4.1, totalBillableSqm: 5, totalOptionsUzs: 25000, totalUzs: 645000 });
  });
});
