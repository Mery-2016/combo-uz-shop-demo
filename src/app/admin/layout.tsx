import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-access";
import { adminLogout } from "./actions";

export const metadata: Metadata = { title: "Управление магазином COMBO.UZ", robots: { index: false, follow: false } };
const sections = [
  ["catalog", "Категории и модели"], ["fabrics", "Ткани"], ["options", "Опции"], ["pricing", "Цены и аудит"],
  ["media", "Медиа"], ["translations", "Страницы"], ["orders", "Заказы"], ["users", "Пользователи"], ["integrations", "Демо-интеграции"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin" className="text-xl font-bold">Управление магазином</Link>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/staff/leads" className="underline">К замерам и сметам</Link>
          <form action={adminLogout}><button className="underline">Выйти</button></form>
        </div>
      </div>
      <nav aria-label="Разделы админ-панели" className="flex flex-wrap gap-2">
        {sections.map(([slug, name]) => <Link key={slug} href={`/admin/${slug}`} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100">{name}</Link>)}
      </nav>
      {children}
    </div>
  );
}
