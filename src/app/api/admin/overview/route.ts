import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const guard = await requireRole(["ADMIN"]);
  if (!guard.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: guard.status });
  }

  const [fabrics, products, orders, auditLogs, prepaymentSetting] =
    await Promise.all([
      prisma.fabric.findMany({ orderBy: { pricePerSqmUzs: "asc" } }),
      prisma.product.findMany({
        include: { category: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.order.findMany({
        include: {
          lead: true,
          estimates: { orderBy: { version: "desc" } },
          payments: true,
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.priceAuditLog.findMany({
        include: { actor: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.siteSetting.findUnique({ where: { key: "prepaymentConfig" } }),
    ]);

  return NextResponse.json({
    fabrics,
    products,
    orders,
    auditLogs,
    prepaymentConfig: prepaymentSetting?.valueJson ?? { defaultPercent: 50 },
  });
}
