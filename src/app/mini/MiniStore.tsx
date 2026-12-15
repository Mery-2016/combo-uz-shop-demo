"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Download, Star } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { WindowPreview2D } from "@/components/WindowPreview2D";
import { blindVisual } from "@/lib/blind-visual";

interface Model {
  id: string;
  nameRu: string;
  nameUz: string;
  category: string;
  sample: { price: number; id: string; color: string | null; striped: boolean } | null;
}

function StarsDemo({ ru }: { ru: boolean }) {
  const [step, setStep] = useState<"start" | "confirm" | "done">("start");
  const headings = ru ? "Окно;Створка;Ширина (см);Высота (см);Крепление;Примечание"
    : "Deraza;Tabaqa;Eni (sm);Balandligi (sm);Mahkamlash;Izoh";
  const template = "\uFEFF" + headings + "\r\n1;1;;;;\r\n1;2;;;;\r\n2;1;;;;\r\n";
  return <section className="my-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">
    <h2 className="flex items-center gap-2 font-bold"><Star size={19} className="fill-amber-400 text-amber-500" />
      Telegram Stars · {ru ? "Учебная симуляция" : "O‘quv simulyatsiyasi"}</h2>
    <p className="mt-2">{ru ? "Цифровой бланк замера для Excel. Звёзды не списываются. Заказ жалюзи оплачивается отдельно в сумах."
      : "Excel uchun raqamli o‘lchov varaqasi. Yulduzlar yechilmaydi. Jalyuzi buyurtmasi uchun alohida so‘mda to‘lanadi."}</p>
    <div aria-live="polite" className="mt-3 flex flex-wrap items-center gap-3">
      {step === "start" && <button className="rounded-xl bg-amber-300 px-4 py-3 font-bold" onClick={() => setStep("confirm")}>
        {ru ? "Попробовать за 1 тестовую ★" : "1 sinov ★ bilan ko‘rish"}</button>}
      {step === "confirm" && <>
        <p className="w-full font-semibold">{ru ? "Бланк замера · CSV · 1 тестовая ★" : "O‘lchov varaqasi · CSV · 1 sinov ★"}</p>
        <button className="rounded-xl bg-amber-300 px-4 py-3 font-bold" onClick={() => setStep("done")}>{ru ? "Подтвердить симуляцию" : "Sinovni tasdiqlash"}</button>
        <button className="p-3" onClick={() => setStep("start")}>{ru ? "Отмена" : "Bekor qilish"}</button>
      </>}
      {step === "done" && <>
        <p className="w-full font-medium">{ru ? "Симуляция завершена. Списано 0 ★." : "Sinov yakunlandi. 0 ★ yechildi."}</p>
        <a download="combo-measure.csv" href={"data:text/csv;charset=utf-8," + encodeURIComponent(template)}
          className="flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-3 font-bold">
          <Download size={17} />{ru ? "Скачать бланк" : "Yuklab olish"}</a>
        <button className="px-2 py-3 underline" onClick={() => setStep("start")}>{ru ? "Повторить" : "Takrorlash"}</button>
      </>}
    </div>
  </section>;
}

export function MiniStore({ models }: { models: Model[] }) {
  const { locale } = useApp();
  const ru = locale === "ru";
  const [search, setSearch] = useState("");
  const filtered = models.filter(model => [model.nameRu, model.nameUz, model.category].some(
    name => name.toLowerCase().includes(search.trim().toLowerCase())));
  return <div className="px-4 pt-3">
    <h1 className="text-2xl font-bold tracking-tight">{ru ? "Выберите жалюзи" : "Jalyuzini tanlang"}</h1>
    <p className="mt-1 text-sm text-slate-600">{ru ? "Укажите размеры для расчёта. Тестовая оплата в UZS после согласования сметы."
      : "Hisoblash uchun o‘lchamlarni kiriting. Smeta tasdiqlangach, UZS da sinov to‘lovi."}</p>
    <StarsDemo ru={ru} />
    <input type="search" value={search} onChange={event => setSearch(event.target.value)}
      aria-label={ru ? "Поиск модели" : "Modelni qidirish"} placeholder={ru ? "Поиск модели" : "Modelni qidirish"}
      className="mb-4 w-full rounded-xl border border-slate-300 px-4 py-3" />
    {!filtered.length && <p role="status">{ru ? "Модели не найдены" : "Model topilmadi"}</p>}
    <div className="grid grid-cols-2 gap-x-3 gap-y-5">
      {filtered.map(({ id, sample, nameRu, nameUz, category }) => {
        const query = new URLSearchParams({ product: id });
        if (sample) query.set("fabric", sample.id);
        return <Link key={id} href={"/configurator?" + query} className="collection-entry min-w-0">
          <WindowPreview2D locale={locale} sashes={[{ widthCm: 120, heightCm: 150 }]} controlSide="RIGHT"
            visual={blindVisual(category, sample?.striped)} colorHex={sample?.color ?? "#cbd5e1"} />
          <h2 className="mt-2 flex justify-between gap-1 text-sm font-semibold">{ru ? nameRu : nameUz}<ArrowUpRight size={16} className="shrink-0" /></h2>
          <p className="mt-1 text-xs text-slate-600">{sample
            ? (ru ? "от " : "") + sample.price.toLocaleString("ru-RU") + (ru ? " UZS" : " UZS dan")
            : (ru ? "Цена по запросу" : "Narx so‘rov bo‘yicha")}</p>
        </Link>;
      })}
    </div>
  </div>;
}
