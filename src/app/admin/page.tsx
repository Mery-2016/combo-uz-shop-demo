import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-access";

export default async function AdminDashboard() {
  await requireAdmin();
  const [categories, products, fabrics, orders] = await Promise.all([
    prisma.category.count(), prisma.product.count(), prisma.fabric.count(), prisma.order.count(),
  ]);
  return (
    <section>
      <h1 className="text-2xl font-bold">Обзор</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["Категории", categories, "catalog"], ["Модели", products, "catalog"], ["Образцы тканей", fabrics, "fabrics"], ["Заказы", orders, "orders"]] as const).map(([label, count, href]) => (
          <Link key={label} href={`/admin/${href}`} className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-slate-400">
            <p className="text-sm text-slate-600">{label}</p><p className="text-2xl font-bold tabular-nums">{count}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
