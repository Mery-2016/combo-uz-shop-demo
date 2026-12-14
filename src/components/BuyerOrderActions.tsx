"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "./AppProvider";
import { formatUzs } from "@/lib/calculator";
import { orderStatusLabels } from "@/lib/order-labels";
import type { OrderStatus, PaymentStatus } from "@prisma/client";
import { WindowPriceBreakdown, type SashPriceLine } from "./WindowPriceBreakdown";

const button = "inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50";

export function BuyerOrderActions({ order, checkout = false }: {
  order: {
    id: string; orderNumber: string; status: OrderStatus; finalTotalUzs: number;
    initialTotal: number;
    estimate: { id: string; version: number; totalUzs: number; prepaymentUzs: number; prepaymentPercent: number; notes: string | null } | null;
    lines: {
      id: string; windowLabel: string; lineTotalUzs: number; totalActualSqm: number; totalBillableSqm: number;
      optionsCostUzs: number; perSash: boolean; sashes: SashPriceLine[];
    }[];
    payments: { id: string; amountUzs: number; status: PaymentStatus }[];
  };
  checkout?: boolean;
}) {
  const { locale } = useApp();
  const ru = locale === "ru";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const estimate = order.estimate;
  const lastPayment = order.payments[0];
  const awaitingPayment = order.status === "ESTIMATE_APPROVED" && estimate !== null;

  async function submit(scenario?: "success" | "fail") {
    if (!estimate) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch(scenario ? "/api/payments/doo/create" : `/api/orders/${order.id}/approve-estimate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estimateId: estimate.id, scenario }),
      });
      if (!response.ok) throw new Error("Order update failed");
      if (!scenario) router.push(`/checkout/${estimate.id}`);
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href={checkout ? `/orders/${order.id}` : "/orders"} className="text-sm underline">
        {checkout ? (ru ? "К заказу" : "Buyurtmaga qaytish") : (ru ? "Мои заказы" : "Buyurtmalarim")}
      </Link>
      <h1 className="mt-4 text-2xl font-bold">{checkout ? (ru ? "Тестовая предоплата" : "Sinov oldindan to‘lovi") : (ru ? "Заказ" : "Buyurtma")} #{order.orderNumber}</h1>
      <p className="mt-1 text-sm text-slate-600">{orderStatusLabels[order.status][locale]}</p>
      <section className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        {order.initialTotal > 0 && (
          <p className="flex flex-wrap justify-between gap-x-4 text-sm">
            {ru ? "Предварительный расчёт" : "Dastlabki hisob"} <strong>{formatUzs(order.initialTotal)} UZS</strong>
          </p>
        )}
        {estimate && <h2 className="font-semibold">{ru ? "Смета" : "Smeta"} №{estimate.version}</h2>}
        {order.lines.length > 0 && (
          <ul className="space-y-3">
            {order.lines.map((line) => (
              <li key={line.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap justify-between gap-x-4 text-sm font-semibold">
                  <span>{line.windowLabel}</span><span>{formatUzs(line.lineTotalUzs)} UZS</span>
                </div>
                <WindowPriceBreakdown {...line} locale={locale} />
              </li>
            ))}
          </ul>
        )}
        {estimate ? (
          <>
            {estimate.notes && <p className="whitespace-pre-wrap text-sm">{estimate.notes}</p>}
            <dl className="space-y-2 border-t border-slate-200 pt-3 text-sm">
              <div className="flex flex-wrap justify-between gap-x-4"><dt>{ru ? "Итого по смете" : "Smeta bo‘yicha jami"}</dt><dd className="font-semibold">{formatUzs(estimate.totalUzs)} UZS</dd></div>
              <div className="flex flex-wrap justify-between gap-x-4"><dt>{ru ? "Предоплата" : "Oldindan to‘lov"} ({estimate.prepaymentPercent}%)</dt><dd className="font-semibold">{formatUzs(estimate.prepaymentUzs)} UZS</dd></div>
            </dl>
          </>
        ) : (
          <p className="text-sm">{ru ? "Смета появится здесь после проверки размеров продавцом." : "Sotuvchi o‘lchamlarni tekshirgach, smeta shu yerda chiqadi."}</p>
        )}
      </section>
      <div className="mt-5 space-y-3">
        {!checkout && estimate && order.status === "MEASUREMENT" && (
          <button type="button" className={button} disabled={busy} onClick={() => submit()}>{ru ? "Согласовать смету" : "Smetani tasdiqlash"}</button>
        )}
        {!checkout && awaitingPayment && (
          <Link className={button} href={`/checkout/${estimate.id}`}>{ru ? "Перейти к тестовой оплате" : "Sinov to‘loviga o‘tish"}</Link>
        )}
        {checkout && (
          <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-sm font-medium">{ru ? "Демо-режим DOO PAYMENTS. Списание средств не производится." : "DOO PAYMENTS demo rejimi. Mablag‘ yechilmaydi."}</p>
            {awaitingPayment && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} disabled={busy} onClick={() => submit("success")}>
                  {lastPayment?.status === "FAILED" ? (ru ? "Повторить оплату" : "To‘lovni takrorlash") : (ru ? "Провести тестовую оплату" : "Sinov to‘lovini o‘tkazish")}
                </button>
                <button type="button" className={secondary} disabled={busy} onClick={() => submit("fail")}>{ru ? "Проверить отказ" : "Rad etilishini tekshirish"}</button>
              </div>
            )}
          </section>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{ru ? "Действие не выполнено. Обновите страницу и попробуйте снова." : "Amal bajarilmadi. Sahifani yangilab, qayta urinib ko‘ring."}</p>}
      </div>
      {!!order.payments.length && (
        <section className="mt-6 space-y-2" aria-live="polite">
          <h2 className="font-semibold">{ru ? "История тестовых оплат" : "Sinov to‘lovlari tarixi"}</h2>
          <ul className="space-y-2">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm">
                <span>
                  {payment.status === "SUCCEEDED" ? (ru ? "Оплата прошла" : "To‘lov muvaffaqiyatli") :
                    payment.status === "FAILED" ? (ru ? "Оплата отклонена" : "To‘lov rad etildi") :
                    (ru ? "В обработке" : "Ko‘rib chiqilmoqda")}
                </span>
                <span>{formatUzs(payment.amountUzs)} UZS</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
