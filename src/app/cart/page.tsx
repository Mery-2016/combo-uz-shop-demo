"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Ruler, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { ConfigWindowItem } from "@/components/AppProvider";
import { quoteCart, saveCartConfiguration, type CartQuote } from "@/lib/cart-configuration";

export default function CartPage() {
  const { locale, windows, removeWindow, clearWindows } = useApp();
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"success" | "error" | null>(null);
  const [pricing, setPricing] = useState<{ windows: ConfigWindowItem[]; quote?: CartQuote; unavailable?: boolean }>();
  const ru = locale === "ru";
  const currentPricing = pricing?.windows === windows ? pricing : undefined;
  const quote = currentPricing?.quote;

  useEffect(() => {
    if (!windows.length) return;
    const request = new AbortController();
    quoteCart(windows, request.signal)
      .then((quote) => setPricing({ windows, quote }))
      .catch((error) => {
        if (!request.signal.aborted) setPricing({ windows, unavailable: error.message === "cart_unavailable" });
      });
    return () => request.abort();
  }, [windows]);

  async function save() {
    setSaving(true);
    setSaveStatus(null);
    try {
      await saveCartConfiguration(windows, ru ? "Окна из корзины" : "Savatdagi derazalar");
      setSaveStatus("success");
    } catch {
      setSaveStatus("error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {locale === "ru" ? "Корзина и список окон" : "Savat va derazalar ro‘yxati"}
        </h1>
        {windows.length > 0 && (
          <button
            type="button"
            onClick={clearWindows}
            className="text-xs font-semibold text-red-600 hover:text-red-700"
          >
            {locale === "ru" ? "Очистить всё" : "Barchasini tozalash"}
          </button>
        )}
      </div>

      {windows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">
            {locale === "ru"
              ? "В корзине пока нет настроенных окон."
              : "Savatda hozircha sozlangan derazalar yo‘q."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/configurator"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              {locale === "ru" ? "Перейти в конфигуратор" : "Konfiguratorga o‘tish"}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {windows.map((w, idx) => {
            const c = quote?.windows[idx];
            return (
              <div
                key={w.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <span
                    className="mt-1 h-10 w-10 shrink-0 rounded-xl border border-slate-200"
                    style={{ backgroundColor: w.fabricColorHex }}
                  />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {w.windowLabel} — {locale === "ru" ? w.productNameRu : w.productNameUz}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {locale === "ru" ? w.fabricNameRu : w.fabricNameUz}{w.fabricSku && ` (${w.fabricSku})`} ·{" "}
                      {w.sashes.length}{" "}
                      {locale === "ru" ? "ств." : "taba"}
                      {c && ` · ${c.totalBillableSqm.toFixed(2)} m²`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-lg font-bold text-slate-900 tabular-nums">
                    {c ? `${c.subtotalUzs.toLocaleString("ru-RU")} UZS` : "—"}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeWindow(w.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Remove window"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-600">
                {locale === "ru" ? "Предварительный итог:" : "Dastlabki jami:"}
              </span>
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {quote ? `${quote.estimatedTotalUzs.toLocaleString("ru-RU")} UZS` : "—"}
              </span>
            </div>

            {!quote && <p role="status" className="mt-3 text-sm text-slate-600">{!currentPricing
              ? (ru ? "Сверяем цены с каталогом…" : "Narxlar katalogdan tekshirilmoqda…")
              : currentPricing.unavailable
                ? (ru ? "В корзине есть недоступная позиция. Уберите старое окно и добавьте модель из каталога снова." : "Savatda mavjud bo‘lmagan buyum bor. Uni olib tashlang va modelni katalogdan qayta qo‘shing.")
                : (ru ? "Не удалось получить актуальный расчёт. Обновите страницу." : "Joriy hisob yuklanmadi. Sahifani yangilang.")}</p>}
            {quote?.requiresManagerReview && <p className="mt-3 text-sm text-amber-800" role="status">
              {ru ? "Пограничную площадь плиссе проверит менеджер." : "Plisse uchun chegaraviy maydonni menejer tekshiradi."}
            </p>}
            {quote && <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/measure?review=1" className="inline-flex flex-1 items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white">
                {locale === "ru" ? "Оформить по моим размерам" : "O‘lchamlarim bilan rasmiylashtirish"}
              </Link>
              <Link
                href="/measure"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <Ruler className="h-4 w-4" />
                <span>
                  {locale === "ru"
                    ? "Отправить на контрольный замер"
                    : "Nazorat o‘lchoviga yuborish"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/configurator"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {locale === "ru" ? "+ Добавить ещё окно" : "+ Yana deraza qo‘shish"}
              </Link>
            </div>}
            {quote && <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <button type="button" disabled={saving} className="font-semibold underline disabled:opacity-50" onClick={save}>
                {ru ? "Сохранить конфигурацию" : "Konfiguratsiyani saqlash"}
              </button>
              {saveStatus === "success" && <Link href="/orders" className="text-emerald-800 underline" role="status">{ru ? "Сохранено в «Мои заказы»" : "«Buyurtmalarim»ga saqlandi"}</Link>}
              {saveStatus === "error" && <span role="alert" className="text-red-700">{ru ? "Не удалось сохранить конфигурацию." : "Konfiguratsiya saqlanmadi."}</span>}
            </div>}
          </div>
        </div>
      )}
    </div>
  );
}
