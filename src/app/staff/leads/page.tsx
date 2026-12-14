import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/staff-access";
import { orderStatusLabels } from "@/lib/order-labels";

export default async function StaffLeadsPage() {
  const user = await requireStaff();
  const orders = await prisma.order.findMany({
    where: { leadId: { not: null }, ...(user.role === "SELLER" ? { sellerId: user.id } : {}) },
    select: {
      id: true, orderNumber: true, status: true,
      lead: { select: { guestName: true, phone: true, noMeasurementsYet: true, reviewOnly: true, preferredProduct: { select: { nameRu: true } }, preferredFabric: { select: { nameRu: true, sku: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Заявки на замер</h1>
      {orders.length === 0 && <p className="mt-4 text-slate-600">Заявок пока нет.</p>}
      <ul className="mt-6 space-y-3">
        {orders.map(({ id, orderNumber, status, lead }) => (
          <li key={id}>
            <Link href={`/staff/orders/${id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-slate-400">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-bold">#{orderNumber} · {lead?.guestName}</span>
                <span className="text-sm text-slate-600">{orderStatusLabels[status].ru}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {[lead?.phone, lead?.preferredProduct?.nameRu, lead?.preferredFabric?.nameRu, lead?.reviewOnly ? "Проверка размеров" : lead?.noMeasurementsYet ? "Замер без размеров" : "Контрольный замер"].filter(Boolean).join(" · ")}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
