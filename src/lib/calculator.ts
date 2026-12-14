export type PricingRuleType = "COMMON_RAIL" | "CASSETTE_MINI" | "PLISSE";

export interface SashInput {
  widthCm: number;
  heightCm: number;
}

export function hasFabricTariff(productSlug: string, rule: PricingRuleType, fabric: {
  retailSource?: unknown; cassettePricePerSqmUzs?: number | null; miniPricePerSqmUzs?: number | null;
  plisseUpToHalfUzs?: number | null; plisseUpToOneUzs?: number | null;
}, override?: number | null): boolean {
  if (!fabric.retailSource) return true;
  if (rule === "PLISSE") return !!fabric.plisseUpToHalfUzs && !!fabric.plisseUpToOneUzs;
  if (override != null) return true;
  if (productSlug.includes("cassette")) return !!fabric.cassettePricePerSqmUzs;
  if (productSlug.includes("mini")) return !!fabric.miniPricePerSqmUzs;
  return true;
}

export function fabricRate(
  productSlug: string,
  fabric: { pricePerSqmUzs: number; cassettePricePerSqmUzs?: number | null; miniPricePerSqmUzs?: number | null },
  override?: number | null,
): number {
  if (override != null) return override;
  if (productSlug.includes("cassette") && fabric.cassettePricePerSqmUzs) return fabric.cassettePricePerSqmUzs;
  if (productSlug.includes("mini") && fabric.miniPricePerSqmUzs) return fabric.miniPricePerSqmUzs;
  return fabric.pricePerSqmUzs;
}

export interface WindowCalcInput {
  windowLabel: string;
  ruleType: PricingRuleType;
  pricePerSqmUzs: number;
  /** Optional fixed Plisse tiers from official COMBO.UZ price list (when available) */
  plisseUpToHalfUzs?: number | null;
  plisseUpToOneUzs?: number | null;
  optionsCostUzs?: number;
  sashes: SashInput[];
}

export interface SashCalcResult {
  index: number;
  widthCm: number;
  heightCm: number;
  actualSqm: number;
  billableSqm: number;
  ruleNoteCode:
    | "COMMON_RAIL_MIN_1"
    | "COMMON_RAIL_ACTUAL"
    | "CASSETTE_MINI_MIN_1"
    | "CASSETTE_MINI_ACTUAL"
    | "PLISSE_UP_TO_049"
    | "PLISSE_050_TO_099"
    | "PLISSE_ACTUAL_GE_1"
    | "PLISSE_INTERMEDIATE_MANAGER";
  requiresManagerReview: boolean;
  pricePerSqmUzs: number;
  subtotalUzs: number;
}

export interface WindowCalcResult {
  windowLabel: string;
  ruleType: PricingRuleType;
  sashes: SashCalcResult[];
  totalActualSqm: number;
  totalBillableSqm: number;
  optionsCostUzs: number;
  fabricSubtotalUzs: number;
  totalUzs: number;
  requiresManagerReview: boolean;
}

export interface OrderCalcResult {
  windows: WindowCalcResult[];
  totalActualSqm: number;
  totalBillableSqm: number;
  totalOptionsUzs: number;
  totalUzs: number;
  requiresManagerReview: boolean;
}

function roundSqm(val: number): number {
  return Math.round(val * 10000) / 10000;
}

