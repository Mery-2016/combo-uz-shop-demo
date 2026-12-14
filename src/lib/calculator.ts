export type PricingRuleType = "COMMON_RAIL" | "CASSETTE_MINI" | "PLISSE";

export interface SashInput {
  widthCm: number;
  heightCm: number;
}

type FabricPricing = {
  pricePerSqmUzs: number;
  cassettePricePerSqmUzs?: number | null;
  miniPricePerSqmUzs?: number | null;
  plisseUpToHalfUzs?: number | null;
  plisseUpToOneUzs?: number | null;
};

type WindowTariff = {
  ruleType: "COMMON_RAIL" | "CASSETTE_MINI";
  pricePerSqmUzs: number;
} | {
  ruleType: "PLISSE";
  pricePerSqmUzs: number;
  plisseUpToHalfUzs: number;
  plisseUpToOneUzs: number;
};

export function isConfirmedTariff(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function requiresPlisseRecalculation(snapshot: unknown): boolean {
  return (snapshot as { calc?: { requiresManagerReview?: boolean } } | null)?.calc?.requiresManagerReview === true;
}

export function fabricPricing(
  product: { slug: string; pricingRuleType: PricingRuleType; category: { slug: string } },
  fabric: FabricPricing,
  override?: number | null,
): WindowTariff | null {
  const ruleType = product.pricingRuleType;
  if (ruleType === "PLISSE") {
    const { plisseUpToHalfUzs, plisseUpToOneUzs } = fabric;
    if (!isConfirmedTariff(plisseUpToHalfUzs) || !isConfirmedTariff(plisseUpToOneUzs)) return null;
    return { ruleType, pricePerSqmUzs: plisseUpToOneUzs, plisseUpToHalfUzs, plisseUpToOneUzs };
  }

  if (ruleType === "COMMON_RAIL") {
    const rate = override ?? fabric.pricePerSqmUzs;
    return isConfirmedTariff(rate) ? { ruleType, pricePerSqmUzs: rate } : null;
  }

  const category = product.category.slug;
  const type = category === "cassette" || category === "mini"
    ? category : product.slug.match(/(?:^|-)(cassette|mini)(?:-|$)/)?.[1];
  if (!type) return null;
  const rate = override ?? (type === "cassette" ? fabric.cassettePricePerSqmUzs : fabric.miniPricePerSqmUzs);
  return isConfirmedTariff(rate) ? { ruleType, pricePerSqmUzs: rate } : null;
}

export type WindowCalcInput = WindowTariff & {
  windowLabel: string;
  optionsCostUzs?: number;
  sashes: SashInput[];
};

export interface SashCalcResult extends SashInput {
  index: number;
  actualSqm: number;
  billableSqm: number;
  tariffUnit: "PIECE" | "SQM";
  tariffUzs: number;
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
}

export interface OrderCalcResult {
  windows: WindowCalcResult[];
  totalActualSqm: number;
  totalBillableSqm: number;
  totalOptionsUzs: number;
  totalUzs: number;
}

const CM2_PER_M2 = 10000;

export function roundSqm(value: number): number {
  return Math.round(value * CM2_PER_M2) / CM2_PER_M2;
}

function calculateSash(sash: SashInput, index: number, tariff: WindowTariff): SashCalcResult {
  const { widthCm, heightCm } = sash;
  const actualArea = widthCm * heightCm;
  const actualSqm = actualArea / CM2_PER_M2;
  if (tariff.ruleType === "PLISSE" && actualArea <= CM2_PER_M2) {
    const belowHalf = actualArea < CM2_PER_M2 / 2;
    const tariffUzs = belowHalf ? tariff.plisseUpToHalfUzs : tariff.plisseUpToOneUzs;
    return { ...sash, index, actualSqm, billableSqm: belowHalf ? 0.5 : 1, tariffUnit: "PIECE", tariffUzs, subtotalUzs: tariffUzs };
  }

  const billableSqm = tariff.ruleType === "PLISSE" ? actualSqm : Math.max(1, actualSqm);
  const tariffUzs = tariff.pricePerSqmUzs;
  return { ...sash, index, actualSqm, billableSqm, tariffUnit: "SQM", tariffUzs, subtotalUzs: Math.round(billableSqm * tariffUzs) };
}

export function calculateWindow(input: WindowCalcInput): WindowCalcResult {
  if (!isConfirmedTariff(input.pricePerSqmUzs) ||
      (input.ruleType === "PLISSE" && (!isConfirmedTariff(input.plisseUpToHalfUzs) || !isConfirmedTariff(input.plisseUpToOneUzs)))) {
    throw new RangeError("Confirmed tariff is required");
  }
  if (input.sashes.length === 0 || (input.ruleType === "COMMON_RAIL" && input.sashes.length !== 1) ||
      input.sashes.some(({ widthCm, heightCm }) => !Number.isSafeInteger(widthCm) || widthCm <= 0 || !Number.isSafeInteger(heightCm) || heightCm <= 0)) {
    throw new RangeError("Valid product dimensions are required");
  }

  const sashes = input.sashes.map((sash, index) => calculateSash(sash, index, input));
  const optionsCostUzs = Math.max(0, Math.round(input.optionsCostUzs ?? 0));
  const fabricSubtotalUzs = sashes.reduce((sum, sash) => sum + sash.subtotalUzs, 0);
  return {
    windowLabel: input.windowLabel,
    ruleType: input.ruleType,
    sashes,
    totalActualSqm: roundSqm(sashes.reduce((sum, sash) => sum + sash.actualSqm, 0)),
    totalBillableSqm: roundSqm(sashes.reduce((sum, sash) => sum + sash.billableSqm, 0)),
    optionsCostUzs,
    fabricSubtotalUzs,
    totalUzs: fabricSubtotalUzs + optionsCostUzs,
  };
}

export function calculateOrder(input: WindowCalcInput[]): OrderCalcResult {
  const windows = input.map(calculateWindow);
  return {
    windows,
    totalActualSqm: roundSqm(windows.reduce((sum, w) => sum + w.totalActualSqm, 0)),
    totalBillableSqm: roundSqm(windows.reduce((sum, w) => sum + w.totalBillableSqm, 0)),
    totalOptionsUzs: windows.reduce((sum, w) => sum + w.optionsCostUzs, 0),
    totalUzs: windows.reduce((sum, w) => sum + w.totalUzs, 0),
  };
}

export function formatUzs(amount: number): string {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(amount);
}

export function formatSqm(area: number, locale: "ru" | "uz-Latn"): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(area);
}
