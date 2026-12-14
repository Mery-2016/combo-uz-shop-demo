import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { CityType } from "@prisma/client";
import { logDemoEvent } from "@/lib/demo-integrations";
import { calculateWindow, fabricRate, hasFabricTariff } from "@/lib/calculator";

const GUEST_COOKIE = "combo_guest_token";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const user = await getCurrentUser();
    const cookieStore = await cookies();
    const existingGuestToken = cookieStore.get(GUEST_COOKIE)?.value;
    const guestToken = existingGuestToken ?? randomUUID();

    const guestName = String(body.name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const cityType: CityType = body.cityType === "REGION" ? "REGION" : "TASHKENT";
    const district = body.district ? String(body.district).trim() : null;
    const address = body.address ? String(body.address).trim() : null;
    const agreedTerms = body.agreedTerms === true;
    const linkedConfigurationId = body.linkedConfigurationId
      ? String(body.linkedConfigurationId)
      : null;
    let preferredProductId = body.preferredProductId
      ? String(body.preferredProductId)
      : null;
    let preferredFabricId = body.preferredFabricId
      ? String(body.preferredFabricId)
      : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!guestName || !phone || !agreedTerms) {
      return NextResponse.json(
        { error: "Name, phone and terms agreement are required" },
        { status: 400 }
      );
    }
    if (process.env.VERCEL && phone.replace(/[^\d]/g, "") !== "998900000000") {
      return NextResponse.json({ error: "Use the demo phone +998 90 000 00 00" }, { status: 400 });
    }

    const defaultSeller = await prisma.user.findFirst({
      where: { role: "SELLER" },
      orderBy: { createdAt: "asc" },
    });

    let linkedConfig = null;
    if (linkedConfigurationId) {
      linkedConfig = await prisma.savedConfiguration.findFirst({
        where: {
          id: linkedConfigurationId,
          OR: [
            ...(user ? [{ userId: user.id }] : []),
            ...(existingGuestToken ? [{ userId: null, guestToken: existingGuestToken }] : []),
          ],
        },
        include: {
          windows: {
            include: {
              fabric: true, product: { include: { category: true, optionCompatibility: true, productFabrics: true } },
              mountingOption: true, mechanismOption: true, controlSideOption: true,
              sashes: { orderBy: { sortOrder: "asc" } },
            },
            orderBy: { sortOrder: "asc" },
          },
        },
      });
      if (!linkedConfig) return NextResponse.json({ error: "Configuration not found" }, { status: 404 });
      const outdated = linkedConfig.windows.some((window) => {
        const { product, fabric } = window;
        const link = product.productFabrics.find(({ fabricId }) => fabricId === fabric.id);
        if (!product.isActive || !product.category.isActive || !fabric.isActive || !link ||
          !hasFabricTariff(product.slug, product.pricingRuleType, fabric, link.overridePricePerSqmUzs)) return true;
        const options = [window.mountingOption, window.mechanismOption, window.controlSideOption].filter((option) => option !== null);
        if (options.some((option) => !option.isActive || !product.optionCompatibility.some(({ optionId }) => optionId === option.id))) return true;
        const quote = calculateWindow({
          windowLabel: window.label, ruleType: product.pricingRuleType,
          pricePerSqmUzs: fabricRate(product.slug, fabric, link.overridePricePerSqmUzs),
          plisseUpToHalfUzs: fabric.plisseUpToHalfUzs, plisseUpToOneUzs: fabric.plisseUpToOneUzs,
          optionsCostUzs: options.reduce((sum, option) => sum + option.priceDeltaUzs, 0), sashes: window.sashes,
        });
        return window.subtotalUzs !== quote.totalUzs;
      });
      if (outdated) return NextResponse.json({ error: "Configuration pricing changed" }, { status: 409 });
      preferredProductId = linkedConfig.windows[0]?.productId ?? null;
      preferredFabricId = linkedConfig.windows[0]?.fabricId ?? null;
    } else if (preferredFabricId) {
      const match = await prisma.productFabric.findFirst({
        where: {
          fabricId: preferredFabricId,
          fabric: { isActive: true },
          product: { isActive: true },
          ...(preferredProductId ? { productId: preferredProductId } : {}),
        },
        orderBy: { product: { createdAt: "asc" } },
      });
      if (!match) return NextResponse.json({ error: "Invalid product or fabric selected" }, { status: 400 });
      preferredProductId = match.productId;
    } else if (preferredProductId && !await prisma.product.findFirst({
      where: { id: preferredProductId, isActive: true },
    })) {
      return NextResponse.json({ error: "Invalid product selected" }, { status: 400 });
    }

    const noMeasurementsYet = !linkedConfig;
    const reviewOnly = body.reviewOnly === true && !noMeasurementsYet;
    const result = await prisma.$transaction(async (tx) => {
      const lead = await tx.measurementLead.create({
        data: {
          userId: user?.id ?? null,
          guestName,
          phone,
          cityType,
          district,
          address,
          agreedTerms,
          noMeasurementsYet,
          reviewOnly,
          linkedConfigurationId: linkedConfig?.id ?? null,
          preferredProductId:
            preferredProductId ?? linkedConfig?.windows[0]?.productId ?? null,
          preferredFabricId:
            preferredFabricId ?? linkedConfig?.windows[0]?.fabricId ?? null,
          assignedSellerId: defaultSeller?.id ?? null,
          status: defaultSeller ? "ASSIGNED" : "NEW",
          notes: user ? notes : `${notes ? notes + " | " : ""}guest:${guestToken}`,
        },
      });

      const orderNumber = `CMB-${randomUUID().slice(0, 8).toUpperCase()}`;
      const initialTotal = linkedConfig?.estimatedTotalUzs ?? 0;

      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId: user?.id ?? null,
          sellerId: defaultSeller?.id ?? null,
          leadId: lead.id,
          status: noMeasurementsYet ? "MEASUREMENT" : "PRELIMINARY_CALC",
          initialCalculationJson: linkedConfig
            ? { estimatedTotalUzs: initialTotal }
            : {
                noMeasurementsYet: true,
                preferredProductId,
                preferredFabricId,
                notes,
              },
          finalTotalUzs: initialTotal,
          requiredPrepaymentUzs: 0,
        },
      });

      if (linkedConfig) {
        for (const w of linkedConfig.windows) {
          await tx.orderItem.create({
            data: {
              orderId: order.id,
              windowLabel: w.label,
              productId: w.productId,
              fabricId: w.fabricId,
              dimensionsJson: w.sashes.map((s) => ({
                widthCm: s.widthCm,
                heightCm: s.heightCm,
                actualSqm: Number(s.actualSqm),
                billableSqm: Number(s.billableSqm),
              })),
              actualSqm: w.totalActualSqm,
              billableSqm: w.totalBillableSqm,
              pricePerSqmUzs: w.sashes[0]?.unitPricePerSqmUzs ?? w.fabric.pricePerSqmUzs,
              optionsCostUzs: w.optionsCostUzs,
              lineTotalUzs: w.subtotalUzs,
            },
          });
        }
      }

      await logDemoEvent(tx, "website", "form.received", order.orderNumber);
      return { lead, order };
    });

    if (!user) {
      cookieStore.set(GUEST_COOKIE, guestToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return NextResponse.json({
      lead: { id: result.lead.id },
      order: { id: result.order.id, orderNumber: result.order.orderNumber },
    }, { status: 201 });
  } catch (error) {
    console.error("Create lead error:", error);
    return NextResponse.json(
      { error: "Failed to submit measurement lead" },
      { status: 500 }
    );
  }
}
