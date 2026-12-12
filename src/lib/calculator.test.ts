import { describe, expect, it } from "vitest";
import { calculateOrder, calculateWindow } from "./calculator";

describe("COMBO.UZ UZS Cost & Area Calculator", () => {
  it("calculates two Mini sashes 50x100 cm at 100 000 UZS/m2 as 200 000 UZS", () => {
    const result = calculateWindow({
      windowLabel: "Окно 1 (Мини)",
      ruleType: "CASSETTE_MINI",
      pricePerSqmUzs: 100000,
      sashes: [
        { widthCm: 50, heightCm: 100 },
        { widthCm: 50, heightCm: 100 },
      ],
    });

    expect(result.totalActualSqm).toBe(1);
    expect(result.totalBillableSqm).toBe(2);
    expect(result.totalUzs).toBe(200000);
    expect(result.sashes[0].billableSqm).toBe(1);
    expect(result.sashes[1].billableSqm).toBe(1);
  });

  it("calculates one common rail item 100x100 cm at 100 000 UZS/m2 as 100 000 UZS", () => {
    const result = calculateWindow({
      windowLabel: "Окно 2 (Общий карниз)",
      ruleType: "COMMON_RAIL",
      pricePerSqmUzs: 100000,
      sashes: [{ widthCm: 100, heightCm: 100 }],
    });

    expect(result.totalActualSqm).toBe(1);
    expect(result.totalBillableSqm).toBe(1);
    expect(result.totalUzs).toBe(100000);
  });

  it("applies min 1 m2 per sash independently for unequal sashes before summing", () => {
    const result = calculateWindow({
      windowLabel: "Разные створки",
      ruleType: "CASSETTE_MINI",
      pricePerSqmUzs: 100000,
      sashes: [
        { widthCm: 70, heightCm: 100 }, // 0.7 -> 1.0
        { widthCm: 130, heightCm: 100 }, // 1.3 -> 1.3
      ],
    });

    expect(result.totalActualSqm).toBe(2);
    expect(result.totalBillableSqm).toBe(2.3);
    expect(result.totalUzs).toBe(230000);
  });

  it("applies Plisse thresholds and flags intermediate areas (0.495 / 0.995) for manager review", () => {
    const standard = calculateWindow({
      windowLabel: "Плиссе стандарт",
      ruleType: "PLISSE",
      pricePerSqmUzs: 140000,
      sashes: [
        { widthCm: 49, heightCm: 100 }, // 0.49 -> 0.5
        { widthCm: 80, heightCm: 100 }, // 0.80 -> 1.0
        { widthCm: 160, heightCm: 100 }, // 1.60 -> 1.6
      ],
    });

    expect(standard.requiresManagerReview).toBe(false);
    expect(standard.sashes[0].billableSqm).toBe(0.5);
    expect(standard.sashes[1].billableSqm).toBe(1.0);
    expect(standard.sashes[2].billableSqm).toBe(1.6);
    expect(standard.totalBillableSqm).toBe(3.1);

    const intermediate = calculateWindow({
      windowLabel: "Плиссе спорная площадь",
      ruleType: "PLISSE",
      pricePerSqmUzs: 140000,
      sashes: [{ widthCm: 55, heightCm: 90 }], // 0.495 m2
    });

    expect(intermediate.sashes[0].actualSqm).toBe(0.495);
    expect(intermediate.requiresManagerReview).toBe(true);
    expect(intermediate.sashes[0].ruleNoteCode).toBe("PLISSE_INTERMEDIATE_MANAGER");
  });

  it("sums multi-window orders with options correctly", () => {
    const order = calculateOrder([
      {
        windowLabel: "Гостиная",
        ruleType: "COMMON_RAIL",
        pricePerSqmUzs: 120000,
        optionsCostUzs: 25000,
        sashes: [{ widthCm: 150, heightCm: 200 }], // 3.0 m2 -> 360000 + 25000
      },
      {
        windowLabel: "Кухня",
        ruleType: "CASSETTE_MINI",
        pricePerSqmUzs: 130000,
        sashes: [
          { widthCm: 50, heightCm: 100 }, // 1.0 -> 130000
          { widthCm: 60, heightCm: 100 }, // 1.0 -> 130000
        ],
      },
    ]);

    expect(order.totalActualSqm).toBe(4.1);
    expect(order.totalBillableSqm).toBe(5);
    expect(order.totalOptionsUzs).toBe(25000);
    expect(order.totalUzs).toBe(645000);
  });
});
