import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { buyerOrdersWhere } from "@/lib/order-access";
import { applyDooWebhookEvent, signDooWebhookPayload, type DooWebhookPayload } from "@/lib/doo-payments";

export async function POST(request: NextRequest) {
  try {
    if ((process.env.DOO_PAYMENTS_MODE ?? "demo") !== "demo") {
      return NextResponse.json({ error: "Demo payment is disabled" }, { status: 409 });
    }
    const body = await request.json();
    const estimateId = String(body.estimateId ?? "");
    const scenario = body.scenario === "fail" ? "fail" : "success";
    const ownership = await buyerOrdersWhere();
    const result = await prisma.$transaction(async (tx) => {
      const estimate = await tx.estimate.findFirst({
        where: { id: estimateId, status: "APPROVED", order: ownership },
      });
      if (!estimate || estimate.prepaymentUzs <= 0) return null;
      const locked = await tx.order.updateMany({
        where: { id: estimate.orderId, status: "ESTIMATE_APPROVED" },
        data: { status: "ESTIMATE_APPROVED" },
      });
      if (!locked.count) return null;

      const payment = await tx.payment.create({
        data: {
          orderId: estimate.orderId,
          estimateId: estimate.id,
          provider: "DOO_PAYMENTS_DEMO",
          amountUzs: estimate.prepaymentUzs,
          currency: "UZS",
          demoScenario: scenario,
        },
      });
      const webhookPayload: DooWebhookPayload = {
        eventId: `evt_doo_${randomUUID()}`,
        eventType: scenario === "success" ? "payment.succeeded" : "payment.failed",
        paymentId: payment.id,
        estimateId: estimate.id,
        orderId: estimate.orderId,
        externalTransactionId: `tx_doo_${randomUUID()}`,
        amountUzs: payment.amountUzs,
        currency: "UZS",
      };
      const { deduplicated } = await applyDooWebhookEvent(tx, webhookPayload);
      return {
        mode: "DOO_PAYMENTS_DEMO",
        payment: await tx.payment.findUniqueOrThrow({ where: { id: payment.id } }),
        webhookEventId: webhookPayload.eventId,
        webhookSignature: signDooWebhookPayload(JSON.stringify(webhookPayload)),
        webhookPayload,
        deduplicated,
      };
    });
    return result
      ? NextResponse.json(result)
      : NextResponse.json({ error: "Estimate is not awaiting prepayment" }, { status: 409 });
  } catch (error) {
    console.error("DOO payment create error:", error);
    return NextResponse.json({ error: "Failed to initiate DOO PAYMENTS demo payment" }, { status: 500 });
  }
}
