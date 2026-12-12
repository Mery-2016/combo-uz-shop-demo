import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const guard = await requireRole(["ADMIN"]);
  if (!guard.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: guard.status });
  }

  try {
    const body = await request.json();

    if (body.action === "updatePrepayment") {
      const percent = Math.min(100, Math.max(1, Number(body.defaultPercent) || 50));
      const existing = await prisma.siteSetting.findUnique({
        where: { key: "prepaymentConfig" },
      });

      const updated = await prisma.$transaction(async (tx) => {
        const setting = await tx.siteSetting.upsert({
          where: { key: "prepaymentConfig" },
          update: {
            valueJson: {
              defaultPercent: percent,
              noteRu: String(body.noteRu ?? ""),
              noteUz: String(body.noteUz ?? ""),
            },
          },
          create: {
            key: "prepaymentConfig",
            valueJson: {
              defaultPercent: percent,
              noteRu: String(body.noteRu ?? ""),
              noteUz: String(body.noteUz ?? ""),
            },
          },
        });

        await tx.priceAuditLog.create({
          data: {
            actorUserId: guard.user.id,
            entityType: "SiteSetting",
            entityId: "prepaymentConfig",
            oldValueJson: (existing?.valueJson ?? {}) as object,
            newValueJson: setting.valueJson as object,
            reason: String(body.reason ?? "Admin updated prepayment percent"),
          },
        });

        return setting;
      });

      return NextResponse.json({ setting: updated });
    }

    // Update fabric price — logs to PriceAuditLog, NEVER touches existing approved estimates
    const fabricId = String(body.fabricId ?? "");
    const pricePerSqmUzs = Math.max(1000, Math.round(Number(body.pricePerSqmUzs)));
    const reason = String(body.reason ?? "Обновление прайса в админ-панели");

    const existingFabric = await prisma.fabric.findUnique({
      where: { id: fabricId },
    });

    if (!existingFabric) {
      return NextResponse.json({ error: "Fabric not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const fabric = await tx.fabric.update({
        where: { id: fabricId },
        data: { pricePerSqmUzs },
      });

      await tx.priceAuditLog.create({
        data: {
          actorUserId: guard.user.id,
          entityType: "Fabric",
          entityId: fabric.id,
          oldValueJson: {
            sku: existingFabric.sku,
            pricePerSqmUzs: existingFabric.pricePerSqmUzs,
          },
          newValueJson: {
            sku: fabric.sku,
            pricePerSqmUzs: fabric.pricePerSqmUzs,
          },
          reason,
        },
      });

      return fabric;
    });

    return NextResponse.json({ fabric: updated });
  } catch (error) {
    console.error("Admin pricing update error:", error);
    return NextResponse.json(
      { error: "Failed to update pricing" },
      { status: 500 }
    );
  }
}
