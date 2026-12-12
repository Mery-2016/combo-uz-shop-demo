import type { Prisma } from "@prisma/client";
import type { SashInput } from "./calculator";
import { prisma } from "./db";
import { buyerOrdersWhere } from "./order-access";

export async function readBuyerOrder(where: Prisma.OrderWhereInput) {
  const order = await prisma.order.findFirst({
    where: { AND: [where, await buyerOrdersWhere()] },
    select: {
      id: true, orderNumber: true, status: true, finalTotalUzs: true, initialCalculationJson: true,
      estimates: {
        where: { status: { in: ["SENT_TO_BUYER", "APPROVED"] } },
        orderBy: [{ version: "desc" }, { createdAt: "desc" }],
        take: 1,
        select: { id: true, version: true, totalUzs: true, prepaymentUzs: true, prepaymentPercent: true, notes: true, status: true },
      },
      items: { select: { id: true, estimateId: true, windowLabel: true, dimensionsJson: true, lineTotalUzs: true } },
      payments: { orderBy: { createdAt: "desc" }, select: { id: true, status: true, amountUzs: true } },
    },
  });
  if (!order) return null;
  const { initialCalculationJson, estimates, items, ...summary } = order;
  const estimate = estimates[0] ?? null;
  const initial = initialCalculationJson as { estimatedTotalUzs?: number } | null;
  return {
    ...summary,
    estimate,
    initialTotal: initial?.estimatedTotalUzs ?? items.filter(({ estimateId }) => !estimateId).reduce((sum, item) => sum + item.lineTotalUzs, 0),
    lines: items.filter((item) => item.estimateId === (estimate?.id ?? null)).map(({ id, windowLabel, dimensionsJson, lineTotalUzs }) => ({
      id, windowLabel, lineTotalUzs,
      dimensions: Array.isArray(dimensionsJson) ? dimensionsJson as unknown as SashInput[] : [],
    })),
  };
}
