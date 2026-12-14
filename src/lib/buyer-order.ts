import type { Prisma } from "@prisma/client";
import type { SashPriceLine } from "@/components/WindowPriceBreakdown";
import { prisma } from "./db";
import { buyerOrdersWhere } from "./order-access";
import { requiresPlisseRecalculation } from "./calculator";

export async function readBuyerOrder(where: Prisma.OrderWhereInput) {
  const order = await prisma.order.findFirst({
    where: { AND: [where, await buyerOrdersWhere()] },
    select: {
      id: true, orderNumber: true, status: true, finalTotalUzs: true, initialCalculationJson: true,
      estimates: {
        where: { status: { in: ["SENT_TO_BUYER", "APPROVED"] } },
        orderBy: [{ version: "desc" }, { createdAt: "desc" }],
        take: 1,
        select: { id: true, version: true, totalUzs: true, prepaymentUzs: true, prepaymentPercent: true, notes: true, status: true, snapshotJson: true },
      },
      items: { select: {
        id: true, estimateId: true, windowLabel: true, dimensionsJson: true, lineTotalUzs: true, actualSqm: true,
        billableSqm: true, optionsCostUzs: true, product: { select: { pricingRuleType: true } },
      } },
      payments: { orderBy: { createdAt: "desc" }, select: { id: true, status: true, amountUzs: true } },
    },
  });
  if (!order) return null;
  const { initialCalculationJson, estimates, items, ...summary } = order;
  const latest = estimates.at(0);
  const estimate = latest && (latest.status === "APPROVED" || !requiresPlisseRecalculation(latest.snapshotJson))
    ? { id: latest.id, version: latest.version, totalUzs: latest.totalUzs, prepaymentUzs: latest.prepaymentUzs,
        prepaymentPercent: latest.prepaymentPercent, notes: latest.notes }
    : null;
  const initial = initialCalculationJson as { estimatedTotalUzs?: number } | null;
  return {
    ...summary,
    estimate,
    initialTotal: initial?.estimatedTotalUzs ?? items.filter(({ estimateId }) => !estimateId).reduce((sum, item) => sum + item.lineTotalUzs, 0),
    lines: items.filter((item) => item.estimateId === (estimate?.id ?? null)).map(({ id, windowLabel, dimensionsJson, lineTotalUzs, actualSqm, billableSqm, optionsCostUzs, product }) => ({
      id, windowLabel, lineTotalUzs, totalActualSqm: Number(actualSqm), totalBillableSqm: Number(billableSqm),
      optionsCostUzs, perSash: product.pricingRuleType !== "COMMON_RAIL",
      sashes: Array.isArray(dimensionsJson) ? dimensionsJson as unknown as SashPriceLine[] : [],
    })),
  };
}
