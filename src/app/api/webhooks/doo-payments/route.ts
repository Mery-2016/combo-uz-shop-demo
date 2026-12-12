import { NextRequest, NextResponse } from "next/server";
import {
  processDooWebhookEvent,
  verifyDooWebhookSignature,
  type DooWebhookPayload,
} from "@/lib/doo-payments";

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-doo-signature");

    if (!verifyDooWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid DOO PAYMENTS webhook signature" },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as DooWebhookPayload;
    if (!payload.eventId || !payload.paymentId || !payload.externalTransactionId ||
      !["payment.succeeded", "payment.failed"].includes(payload.eventType)) {
      return NextResponse.json(
        { error: "Invalid webhook payload" },
        { status: 400 }
      );
    }

    const result = await processDooWebhookEvent(payload);

    return NextResponse.json({
      received: true,
      deduplicated: result.deduplicated,
      eventId: payload.eventId,
    });
  } catch (error) {
    console.error("DOO webhook error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
