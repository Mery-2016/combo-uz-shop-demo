import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { OrderStatus } from "@prisma/client";
import { nextFulfillmentStatus } from "@/lib/order-labels";

const ALLOWED_STATUSES: OrderStatus[] = [
  "MEASUREMENT",
  "ESTIMATE_APPROVED",
  "PREPAYMENT_PAID",
  "IN_PRODUCTION",
  "INSTALLATION",
  "COMPLETED",
  "CANCELLED",
];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireRole(["SELLER", "ADMIN"]);
  if (!guard.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: guard.status });
  }

  const { id } = await context.params;
  const body = await request.json();
  const nextStatus = body.status as OrderStatus;

  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (guard.user.role === "SELLER" && order.sellerId !== guard.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (nextFulfillmentStatus(order.status) !== nextStatus) {
    return NextResponse.json({ error: "Invalid status transition" }, { status: 409 });
  }

  const updated = await prisma.order.updateMany({
    where: { id, status: order.status, ...(guard.user.role === "SELLER" ? { sellerId: guard.user.id } : {}) },
    data: { status: nextStatus },
  });

  return updated.count
    ? NextResponse.json({ order: { id, status: nextStatus } })
    : NextResponse.json({ error: "Order status has changed" }, { status: 409 });
}
