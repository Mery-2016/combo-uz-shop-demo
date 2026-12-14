import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { calculateOrder, fabricPricing, type SashInput, type WindowCalcInput } from "@/lib/calculator";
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
        items: { where: { estimateId: null } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (guard.user.role === "SELLER" && order.sellerId !== guard.user.id) {
      return NextResponse.json({ error: "Not assigned to you" }, { status: 403 });
    }

    const windows = rawWindows.length ? rawWindows : order.items.map((item) => ({
      windowLabel: item.windowLabel, productId: item.productId, fabricId: item.fabricId,
      optionsCostUzs: item.optionsCostUzs, sashes: item.dimensionsJson,
    }));
    if (!windows.length) {
      return NextResponse.json({ error: "Provide dimensions and product to create an estimate" }, { status: 400 });
    }

    const calcInputs: WindowCalcInput[] = [];
    const resolvedItems: Array<{
      windowLabel: string;
      productId: string;
      fabricId: string;
      pricePerSqmUzs: number;
      optionsCostUzs: number;
      sashes: Array<{ widthCm: number; heightCm: number }>;
    }> = [];

    for (const [index, window] of windows.entries()) {
      const pair = await prisma.productFabric.findUnique({
        where: { productId_fabricId: { productId: String(window.productId), fabricId: String(window.fabricId) } },
        include: { product: { include: { category: true } }, fabric: true },
      });
      const tariff = pair && fabricPricing(pair.product, pair.fabric, pair.overridePricePerSqmUzs);
      if (!pair?.product.isActive || !pair.product.category.isActive || !pair.fabric.isActive || !tariff) {
        return NextResponse.json({ error: "Invalid product or fabric in estimate" }, { status: 400 });
      }

      const { product, fabric } = pair;
      const optionsCostUzs = Number(window.optionsCostUzs ?? 0);
      const sashes: SashInput[] = Array.isArray(window.sashes)
        ? window.sashes.map((sash: SashInput) => ({ widthCm: Number(sash?.widthCm), heightCm: Number(sash?.heightCm) }))
        : [{ widthCm: Number(window.widthCm), heightCm: Number(window.heightCm) }];
      if (!Number.isInteger(optionsCostUzs) || optionsCostUzs < 0 || !sashes.length ||
          (tariff.ruleType === "COMMON_RAIL" && sashes.length !== 1) ||
          sashes.some(({ widthCm, heightCm }) => !Number.isInteger(widthCm) || !Number.isInteger(heightCm) ||
            widthCm < product.minWidthCm || widthCm > product.maxWidthCm ||
            heightCm < product.minHeightCm || heightCm > product.maxHeightCm)) {
        return NextResponse.json({ error: "Invalid dimensions or option cost" }, { status: 400 });
      }
      const windowLabel = String(window.windowLabel ?? `Окно ${index + 1}`);
      calcInputs.push({ ...tariff, windowLabel, optionsCostUzs, sashes });
      resolvedItems.push({ windowLabel, productId: product.id, fabricId: fabric.id, pricePerSqmUzs: tariff.pricePerSqmUzs, optionsCostUzs, sashes });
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
