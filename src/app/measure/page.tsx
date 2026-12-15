"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { saveCartConfiguration } from "@/lib/cart-configuration";

function MeasureContent() {
  const { locale, windows } = useApp();
  const searchParams = useSearchParams();
  const preferredFabricId = searchParams.get("fabric") ?? undefined;
  const preferredProductId = searchParams.get("product") ?? undefined;
  const savedConfigurationId = searchParams.get("configuration") ?? undefined;
  const attachedWindows = preferredFabricId || preferredProductId || savedConfigurationId ? [] : windows;
  const reviewOnly = searchParams.get("review") === "1" && (!!savedConfigurationId || attachedWindows.length > 0);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [city, setCity] = useState<"TASHKENT" | "OTHER_REGION">("TASHKENT");
  const [address, setAddress] = useState("");
  const [comment, setComment] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!acceptedTerms) {
      setError(
        locale === "ru"
          ? "Подтвердите ознакомление с условиями выезда замерщика."
          : "O‘lchovchi chiqish shartlari bilan tanishganingizni tasdiqlang."
      );
      return;
    }

    setSubmitting(true);
    try {
      const linkedConfigurationId = savedConfigurationId ?? (attachedWindows.length > 0
        ? await saveCartConfiguration(attachedWindows, locale === "ru" ? "Окна для заявки" : "Arizadagi derazalar")
        : undefined);
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: customerName,
          phone: customerPhone,
          cityType: city === "OTHER_REGION" ? "REGION" : "TASHKENT",
          address,
          notes: comment,
          noMeasurementsYet: !linkedConfigurationId,
          linkedConfigurationId,
          preferredFabricId,
          preferredProductId,
          agreedTerms: acceptedTerms,
          reviewOnly,
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        setError(locale === "ru"
          ? "Цена или доступность изменилась. Откройте конфигуратор и соберите заявку заново."
          : "Narx yoki mavjudlik o‘zgardi. Konfiguratorni ochib, arizani qayta tuzing.");
      } else if (!res.ok) {
        throw new Error("Measurement request could not be submitted");
      } else {
        setSubmittedId(data.order.id);
      }
    } catch {
      setError(locale === "ru"
        ? "Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз."
        : "Arizani yuborib bo‘lmadi. Ma’lumotlarni tekshirib, yana urinib ko‘ring.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="mt-4 text-xl font-bold text-emerald-950">
            {locale === "ru"
              ? "Заявка на замер принята!"
              : "O‘lchovga ariza qabul qilindi!"}
          </h1>
          <p className="mt-2 text-sm text-emerald-800">
            {locale === "ru"
              ? "Заявка сохранена для проверки тестовым продавцом."
              : "Ariza sinov sotuvchisi tekshirishi uchun saqlandi."}
          </p>
          <Link className="mt-4 inline-block font-semibold underline" href={`/orders/${submittedId}`}>
            {locale === "ru" ? "Открыть заказ" : "Buyurtmani ochish"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <img className="mb-6 aspect-[4/1] w-full object-cover" src="/studio/r5.webp" alt="" />
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
        {reviewOnly
          ? (locale === "ru" ? "Проверка размеров и смета" : "O‘lchamlarni tekshirish va smeta")
          : (locale === "ru" ? "Заявка на замер" : "O‘lchovga ariza")}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {savedConfigurationId
          ? (locale === "ru" ? "К заявке будет приложена сохранённая конфигурация." : "Arizaga saqlangan konfiguratsiya biriktiriladi.")
          : attachedWindows.length > 0
          ? locale === "ru"
            ? `К заявке прикреплено окон: ${attachedWindows.length}`
            : `Arizaga biriktirilgan derazalar: ${attachedWindows.length}`
          : locale === "ru"
            ? "Размеры пока не указаны — замерщик приедет с каталогом тканей."
            : "O‘lchamlar hali ko‘rsatilmagan — o‘lchovchi mato katalogi bilan keladi."}
      </p>
      <button type="button" className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => {
        setCustomerName(locale === "ru" ? "Тестовый покупатель" : "Sinov xaridori");
        setCustomerPhone("+998 90 000 00 00");
        setAddress(locale === "ru" ? "Тестовый адрес" : "Sinov manzili");
      }}>{locale === "ru" ? "Заполнить тестовыми данными" : "Sinov ma’lumotlari bilan to‘ldirish"}</button>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            {locale === "ru" ? "Ваше имя" : "Ismingiz"} *
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            {locale === "ru" ? "Телефон" : "Telefon"} *
          </label>
          <input
            type="tel"
            required
            placeholder="+998 90 123 45 67"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            {locale === "ru" ? "Локация" : "Hudud"}
          </label>
          <select
            value={city}
            onChange={(e) =>
              setCity(e.target.value as "TASHKENT" | "OTHER_REGION")
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="TASHKENT">
              {locale === "ru" ? "Ташкент" : "Toshkent"}
            </option>
            <option value="OTHER_REGION">
              {locale === "ru" ? "Другой регион" : "Boshqa hudud"}
            </option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            {locale === "ru" ? "Адрес" : "Manzil"} *
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            {locale === "ru" ? "Комментарий" : "Izoh"}
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          {reviewOnly
            ? (locale === "ru" ? "Продавец проверит введённые размеры и подготовит смету." : "Sotuvchi o‘lchamlarni tekshiradi va smeta tayyorlaydi.")
            : city === "TASHKENT"
            ? locale === "ru"
              ? "Ташкент: при оформлении заказа выезд, замер и установка — 0 сум. При отказе от заказа после выезда стоимость выезда — 100 000 сум."
              : "Toshkent: buyurtma berilganda chiqish, o‘lchash va o‘rnatish — 0 so‘m. Chiqishdan keyin buyurtmadan voz kechilsa — 100 000 so‘m."
            : locale === "ru"
              ? "Для других регионов условия выезда и доставки согласуются индивидуально с менеджером."
              : "Boshqa hududlar uchun chiqish va yetkazib berish shartlari menejer bilan alohida kelishiladi."}
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300"
          />
          <span>
            {reviewOnly
              ? (locale === "ru" ? "Подтверждаю введённые размеры" : "Kiritilgan o‘lchamlarni tasdiqlayman")
              : locale === "ru"
              ? "Я ознакомлен(а) с условиями выезда замерщика"
              : "O‘lchovchi chiqish shartlari bilan tanishdim"}
          </span>
        </label>

        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting
            ? locale === "ru"
              ? "Отправка..."
              : "Yuborilmoqda..."
            : locale === "ru"
              ? "Отправить заявку"
              : "Arizani yuborish"}
        </button>
      </form>
    </div>
  );
}

export default function MeasurePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <MeasureContent />
    </Suspense>
  );
}
