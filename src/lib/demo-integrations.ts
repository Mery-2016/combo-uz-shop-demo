import type { Prisma } from "@prisma/client";

export const demoChannels = {
  website: { name: "Сайт", event: "form.received" },
  instagram: { name: "Instagram", event: "message.received" },
  facebook: { name: "Facebook", event: "message.received" },
  "meta-ads": { name: "Meta Ads", event: "lead.received" },
  telegram: { name: "Telegram", event: "message.received" },
  notification: { name: "Уведомления покупателю", event: "notification.simulated" },
} as const;

export type DemoChannel = keyof typeof demoChannels;

export function logDemoEvent(tx: Pick<Prisma.TransactionClient, "demoIntegrationEvent">, channel: DemoChannel,
  eventType: string, reference: string) {
  return tx.demoIntegrationEvent.createMany({
    data: [{ channel, eventType, reference, status: "SIMULATED" }],
    skipDuplicates: true,
  });
}
