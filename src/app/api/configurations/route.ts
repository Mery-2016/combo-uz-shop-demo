import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateWindow, fabricRate, hasFabricTariff, type SashInput } from "@/lib/calculator";

const GUEST_COOKIE = "combo_guest_token";

async function getOrCreateGuestToken(): Promise<string> {
  const cookieStore = await cookies();
  let token = cookieStore.get(GUEST_COOKIE)?.value;
  if (!token) {
    token = crypto.randomUUID();
    cookieStore.set(GUEST_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return token;
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(GUEST_COOKIE)?.value;

  if (!user && !guestToken) {
    return NextResponse.json({ configurations: [] });
  }

  const where = {
    OR: [...(user ? [{ userId: user.id }] : []), ...(guestToken ? [{ userId: null, guestToken }] : [])],
  };
  if (request.nextUrl.searchParams.get("view") === "summary") {
    const configurations = await prisma.savedConfiguration.findMany({
      where, orderBy: { updatedAt: "desc" }, take: 100,
      select: { id: true, title: true, estimatedTotalUzs: true, _count: { select: { windows: true } } },
    });
    return NextResponse.json({ configurations });
  }
  const configurations = await prisma.savedConfiguration.findMany({
    where,
    include: {
      windows: {
        include: {
          product: true,
          fabric: true,
          mountingOption: true,
          mechanismOption: true,
          controlSideOption: true,
          sashes: { orderBy: { sortOrder: "asc" } },
        },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ configurations });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawWindows = Array.isArray(body.windows) ? body.windows : [];
    if (rawWindows.length === 0 || rawWindows.length > 50) {
      return NextResponse.json(
        { error: "At least one window is required" },
        { status: 400 }
      );
    }

    const computedWindows = [];
    let totalActualSqm = 0;
    let totalBillableSqm = 0;
    let estimatedTotalUzs = 0;
    let requiresManagerReview = false;

    for (let wIdx = 0; wIdx < rawWindows.length; wIdx++) {
      const w = rawWindows[wIdx];
      const product = await prisma.product.findUnique({
        where: { id: String(w.productId) },
        include: { category: { select: { isActive: true } }, optionCompatibility: { include: { option: true } } },
      });
      const fabric = await prisma.fabric.findUnique({
        where: { id: String(w.fabricId) },
      });

      const compatibleFabric = product && fabric && await prisma.productFabric.findUnique({
        where: { productId_fabricId: { productId: product.id, fabricId: fabric.id } },
      });
      if (!product?.isActive || !product.category.isActive || !fabric?.isActive || !compatibleFabric ||
        !hasFabricTariff(product.slug, product.pricingRuleType, fabric, compatibleFabric.overridePricePerSqmUzs)) {
        return NextResponse.json(
          { error: "Invalid product or fabric selected", windowIndex: wIdx },
          { status: 400 }
        );
      }

      const selections = [
        { group: "MECHANISM", id: w.mechanismOptionId, code: w.mechanismCode },
        { group: "MOUNTING", id: w.mountingOptionId, code: w.mountTypeCode },
        { group: "CONTROL_SIDE", id: w.controlSideOptionId, code: w.controlSide === "LEFT" ? "side_left" : w.controlSide === "RIGHT" ? "side_right" : null },
      ];
      const selectedOptions = selections.map(({ group, id, code }) => {
        const compatible = product.optionCompatibility.filter(({ option }) => option.isActive && option.group === group);
        return (id || code
          ? compatible.find(({ option }) => id ? option.id === id : option.code === code)
          : compatible.find(({ isDefault }) => isDefault))?.option;
      });
      if (selections.some(({ id, code }, index) => (id || code) && !selectedOptions[index])) {
        return NextResponse.json({ error: "Selected option is incompatible with product", windowIndex: wIdx }, { status: 400 });
      }
      const optionsCostUzs = selectedOptions.reduce(
        (sum, option) => sum + (option?.priceDeltaUzs ?? 0),
        0
      );

      const pricePerSqmUzs = fabricRate(product.slug, fabric, compatibleFabric.overridePricePerSqmUzs);

      const sashesInput: SashInput[] = Array.isArray(w.sashes)
        ? w.sashes.map((s: { widthCm: number; heightCm: number }) => ({
            widthCm: Number(s.widthCm),
            heightCm: Number(s.heightCm),
          }))
        : [{ widthCm: Number(w.widthCm ?? 100), heightCm: Number(w.heightCm ?? 100) }];

      if (!sashesInput.length || (!product.supportsPerSash && sashesInput.length !== 1) || sashesInput.some(({ widthCm, heightCm }) =>
        !Number.isInteger(widthCm) || !Number.isInteger(heightCm) ||
        widthCm < product.minWidthCm || widthCm > product.maxWidthCm ||
        heightCm < product.minHeightCm || heightCm > product.maxHeightCm
      )) {
        return NextResponse.json({ error: "Window dimensions are outside product limits", windowIndex: wIdx }, { status: 400 });
      }

      const calc = calculateWindow({
        windowLabel: String(w.label ?? `Окно ${wIdx + 1}`),
        ruleType: product.pricingRuleType,
        pricePerSqmUzs,
        plisseUpToHalfUzs: fabric.plisseUpToHalfUzs,
        plisseUpToOneUzs: fabric.plisseUpToOneUzs,
        optionsCostUzs,
        sashes: sashesInput,
      });

      totalActualSqm += calc.totalActualSqm;
      totalBillableSqm += calc.totalBillableSqm;
      estimatedTotalUzs += calc.totalUzs;
      if (calc.requiresManagerReview) requiresManagerReview = true;

      computedWindows.push({
        label: calc.windowLabel,
        productId: product.id,
        fabricId: fabric.id,
        mountingOptionId: selectedOptions[1]?.id ?? null,
        mechanismOptionId: selectedOptions[0]?.id ?? null,
        controlSideOptionId: selectedOptions[2]?.id ?? null,
        totalActualSqm: calc.totalActualSqm,
        totalBillableSqm: calc.totalBillableSqm,
        optionsCostUzs: calc.optionsCostUzs,
        subtotalUzs: calc.totalUzs,
        sortOrder: wIdx,
        sashes: calc.sashes,
      });
    }

    if (body.quoteOnly === true) return NextResponse.json({
      estimatedTotalUzs, requiresManagerReview,
      windows: computedWindows.map(({ totalActualSqm, totalBillableSqm, subtotalUzs }) => ({ totalActualSqm, totalBillableSqm, subtotalUzs })),
    });
    const user = await getCurrentUser();
    const guestToken = await getOrCreateGuestToken();
    const saved = await prisma.savedConfiguration.create({
      data: {
        userId: user?.id ?? null,
        guestToken,
        title: String(body.title ?? "Конфигурация COMBO.UZ"),
        totalActualSqm,
        totalBillableSqm,
        estimatedTotalUzs,
        requiresManagerReview,
        windows: {
          create: computedWindows.map((cw) => ({
            label: cw.label,
            productId: cw.productId,
            fabricId: cw.fabricId,
            mountingOptionId: cw.mountingOptionId,
            mechanismOptionId: cw.mechanismOptionId,
            controlSideOptionId: cw.controlSideOptionId,
            totalActualSqm: cw.totalActualSqm,
            totalBillableSqm: cw.totalBillableSqm,
            optionsCostUzs: cw.optionsCostUzs,
            subtotalUzs: cw.subtotalUzs,
            sortOrder: cw.sortOrder,
            sashes: {
              create: cw.sashes.map((s) => ({
                widthCm: s.widthCm,
                heightCm: s.heightCm,
                actualSqm: s.actualSqm,
                billableSqm: s.billableSqm,
                unitPricePerSqmUzs: s.pricePerSqmUzs,
                subtotalUzs: s.subtotalUzs,
                requiresManagerReview: s.requiresManagerReview,
                sortOrder: s.index,
              })),
            },
          })),
        },
      },
      include: {
        windows: {
          include: { sashes: true, product: true, fabric: true },
        },
      },
    });

    return NextResponse.json({ configuration: saved }, { status: 201 });
  } catch (error) {
    console.error("Save configuration error:", error);
    return NextResponse.json(
      { error: "Failed to save configuration" },
      { status: 500 }
    );
  }
}
