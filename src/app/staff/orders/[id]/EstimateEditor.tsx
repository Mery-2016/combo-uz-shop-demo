"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import type { SashInput } from "@/lib/calculator";
import { nextFulfillmentStatus } from "@/lib/order-labels";

export interface EstimateWindow {
  windowLabel: string;
  productId: string;
  fabricId: string;
  optionsCostUzs: number;
  sashes: SashInput[];
}

interface Product {
  id: string;
  nameRu: string;
  supportsPerSash: boolean;
  minWidthCm: number;
  maxWidthCm: number;
  minHeightCm: number;
  maxHeightCm: number;
  productFabrics: { fabric: { id: string; nameRu: string; sku: string | null } }[];
}

const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const primary = "rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const fulfillmentLabels = {
  IN_PRODUCTION: "Передать в изготовление",
  INSTALLATION: "Передать на установку",
  COMPLETED: "Завершить заказ",
};

export function EstimateEditor({ orderId, status, windows, products, percent }: {
  orderId: string; status: OrderStatus; windows: EstimateWindow[]; products: Product[]; percent: number;
}) {
  const router = useRouter();
  const [items, setItems] = useState(windows);
  const [prepaymentPercent, setPrepaymentPercent] = useState(percent);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const next = nextFulfillmentStatus(status);

  function update(index: number, values: Partial<EstimateWindow>) {
    setItems((current) => current.map((item, i) => i === index ? { ...item, ...values } : item));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(next ? `/api/staff/orders/${orderId}/status` : "/api/staff/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next ? { status: next } : { orderId, windows: items, prepaymentPercent, notes }),
      });
      if (!response.ok) throw new Error("Update failed");
      setSent(true);
      router.refresh();
    } catch {
      setError("Не удалось сохранить изменения. Проверьте размеры и состояние заказа.");
    } finally {
      setBusy(false);
    }
  }

  if (next) return (
    <form onSubmit={submit} className="space-y-3">
      <button className={primary} disabled={busy || sent}>{fulfillmentLabels[next]}</button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
  if (!["PRELIMINARY_CALC", "MEASUREMENT"].includes(status)) return null;

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <h2 className="text-lg font-bold">Подготовить смету</h2>
      {items.map((item, index) => {
        const product = products.find(({ id }) => id === item.productId);
        return (
          <fieldset key={index} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <legend className="px-2 font-semibold">Окно {index + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm">Название
                <input className={field} required value={item.windowLabel} onChange={(e) => update(index, { windowLabel: e.target.value })} />
              </label>
              <label className="text-sm">Изделие
                <select className={field} required value={item.productId} onChange={(e) => {
                  const selected = products.find(({ id }) => id === e.target.value);
                  update(index, {
                    productId: e.target.value, fabricId: "", optionsCostUzs: 0,
                    sashes: selected?.supportsPerSash ? item.sashes : item.sashes.slice(0, 1),
                  });
                }}>
                  <option value="">Выберите изделие</option>
                  {products.map((choice) => <option key={choice.id} value={choice.id}>{choice.nameRu}</option>)}
                </select>
              </label>
              <label className="text-sm">Ткань
                <select className={field} required value={item.fabricId} onChange={(e) => update(index, { fabricId: e.target.value })}>
                  <option value="">Выберите ткань</option>
                  {product?.productFabrics.map(({ fabric }) => <option key={fabric.id} value={fabric.id}>{fabric.sku && `${fabric.sku} · `}{fabric.nameRu}</option>)}
                </select>
              </label>
            </div>
            {item.sashes.map((sash, sashIndex) => (
              <div key={sashIndex} className="flex flex-wrap items-end gap-3">
                {(["widthCm", "heightCm"] as const).map((axis) => (
                  <label key={axis} className="text-sm">
                    {axis === "widthCm" ? "Ширина, см" : "Высота, см"}{item.sashes.length > 1 ? ` (${sashIndex + 1})` : ""}
                    <input className={field} type="number" required
                      min={(axis === "widthCm" ? product?.minWidthCm : product?.minHeightCm) ?? 1}
                      max={axis === "widthCm" ? product?.maxWidthCm : product?.maxHeightCm}
                      value={sash[axis] || ""} onChange={(e) => update(index, {
                        sashes: item.sashes.map((value, i) => i === sashIndex ? { ...value, [axis]: Number(e.target.value) } : value),
                      })} />
                  </label>
                ))}
                {item.sashes.length > 1 && <button type="button" className="text-sm underline"
                  onClick={() => update(index, { sashes: item.sashes.filter((_, i) => i !== sashIndex) })}>Убрать створку {sashIndex + 1}</button>}
              </div>
            ))}
            {item.optionsCostUzs > 0 && <p className="text-sm text-slate-600">Доплата за выбранные опции · {item.optionsCostUzs.toLocaleString("ru-RU")} UZS</p>}
            <div className="flex flex-wrap gap-4 text-sm">
              {product?.supportsPerSash && <button type="button" className="underline"
                onClick={() => update(index, { sashes: [...item.sashes, { widthCm: 0, heightCm: 0 }] })}>Добавить створку</button>}
              {items.length > 1 && <button type="button" className="text-red-700 underline"
                onClick={() => setItems((current) => current.filter((_, i) => i !== index))}>Убрать окно</button>}
            </div>
          </fieldset>
        );
      })}
      <button type="button" className="text-sm underline" onClick={() => setItems((current) => [
        ...current, { windowLabel: `Окно ${current.length + 1}`, productId: "", fabricId: "", optionsCostUzs: 0, sashes: [{ widthCm: 0, heightCm: 0 }] },
      ])}>Добавить окно</button>
      <label className="block max-w-40 text-sm">Предоплата, %
        <input className={field} type="number" required min={1} max={100} value={prepaymentPercent || ""}
          onChange={(e) => setPrepaymentPercent(Number(e.target.value))} />
      </label>
      <label className="block text-sm">Комментарий к смете
        <textarea className={field} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <button className={primary} disabled={busy || sent}>{busy ? "Отправляем…" : "Отправить смету покупателю"}</button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
