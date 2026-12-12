import crypto from "crypto";
import { prisma } from "./db";
import type { Prisma } from "@prisma/client";
import { logDemoEvent } from "./demo-integrations";

export type DooWebhookEventType = "payment.succeeded" | "payment.failed";

export interface DooWebhookPayload {
  eventId: string;
  eventType: DooWebhookEventType;
  paymentId: string;
  estimateId: string;
  orderId: string;
  externalTransactionId: string;
  amountUzs: number;
  currency: "UZS";
  failureReason?: string;
}

export function getDooWebhookSecret(): string {
  if (process.env.VERCEL && (process.env.DOO_PAYMENTS_WEBHOOK_SECRET?.length ?? 0) < 32) {
    throw new Error("DOO_PAYMENTS_WEBHOOK_SECRET is required for the hosted demo");
  }
  return process.env.DOO_PAYMENTS_WEBHOOK_SECRET ?? "demo_doo_webhook_secret";
}

export function signDooWebhookPayload(payloadJson: string): string {
  return crypto
    .createHmac("sha256", getDooWebhookSecret())
    .update(payloadJson)
    .digest("hex");
}

export function verifyDooWebhookSignature(
  payloadJson: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const expected = signDooWebhookPayload(payloadJson);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Server-side prepayment calculation from approved estimate.
 * Exact terms/percent can be updated later by COMBO.UZ owner in SiteSetting.
 */
export function computeServerPrepaymentUzs(
  estimateTotalUzs: number,
  prepaymentPercent: number
): number {
  const safeTotal = Math.max(0, Math.round(estimateTotalUzs));
  const safePercent = Math.min(100, Math.max(1, Math.round(prepaymentPercent)));
  return Math.round((safeTotal * safePercent) / 100);
}

/**
 * Idempotent DOO PAYMENTS webhook processor.
 * Duplicate deliveries with the same externalEventId return deduplicated=true
 * without creating duplicate payments or mutating the order again.
 */
export async function processDooWebhookEvent(payload: DooWebhookPayload) {
  return prisma.$transaction((tx) => applyDooWebhookEvent(tx, payload));
}

export async function applyDooWebhookEvent(tx: Prisma.TransactionClient, payload: DooWebhookPayload) {
    const event = await tx.paymentWebhookEvent.createMany({
      data: {
        provider: "DOO_PAYMENTS_DEMO",
        externalEventId: payload.eventId,
        eventType: payload.eventType,
        payloadJson: payload as unknown as object,
      },
      skipDuplicates: true,
    });
    if (!event.count) return { deduplicated: true };

    const payment = await tx.payment.findUnique({
      where: { id: payload.paymentId },
    });

    if (!payment || payment.orderId !== payload.orderId || payment.estimateId !== payload.estimateId ||
      payment.amountUzs !== payload.amountUzs || payment.currency !== payload.currency ||
      payment.provider !== "DOO_PAYMENTS_DEMO") {
      throw new Error("Webhook does not match payment");
    }

    const succeeded = payload.eventType === "payment.succeeded";
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: {
        status: succeeded ? "SUCCEEDED" : "FAILED",
        externalTransactionId: payload.externalTransactionId,
        failureReason: succeeded ? null : payload.failureReason ?? "Test card declined (DOO PAYMENTS Demo)",
      },
    });
    if (updated.count && succeeded) {
      const order = await tx.order.updateMany({
        where: { id: payment.orderId, status: "ESTIMATE_APPROVED" },
        data: { status: "PREPAYMENT_PAID" },
      });
      if (!order.count) throw new Error("Order is not awaiting prepayment");
      await logDemoEvent(tx, "notification", "prepayment.confirmed", payment.id);
    }

    return { deduplicated: !updated.count };
}
