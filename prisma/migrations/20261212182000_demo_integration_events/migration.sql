CREATE TABLE "DemoIntegrationEvent" (
    "id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SIMULATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DemoIntegrationEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DemoIntegrationEvent_channel_eventType_reference_key" ON "DemoIntegrationEvent"("channel", "eventType", "reference");
CREATE INDEX "DemoIntegrationEvent_createdAt_idx" ON "DemoIntegrationEvent"("createdAt");
