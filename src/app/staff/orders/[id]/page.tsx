import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/staff-access";
import { formatUzs, type SashInput } from "@/lib/calculator";
import { orderStatusLabels } from "@/lib/order-labels";
import { EstimateEditor, type EstimateWindow } from "./EstimateEditor";

export default async function StaffOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, ...(user.role === "SELLER" ? { sellerId: user.id } : {}) },
    include: {
      lead: { include: { linkedConfiguration: { select: { requiresManagerReview: true } } } },
      items: { include: { product: true } },
      estimates: { orderBy: { version: "desc" }, take: 1 },
    },
  });
  if (!order) notFound();
  const latest = order.estimates[0];
  const windows: EstimateWindow[] = order.items
    .filter((item) => item.estimateId === (latest?.id ?? null))
    .map((item) => ({
      windowLabel: item.windowLabel, productId: item.productId, fabricId: item.fabricId,
      optionsCostUzs: item.optionsCostUzs,
      sashes: (item.dimensionsJson as unknown as SashInput[]).map(({ widthCm, heightCm }) => ({ widthCm, heightCm })),
    }));
  if (!windows.length) windows.push({
    windowLabel: "Окно 1", productId: order.lead?.preferredProductId ?? "",
    fabricId: order.lead?.preferredFabricId ?? "", optionsCostUzs: 0,
    sashes: [{ widthCm: 0, heightCm: 0 }],
  });
  const [products, prepayment] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true, nameRu: true, supportsPerSash: true,
        minWidthCm: true, minHeightCm: true, maxWidthCm: true, maxHeightCm: true,
        productFabrics: { where: { fabric: { isActive: true } }, select: { fabric: { select: { id: true, nameRu: true, sku: true } } } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.siteSetting.findUnique({ where: { key: "prepaymentConfig" } }),
  ]);
  const defaultPercent = (prepayment?.valueJson as { defaultPercent?: number } | null)?.defaultPercent ?? 50;
  const notes = order.lead?.notes?.replace(/(?: \| )?guest:[\da-f-]{36}$/i, "");

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link className="text-sm underline" href="/staff/leads">К заявкам</Link>
      <h1 className="mt-3 text-2xl font-bold">Заказ #{order.orderNumber}</h1>
      <p className="mt-1 text-sm text-slate-600">{orderStatusLabels[order.status].ru}</p>
      {order.lead && (
        <section className="my-5 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">{order.lead.guestName} · {order.lead.phone}</h2>
          <p className="mt-1 text-sm">{[order.lead.cityType === "TASHKENT" ? "Ташкент" : "Другой регион", order.lead.district, order.lead.address].filter(Boolean).join(" · ")}</p>
          {notes && <p className="mt-1 whitespace-pre-wrap text-sm">{notes}</p>}
          {order.lead.linkedConfiguration?.requiresManagerReview && <p className="mt-2 text-sm font-medium text-amber-800">Проверьте площадь перед отправкой сметы.</p>}
        </section>
      )}
      {latest && <p className="my-4 text-sm">Смета №{latest.version} · {formatUzs(latest.totalUzs)} UZS · Предоплата {formatUzs(latest.prepaymentUzs)} UZS</p>}
      <EstimateEditor key={`${latest?.id ?? order.id}-${order.status}`} orderId={id} status={order.status}
        windows={windows} products={products} percent={latest?.prepaymentPercent ?? defaultPercent} />
    </main>
  );
}
