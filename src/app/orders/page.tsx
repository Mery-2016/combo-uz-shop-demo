"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { useApp } from "@/components/AppProvider";
import { orderStatusLabels } from "@/lib/order-labels";
import { formatUzs } from "@/lib/calculator";

interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  finalTotalUzs: number;
  createdAt: string;
}

interface ConfigurationSummary {
  id: string;
  title: string;
  estimatedTotalUzs: number;
  _count: { windows: number };
}

export default function OrdersPage() {
  const { locale, user } = useApp();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [configurations, setConfigurations] = useState<ConfigurationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/orders"), fetch("/api/configurations?view=summary")])
      .then(async ([ordersResponse, configurationsResponse]) => {
        if (!ordersResponse.ok || !configurationsResponse.ok) throw new Error("Orders unavailable");
        const [ordersData, configurationsData] = await Promise.all([ordersResponse.json(), configurationsResponse.json()]);
        setOrders(ordersData.orders ?? []);
        setConfigurations(configurationsData.configurations ?? []);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
        {locale === "ru" ? "Мои заказы" : "Mening buyurtmalarim"}
      </h1>
      {!user && <Link href="/account/login" className="mt-3 inline-block text-sm font-semibold underline">{locale === "ru" ? "Войти как покупатель" : "Xaridor sifatida kirish"}</Link>}

      {loading ? (
        <div className="mt-6 text-sm text-slate-500">{locale === "ru" ? "Загрузка…" : "Yuklanmoqda…"}</div>
      ) : error ? (
        <p role="alert" className="mt-6 text-sm text-red-700">
          {locale === "ru" ? "Не удалось загрузить заказы." : "Buyurtmalar yuklanmadi."}
        </p>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {locale === "ru"
            ? "У вас пока нет оформленных заказов."
            : "Sizda hozircha rasmiylashtirilgan buyurtmalar yo‘q."}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((o) => (
            <Link
              key={o.id}
              href={`/orders/${o.id}`}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-400"
            >
              <div>
                <div className="text-sm font-bold text-slate-900">
                  #{o.orderNumber}
                </div>
                <div className="text-xs text-slate-500">{orderStatusLabels[o.status][locale]}</div>
              </div>
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {formatUzs(o.finalTotalUzs)} UZS
              </div>
            </Link>
          ))}
        </div>
      )}
      {configurations.length > 0 && <section className="mt-7">
        <h2 className="text-lg font-bold">{locale === "ru" ? "Сохранённые конфигурации" : "Saqlangan konfiguratsiyalar"}</h2>
        <ul className="mt-3 space-y-2">
          {configurations.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <Link href={`/measure?configuration=${item.id}&review=1`} className="flex flex-wrap justify-between gap-2 text-sm underline">
              <span>{item.title} · {item._count.windows} {locale === "ru" ? "ок." : "deraza"}</span>
              <span>{formatUzs(item.estimatedTotalUzs)} UZS</span>
            </Link>
          </li>)}
        </ul>
      </section>}
    </div>
  );
}
