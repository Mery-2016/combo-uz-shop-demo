import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { calculateOrder, fabricRate, hasFabricTariff, type SashInput, type WindowCalcInput } from "@/lib/calculator";
import { computeServerPrepaymentUzs } from "@/lib/doo-payments";
import { logDemoEvent } from "@/lib/demo-integrations";

export async function POST(request: NextRequest) {
  const guard = await requireRole(["SELLER", "ADMIN"]);
  if (!guard.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: guard.status });
  }

  try {
    const body = await request.json();
    const orderId = String(body.orderId ?? "");
    const notes = body.notes ? String(body.notes) : null;
    const rawWindows = Array.isArray(body.windows) ? body.windows : [];

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        lead: true,
        items: { where: { estimateId: null }, include: { product: true, fabric: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (guard.user.role === "SELLER" && order.sellerId !== guard.user.id) {
      return NextResponse.json({ error: "Not assigned to you" }, { status: 403 });
    }

    // Build calculation windows from seller input or existing order items
    const calcInputs: WindowCalcInput[] = [];
    const resolvedItems: Array<{
      windowLabel: string;
      productId: string;
      fabricId: string;
      pricePerSqmUzs: number;
      optionsCostUzs: number;
      sashes: Array<{ widthCm: number; heightCm: number }>;
    }> = [];

    if (rawWindows.length > 0) {
      for (let i = 0; i < rawWindows.length; i++) {
        const w = rawWindows[i];
        const pair = await prisma.productFabric.findUnique({
          where: { productId_fabricId: { productId: String(w.productId), fabricId: String(w.fabricId) } },
          include: { product: true, fabric: true },
        });
        if (!pair?.product.isActive || !pair.fabric.isActive ||
          !hasFabricTariff(pair.product.slug, pair.product.pricingRuleType, pair.fabric, pair.overridePricePerSqmUzs)) {
          return NextResponse.json(
            { error: "Invalid product or fabric in estimate" },
            { status: 400 }
          );
        }

        const { product, fabric } = pair;
        const pricePerSqmUzs = fabricRate(product.slug, fabric, pair.overridePricePerSqmUzs);
        const optionsCostUzs = Number(w.optionsCostUzs ?? 0);

        const sashes: SashInput[] = Array.isArray(w.sashes) && w.sashes.length > 0
          ? w.sashes.map((s: { widthCm: number; heightCm: number }) => ({
              widthCm: Number(s.widthCm),
              heightCm: Number(s.heightCm),
            }))
          : [{ widthCm: Number(w.widthCm), heightCm: Number(w.heightCm) }];

        if (!Number.isInteger(optionsCostUzs) || optionsCostUzs < 0 || (!product.supportsPerSash && sashes.length !== 1) || sashes.some(({ widthCm, heightCm }) =>
          !Number.isInteger(widthCm) || !Number.isInteger(heightCm) ||
          widthCm < product.minWidthCm || widthCm > product.maxWidthCm ||
          heightCm < product.minHeightCm || heightCm > product.maxHeightCm
        )) {
          return NextResponse.json({ error: "Invalid dimensions or option cost" }, { status: 400 });
        }

        calcInputs.push({
          windowLabel: String(w.windowLabel ?? `Окно ${i + 1}`),
          ruleType: product.pricingRuleType,
          pricePerSqmUzs,
          plisseUpToHalfUzs: fabric.plisseUpToHalfUzs,
          plisseUpToOneUzs: fabric.plisseUpToOneUzs,
          optionsCostUzs,
          sashes,
        });

        resolvedItems.push({
          windowLabel: String(w.windowLabel ?? `Окно ${i + 1}`),
          productId: product.id,
          fabricId: fabric.id,
          pricePerSqmUzs,
          optionsCostUzs,
          sashes,
        });
      }
    } else if (order.items.length > 0) {
      for (const item of order.items) {
        const dims = Array.isArray(item.dimensionsJson)
          ? (item.dimensionsJson as Array<{ widthCm: number; heightCm: number }>)
          : [{ widthCm: 100, heightCm: 100 }];
        calcInputs.push({
          windowLabel: item.windowLabel,
          ruleType: item.product.pricingRuleType,
          pricePerSqmUzs: item.pricePerSqmUzs,
          plisseUpToHalfUzs: item.fabric.plisseUpToHalfUzs,
          plisseUpToOneUzs: item.fabric.plisseUpToOneUzs,
          optionsCostUzs: item.optionsCostUzs,
          sashes: dims.map((d) => ({ widthCm: d.widthCm, heightCm: d.heightCm })),
        });
        resolvedItems.push({
          windowLabel: item.windowLabel,
          productId: item.productId,
          fabricId: item.fabricId,
          pricePerSqmUzs: item.pricePerSqmUzs,
          optionsCostUzs: item.optionsCostUzs,
          sashes: dims.map((d) => ({ widthCm: d.widthCm, heightCm: d.heightCm })),
        });
      }
    } else {
      return NextResponse.json(
        { error: "Provide dimensions and product to create an estimate" },
        { status: 400 }
      );
    }

    const orderCalc = calculateOrder(calcInputs);

    const setting = await prisma.siteSetting.findUnique({
      where: { key: "prepaymentConfig" },
    });
    const prepConfig = (setting?.valueJson as { defaultPercent?: number } | null) ?? {};
    const prepaymentPercent = Number(
      body.prepaymentPercent ?? prepConfig.defaultPercent ?? 50
    );
    if (!Number.isInteger(prepaymentPercent) || prepaymentPercent < 1 || prepaymentPercent > 100 || orderCalc.totalUzs <= 0 || orderCalc.totalUzs > 2147483647) {
      return NextResponse.json({ error: "Invalid estimate total or prepayment percent" }, { status: 400 });
    }
    const prepaymentUzs = computeServerPrepaymentUzs(
      orderCalc.totalUzs,
      prepaymentPercent
    );

    const estimate = await prisma.$transaction(async (tx) => {
      const locked = await tx.order.updateMany({
        where: {
          id: order.id,
          status: { in: ["PRELIMINARY_CALC", "MEASUREMENT"] },
          ...(guard.user.role === "SELLER" ? { sellerId: guard.user.id } : {}),
        },
        data: { status: "MEASUREMENT" },
      });
      if (!locked.count) return null;
      const latest = await tx.estimate.findFirst({
        where: { orderId: order.id },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      await tx.estimate.updateMany({
        where: { orderId: order.id, status: "SENT_TO_BUYER" },
        data: { status: "REJECTED" },
      });
      const est = await tx.estimate.create({
        data: {
          orderId: order.id,
          leadId: order.leadId,
          version: (latest?.version ?? 0) + 1,
          createdBySellerId: guard.user.id,
          snapshotJson: {
            calc: orderCalc,
            resolvedItems,
            createdAt: new Date().toISOString(),
          } as unknown as object,
          totalUzs: orderCalc.totalUzs,
          prepaymentPercent,
          prepaymentUzs,
          status: "SENT_TO_BUYER",
          notes,
        },
      });

      for (let i = 0; i < orderCalc.windows.length; i++) {
        const cw = orderCalc.windows[i];
        const ri = resolvedItems[i];
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            estimateId: est.id,
            windowLabel: cw.windowLabel,
            productId: ri.productId,
            fabricId: ri.fabricId,
            dimensionsJson: JSON.parse(JSON.stringify(cw.sashes)),
            actualSqm: cw.totalActualSqm,
            billableSqm: cw.totalBillableSqm,
            pricePerSqmUzs: ri.pricePerSqmUzs,
            optionsCostUzs: cw.optionsCostUzs,
            lineTotalUzs: cw.totalUzs,
          },
        });
      }

      if (order.leadId) {
        await tx.measurementLead.update({
          where: { id: order.leadId },
          data: { status: "ESTIMATE_SENT" },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "MEASUREMENT",
          finalTotalUzs: est.totalUzs,
          requiredPrepaymentUzs: est.prepaymentUzs,
        },
      });

      await logDemoEvent(tx, "notification", "estimate.ready", `${order.orderNumber}/v${est.version}`);
      return est;
    });

    return estimate
      ? NextResponse.json({ estimate }, { status: 201 })
      : NextResponse.json({ error: "Order is no longer editable" }, { status: 409 });
  } catch (error) {
    console.error("Create estimate error:", error);
    return NextResponse.json(
      { error: "Failed to create estimate" },
      { status: 500 }
    );
  }
}
