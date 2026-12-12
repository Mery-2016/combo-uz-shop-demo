import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const guard = await requireRole(["SELLER", "ADMIN"]);
  if (!guard.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: guard.status });
  }

  const leads = await prisma.measurementLead.findMany({
    where:
      guard.user.role === "SELLER"
        ? { assignedSellerId: guard.user.id }
        : undefined,
    include: {
      preferredProduct: true,
      preferredFabric: true,
      linkedConfiguration: {
        include: {
          windows: {
            include: {
              product: true,
              fabric: true,
              sashes: { orderBy: { sortOrder: "asc" } },
            },
          },
        },
      },
      orders: {
        include: {
          estimates: { orderBy: { version: "desc" } },
          payments: { orderBy: { createdAt: "desc" } },
          items: { include: { product: true, fabric: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ leads });
}
