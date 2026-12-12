import { describe, expect, it } from "vitest";
import {
  computeServerPrepaymentUzs,
  signDooWebhookPayload,
  verifyDooWebhookSignature,
} from "./doo-payments";

describe("DOO PAYMENTS Demo helpers", () => {
  it("computes prepayment amount on the server from estimate total and percent", () => {
    expect(computeServerPrepaymentUzs(440000, 50)).toBe(220000);
    expect(computeServerPrepaymentUzs(333333, 30)).toBe(100000);
  });

  it("signs and verifies DOO PAYMENTS webhook HMAC signatures", () => {
    const payload = JSON.stringify({
      eventId: "evt_doo_demo_123",
      eventType: "payment.succeeded",
      amountUzs: 220000,
    });
    const sig = signDooWebhookPayload(payload);
    expect(verifyDooWebhookSignature(payload, sig)).toBe(true);
    expect(verifyDooWebhookSignature(payload, "invalid_signature")).toBe(false);
    expect(verifyDooWebhookSignature(payload, null)).toBe(false);
  });
});
