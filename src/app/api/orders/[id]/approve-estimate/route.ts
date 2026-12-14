import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buyerOrdersWhere } from "@/lib/order-access";
import { requiresPlisseRecalculation } from "@/lib/calculator";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: orderId } = await context.params;
    const body = await request.json();
    const estimateId = String(body.estimateId ?? "");
    const order = await prisma.order.findFirst({
      where: { id: orderId, ...(await buyerOrdersWhere()) },
      select: { id: true, leadId: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const locked = await tx.order.updateMany({
        where: { id: order.id, status: "MEASUREMENT" },
        data: { status: "MEASUREMENT" },
      });
      if (!locked.count) return null;

      const estimate = await tx.estimate.findFirst({
        where: { orderId: order.id },
        orderBy: [{ version: "desc" }, { createdAt: "desc" }],
      });
      if (estimate?.id !== estimateId || estimate.status !== "SENT_TO_BUYER") return null;
      if (requiresPlisseRecalculation(estimate.snapshotJson)) return null;

      const est = await tx.estimate.update({
        where: { id: estimate.id },
        data: {
          status: "APPROVED",
          approvedByBuyerAt: new Date(),
        },
      });

      const ord = await tx.order.update({
        where: { id: order.id },
        data: {
          status: "ESTIMATE_APPROVED",
          finalTotalUzs: est.totalUzs,
          requiredPrepaymentUzs: est.prepaymentUzs,
        },
      });
      if (order.leadId) {
        await tx.measurementLead.update({ where: { id: order.leadId }, data: { status: "APPROVED" } });
      }

      return { estimate: est, order: ord };
    });

    return updated
      ? NextResponse.json(updated)
      : NextResponse.json({ error: "Estimate is no longer available for approval" }, { status: 409 });
  } catch (error) {
    console.error("Approve estimate error:", error);
    return NextResponse.json(
      { error: "Failed to approve estimate" },
      { status: 500 }
    );
  }
}
