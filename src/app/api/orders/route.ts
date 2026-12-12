import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buyerOrdersWhere } from "@/lib/order-access";

export async function GET() {
  const orders = await prisma.order.findMany({
    where: await buyerOrdersWhere(),
    select: { id: true, orderNumber: true, status: true, finalTotalUzs: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ orders });
}