export function calculateSash(
  sash: SashInput,
  index: number,
  ruleType: PricingRuleType,
  pricePerSqmUzs: number,
  plisseUpToHalfUzs?: number | null,
  plisseUpToOneUzs?: number | null
): SashCalcResult {
  const widthCm = Math.max(1, Number(sash.widthCm) || 0);
  const heightCm = Math.max(1, Number(sash.heightCm) || 0);
  const actualSqm = roundSqm((widthCm * heightCm) / 10000);

  if (ruleType === "PLISSE") {
    // Intermediate open intervals (0.49, 0.50) and (0.99, 1.00), e.g. 0.495 or 0.995 m²
    const isIntermediateHalf = actualSqm > 0.49 && actualSqm < 0.5;
    const isIntermediateOne = actualSqm > 0.99 && actualSqm < 1.0;

    if (isIntermediateHalf || isIntermediateOne) {
      // Until owner approves exact rounding rule, assign conservative billable estimate and flag for manager review
      const conservativeBillable = isIntermediateHalf ? 0.5 : 1.0;
      const subtotalUzs = isIntermediateHalf
        ? plisseUpToHalfUzs ?? Math.round(conservativeBillable * pricePerSqmUzs)
        : plisseUpToOneUzs ?? Math.round(conservativeBillable * pricePerSqmUzs);

      return {
        index,
        widthCm,
        heightCm,
        actualSqm,
        billableSqm: conservativeBillable,
        ruleNoteCode: "PLISSE_INTERMEDIATE_MANAGER",
        requiresManagerReview: true,
        pricePerSqmUzs,
        subtotalUzs,
      };
    }

    if (actualSqm <= 0.49) {
      const billableSqm = 0.5;
      const subtotalUzs =
        plisseUpToHalfUzs && plisseUpToHalfUzs > 0
          ? plisseUpToHalfUzs
          : Math.round(billableSqm * pricePerSqmUzs);

      return {
        index,
        widthCm,
        heightCm,
        actualSqm,
        billableSqm,
        ruleNoteCode: "PLISSE_UP_TO_049",
        requiresManagerReview: false,
        pricePerSqmUzs,
        subtotalUzs,
      };
    }

    if (actualSqm >= 0.5 && actualSqm <= 0.99) {
      const billableSqm = 1.0;
      const subtotalUzs =
        plisseUpToOneUzs && plisseUpToOneUzs > 0
          ? plisseUpToOneUzs
          : Math.round(billableSqm * pricePerSqmUzs);

      return {
        index,
        widthCm,
        heightCm,
        actualSqm,
        billableSqm,
        ruleNoteCode: "PLISSE_050_TO_099",
        requiresManagerReview: false,
        pricePerSqmUzs,
        subtotalUzs,
      };
    }

    // actualSqm >= 1.0
    const rate =
      plisseUpToOneUzs && plisseUpToOneUzs > 0 ? plisseUpToOneUzs : pricePerSqmUzs;
    return {
      index,
      widthCm,
      heightCm,
      actualSqm,
      billableSqm: actualSqm,
      ruleNoteCode: "PLISSE_ACTUAL_GE_1",
      requiresManagerReview: false,
      pricePerSqmUzs: rate,
      subtotalUzs: Math.round(actualSqm * rate),
    };
  }

  if (ruleType === "CASSETTE_MINI") {
    const isMin = actualSqm <= 1.0;
    const billableSqm = isMin ? 1.0 : actualSqm;
    return {
      index,
      widthCm,
      heightCm,
      actualSqm,
      billableSqm,
      ruleNoteCode: isMin ? "CASSETTE_MINI_MIN_1" : "CASSETTE_MINI_ACTUAL",
      requiresManagerReview: false,
      pricePerSqmUzs,
      subtotalUzs: Math.round(billableSqm * pricePerSqmUzs),
    };
  }

  // COMMON_RAIL
  const isMin = actualSqm < 1.0;
  const billableSqm = isMin ? 1.0 : actualSqm;
  return {
    index,
    widthCm,
    heightCm,
    actualSqm,
    billableSqm,
    ruleNoteCode: isMin ? "COMMON_RAIL_MIN_1" : "COMMON_RAIL_ACTUAL",
    requiresManagerReview: false,
    pricePerSqmUzs,
    subtotalUzs: Math.round(billableSqm * pricePerSqmUzs),
  };
}

export function calculateWindow(input: WindowCalcInput): WindowCalcResult {
  const sashesToCalc =
    input.ruleType === "COMMON_RAIL"
      ? [input.sashes[0] ?? { widthCm: 100, heightCm: 100 }]
      : input.sashes.length > 0
      ? input.sashes
      : [{ widthCm: 100, heightCm: 100 }];

  const sashResults = sashesToCalc.map((sash, idx) =>
    calculateSash(
      sash,
      idx,
      input.ruleType,
      input.pricePerSqmUzs,
      input.plisseUpToHalfUzs,
      input.plisseUpToOneUzs
    )
  );

  const totalActualSqm = roundSqm(
    sashResults.reduce((acc, item) => acc + item.actualSqm, 0)
  );
  const totalBillableSqm = roundSqm(
    sashResults.reduce((acc, item) => acc + item.billableSqm, 0)
  );
  const fabricSubtotalUzs = sashResults.reduce((acc, item) => acc + item.subtotalUzs, 0);
  const optionsCostUzs = Math.max(0, Math.round(input.optionsCostUzs ?? 0));
  const requiresManagerReview = sashResults.some((item) => item.requiresManagerReview);

  return {
    windowLabel: input.windowLabel,
    ruleType: input.ruleType,
    sashes: sashResults,
    totalActualSqm,
    totalBillableSqm,
    optionsCostUzs,
    fabricSubtotalUzs,
    totalUzs: fabricSubtotalUzs + optionsCostUzs,
    requiresManagerReview,
  };
}

export function calculateOrder(windows: WindowCalcInput[]): OrderCalcResult {
  const windowResults = windows.map(calculateWindow);
  return {
    windows: windowResults,
    totalActualSqm: roundSqm(
      windowResults.reduce((acc, w) => acc + w.totalActualSqm, 0)
    ),
    totalBillableSqm: roundSqm(
      windowResults.reduce((acc, w) => acc + w.totalBillableSqm, 0)
    ),
    totalOptionsUzs: windowResults.reduce((acc, w) => acc + w.optionsCostUzs, 0),
    totalUzs: windowResults.reduce((acc, w) => acc + w.totalUzs, 0),
    requiresManagerReview: windowResults.some((w) => w.requiresManagerReview),
  };
}

export function formatUzs(amount: number): string {
  return new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
