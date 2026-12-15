"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Check, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useApp, type SashInput } from "@/components/AppProvider";
import { WindowPreview2D } from "@/components/WindowPreview2D";
import { WindowTopView } from "@/components/WindowTopView";
import { calculateWindow, fabricPricing, formatUzs } from "@/lib/calculator";
import { blindVisual, hasTiltingSlats } from "@/lib/blind-visual";
import { WindowPriceBreakdown } from "@/components/WindowPriceBreakdown";
type CalcRuleType = Parameters<typeof calculateWindow>[0]["ruleType"];
type PreviewMode = "front" | "top" | "three";
const WindowPreview3D = dynamic(
  () => import("@/components/WindowPreview3D").then((module) => module.WindowPreview3D),
  { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-2xl bg-slate-100" aria-busy="true" /> },
);

interface OptionItem {
  id: string;
  code: string;
  group: "MECHANISM" | "MOUNTING" | "CONTROL_SIDE";
  nameRu: string;
  nameUz: string;
  priceDeltaUzs: number;
  isActive: boolean;
}

interface ProductItem {
  id: string;
  slug: string;
  nameRu: string;
  nameUz: string;
  pricingRuleType: CalcRuleType;
  minWidthCm: number;
  minHeightCm: number;
  maxWidthCm: number;
  maxHeightCm: number;
  category: { slug: string; nameRu: string; nameUz: string };
  optionCompatibility: { option: OptionItem; isDefault: boolean; boxDepthMmOverride: number | null; wallProjectionMmOverride: number | null }[];
  productFabrics: { fabric: FabricItem; overridePricePerSqmUzs: number | null }[];
  boxDepthMm: number | null;
  wallProjectionMm: number | null;
  mediaAssets: { id: string; url: string; assetType: "MODEL_3D" | "PROFILE_SCHEMA" }[];
}

interface FabricItem {
  id: string;
  sku: string;
  nameRu: string;
  nameUz: string;
  collection: string;
  colorHex: string;
  dimoutLevel: string | null;
  retailSource: unknown;
  stripePatternJson: unknown;
  textureUrl: string | null;
  pricePerSqmUzs: number;
  cassettePricePerSqmUzs: number | null;
  miniPricePerSqmUzs: number | null;
  plisseUpToHalfUzs: number | null;
  plisseUpToOneUzs: number | null;
  isActive: boolean;
  isDemo: boolean;
}

function ConfiguratorContent() {
  const { locale, addWindow, windows } = useApp();
  const searchParams = useSearchParams();
  const initialFabricId = searchParams.get("fabric") ?? "";
  const initialProductId = searchParams.get("product") ?? "";

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [windowLabel, setWindowLabel] = useState(
    locale === "ru" ? "Окно 1" : "Deraza 1"
  );
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedFabricId, setSelectedFabricId] = useState(initialFabricId);
  const [controlSide, setControlSide] = useState<"LEFT" | "RIGHT">("RIGHT");
  const [mechanismCode, setMechanismCode] = useState("");
  const [mountTypeCode, setMountTypeCode] = useState("");
  const [sashes, setSashes] = useState<SashInput[]>([
    { sashIndex: 1, widthCm: 120, heightCm: 150 },
  ]);
  const previewSashes = useMemo(() => sashes.map((sash) => ({
    ...sash,
    widthCm: Math.max(1, sash.widthCm || 1),
    heightCm: Math.max(1, sash.heightCm || 1),
  })), [sashes]);
  const [stripePhase, setStripePhase] = useState(35);
  const [position, setPosition] = useState(0);
  const [previewColor, setPreviewColor] = useState("");
  const [preview, setPreview] = useState<PreviewMode>(searchParams.get("view") === "3d" ? "three" : "front");
  const [addedToast, setAddedToast] = useState(false);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => {
        if (!r.ok) throw new Error("Catalog unavailable");
        return r.json();
      })
      .then((data) => {
        const prods: ProductItem[] = data.products ?? [];
        setProducts(prods);
        const initialProduct = prods.find(({ id }) => id === initialProductId)
          ?? prods.find(({ productFabrics }) => productFabrics.some(({ fabric }) => fabric.id === initialFabricId))
          ?? prods[0];
        setSelectedProductId(initialProduct?.id ?? "");
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [initialFabricId, initialProductId]);

  const currentProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );

  const fabrics = currentProduct?.productFabrics.filter(({ fabric }) => fabric.isActive) ?? [];
  const fabricChoice = fabrics.find(({ fabric }) => fabric.id === selectedFabricId) ?? fabrics[0];
  const currentFabric = fabricChoice?.fabric;
  const materialColor = previewColor || currentFabric?.colorHex || "#cbd5e1";
  const compatible = currentProduct?.optionCompatibility.filter(({ option }) => option.isActive) ?? [];
  const mechanisms = compatible.filter(({ option }) => option.group === "MECHANISM");
  const mountTypes = compatible.filter(({ option }) => option.group === "MOUNTING");
  const sides = compatible.filter(({ option }) => option.group === "CONTROL_SIDE");
  const sideOption = (sides.find(({ option }) => option.code === (controlSide === "LEFT" ? "side_left" : "side_right")) ??
    sides.find(({ isDefault }) => isDefault) ?? sides[0])?.option;
  const activeSide = sideOption?.code === "side_left" ? "LEFT" : "RIGHT";
  const isStriped = !!currentFabric?.stripePatternJson || currentFabric?.dimoutLevel === "DAY_NIGHT";
  const visual = blindVisual(currentProduct?.category.slug, isStriped);
  const tilts = hasTiltingSlats(visual.shape);
  const selectedMechanism = (mechanisms.find(({ option }) => option.code === mechanismCode) ?? mechanisms.find(({ isDefault }) => isDefault) ?? mechanisms[0])?.option;
  const mountingChoice = mountTypes.find(({ option }) => option.code === mountTypeCode) ?? mountTypes.find(({ isDefault }) => isDefault) ?? mountTypes[0];
  const selectedMount = mountingChoice?.option;
  const mountingLabel = locale === "ru" ? selectedMount?.nameRu : selectedMount?.nameUz;
  const boxDepth = mountingChoice?.boxDepthMmOverride ?? currentProduct?.boxDepthMm;
  const projection = mountingChoice?.wallProjectionMmOverride ?? currentProduct?.wallProjectionMm;
  const optionsCostUzs = (selectedMechanism?.priceDeltaUzs ?? 0) + (selectedMount?.priceDeltaUzs ?? 0) + (sideOption?.priceDeltaUzs ?? 0);

  const dimensionsValid = !!currentProduct && sashes.every(({ widthCm, heightCm }) =>
    Number.isInteger(widthCm) && Number.isInteger(heightCm) &&
    widthCm >= currentProduct.minWidthCm && widthCm <= currentProduct.maxWidthCm &&
    heightCm >= currentProduct.minHeightCm && heightCm <= currentProduct.maxHeightCm
  );

  const tariff = useMemo(() => currentProduct && fabricChoice
    ? fabricPricing(currentProduct, fabricChoice.fabric, fabricChoice.overridePricePerSqmUzs)
    : null, [currentProduct, fabricChoice]);

  const calc = useMemo(() => {
    if (!tariff || !dimensionsValid) return null;
    return calculateWindow({
      windowLabel,
      ...tariff,
      optionsCostUzs,
      sashes,
    });
  }, [tariff, dimensionsValid, windowLabel, optionsCostUzs, sashes]);

  const handleAddSash = () => {
    setSashes((prev) => [
      ...prev,
      { sashIndex: prev.length + 1, widthCm: 60, heightCm: 140 },
    ]);
  };

  const handleRemoveSash = (idx: number) => {
    if (sashes.length <= 1) return;
    setSashes((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, sashIndex: i + 1 }))
    );
  };

  const handleUpdateSash = (
    idx: number,
    field: "widthCm" | "heightCm",
    val: number
  ) => {
    setSashes((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [field]: Math.max(10, val) } : s))
    );
  };

  const handleAddToCart = () => {
    if (!currentProduct || !currentFabric || !tariff || !calc) return;
    addWindow({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      windowLabel,
      productId: currentProduct.id,
      productSlug: currentProduct.slug,
      productNameRu: currentProduct.nameRu,
      productNameUz: currentProduct.nameUz,
      calcRuleType: currentProduct.pricingRuleType,
      fabricId: currentFabric.id,
      fabricNameRu: currentFabric.nameRu,
      fabricNameUz: currentFabric.nameUz,
      fabricSku: currentFabric.retailSource ? "" : currentFabric.sku,
      fabricColorHex: currentFabric.colorHex,
      pricePerSqmUzs: tariff.pricePerSqmUzs,
      optionsCostUzs,
      plisseUpToHalfUzs: currentFabric.plisseUpToHalfUzs,
      plisseUpToOneUzs: currentFabric.plisseUpToOneUzs,
      isDemoFabric: currentFabric.isDemo,
      controlSide: activeSide,
      controlSideOptionId: sideOption?.id ?? null,
      mountTypeCode: selectedMount?.code ?? "",
      mechanismCode: selectedMechanism?.code ?? "",
      selectedOptionIds: [selectedMechanism?.id, selectedMount?.id, sideOption?.id].filter((id): id is string => !!id),
      sashes,
      stripePhasePercent: stripePhase,
    });
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3000);
  };

  if (loadError) return <p role="alert" className="p-8 text-center text-red-700">{locale === "ru" ? "Не удалось загрузить модели." : "Modellarni yuklab bo‘lmadi."}</p>;

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-500">
        {locale === "ru" ? "Загрузка конфигуратора..." : "Konfigurator yuklanmoqda..."}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {locale === "ru"
              ? "Онлайн-конфигуратор"
              : "Onlayn konfigurator"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {locale === "ru"
              ? "Настройте размеры в см, ткань и комплектацию — расчёт в сумах (UZS) обновится автоматически."
              : "O‘lchamlarni sm da, mato va butlovchi qismlarni tanlang — hisob so‘mda (UZS) avtomatik yangilanadi."}
          </p>
        </div>

        <Link
          href="/cart"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>
            {locale === "ru" ? "Корзина" : "Savat"} ({windows.length})
          </span>
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Preview and estimate */}
        <div className="min-w-0 lg:col-span-5">
          <div className="sticky top-24 space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1" aria-label={locale === "ru" ? "Режим просмотра" : "Ko‘rish rejimi"}>
              {([["front", "2D"], ["top", locale === "ru" ? "Схема сверху" : "Yuqoridan sxema"], ["three", "3D"]] as const).map(([mode, label]) => (
                <button key={mode} type="button" aria-pressed={mode === preview} onClick={() => setPreview(mode)}
                  className="rounded-lg px-2 py-2 text-sm font-semibold aria-pressed:bg-slate-900 aria-pressed:text-white">{label}</button>
              ))}
            </div>
            <div className="blind-stage" data-view={preview}>
            {preview === "front" && <WindowPreview2D
              sashes={previewSashes}
              colorHex={materialColor}
              controlSide={activeSide}
              showControl={!!sideOption}
              visual={visual}
              locale={locale}
              position={position}
              textureUrl={currentFabric?.textureUrl}
              stripePhasePercent={stripePhase}
            />}
            {preview === "top" && <WindowTopView locale={locale} mounting={selectedMount?.code} mountingLabel={mountingLabel} depth={boxDepth} projection={projection}
              sashes={previewSashes} visual={visual} position={position}
              profileUrl={currentProduct?.mediaAssets?.find(({ assetType }) => assetType === "PROFILE_SCHEMA")?.url} />}
            {preview === "three" && <WindowPreview3D sashes={previewSashes} color={materialColor} visual={visual}
              phase={stripePhase} position={position} mounting={selectedMount?.code} depthMm={boxDepth} side={sideOption ? activeSide : undefined} locale={locale}
              modelUrl={currentProduct?.mediaAssets?.find(({ assetType }) => assetType === "MODEL_3D")?.url}
              textureUrl={currentFabric?.textureUrl} onFallback={() => setPreview("front")} />}
            </div>

            {(preview !== "top" || tilts) && (
              <label className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium">
                <span>{tilts ? (locale === "ru" ? "Поворот ламелей" : "Lamellarni burish") : (locale === "ru" ? "Подъём полотна" : "Matoni ko‘tarish")} · {tilts ? `${Math.round(position * 0.9)}°` : `${position}%`}</span>
                <input type="range" min={0} max={100} value={position}
                  onChange={(event) => setPosition(Number(event.target.value))} className="mt-2 block w-full accent-amber-500" />
              </label>
            )}
            {visual.zebra && preview !== "top" && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>
                    {locale === "ru"
                      ? "Смещение полос «День и Ночь»"
                      : "«Kun va Tun» chiziqlari siljishi"}
                  </span>
                  <span className="tabular-nums">{stripePhase}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={stripePhase}
                  onChange={(e) => setStripePhase(Number(e.target.value))}
                  className="mt-2 w-full accent-amber-500"
                />
              </div>
            )}

            {/* Price summary */}
            {calc && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {locale === "ru"
                    ? "Предварительный расчёт"
                    : "Dastlabki hisob-kitob"}
                </div>
                <div className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
                  {calc.totalUzs.toLocaleString("ru-RU")} UZS
                </div>
                <div className="mt-4 text-slate-600">
                  <WindowPriceBreakdown {...calc} locale={locale} perSash={calc.ruleType !== "COMMON_RAIL"} />
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!dimensionsValid}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                >
                  {addedToast ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>
                        {locale === "ru" ? "Добавлено в корзину" : "Savatga qo‘shildi"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>
                        {locale === "ru" ? "Добавить окно в заказ" : "Derazani buyurtmaga qo‘shish"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Controls */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <label className="block text-xs font-semibold text-slate-600">
              {locale === "ru" ? "Название окна" : "Deraza nomi"}
            </label>
            <input
              type="text"
              value={windowLabel}
              onChange={(e) => setWindowLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <label className="block text-xs font-semibold text-slate-600">
              {locale === "ru" ? "Система / Модель" : "Tizim / Model"}
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => {
                const product = products.find(({ id }) => id === e.target.value);
                if (!product) return;
                setSelectedProductId(product.id);
                setPreviewColor("");
                setPosition(0);
                setSashes((previous) => product.pricingRuleType === "COMMON_RAIL" ? previous.slice(0, 1) : previous);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {locale === "ru" ? p.nameRu : p.nameUz}
                </option>
              ))}
            </select>
          </div>

          {/* Sashes */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {currentProduct && currentProduct.pricingRuleType !== "COMMON_RAIL"
                  ? (locale === "ru" ? "Размеры створок (см)" : "Tabalar o‘lchami (sm)")
                  : (locale === "ru" ? "Общие размеры (см)" : "Umumiy o‘lcham (sm)")}
              </h2>
              {currentProduct && currentProduct.pricingRuleType !== "COMMON_RAIL" && <button
                type="button"
                onClick={handleAddSash}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{locale === "ru" ? "Добавить створку" : "Taba qo‘shish"}</span>
              </button>}
            </div>

            <div className="mt-3 space-y-3">
              {sashes.map((sash, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div className="text-xs font-bold text-slate-500">
                    #{sash.sashIndex}
                  </div>
                  <div className="flex-1 min-w-[110px]">
                    <label className="block text-[11px] font-medium text-slate-600">
                      {locale === "ru" ? "Ширина (см)" : "Kenglik (sm)"}
                    </label>
                    <input
                      type="number"
                      min={currentProduct?.minWidthCm}
                      max={currentProduct?.maxWidthCm ?? 300}
                      value={sash.widthCm}
                      onChange={(e) =>
                        handleUpdateSash(idx, "widthCm", Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div className="flex-1 min-w-[110px]">
                    <label className="block text-[11px] font-medium text-slate-600">
                      {locale === "ru" ? "Высота (см)" : "Balandlik (sm)"}
                    </label>
                    <input
                      type="number"
                      min={currentProduct?.minHeightCm}
                      max={currentProduct?.maxHeightCm ?? 400}
                      value={sash.heightCm}
                      onChange={(e) =>
                        handleUpdateSash(idx, "heightCm", Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  {sashes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSash(idx)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remove sash"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {currentProduct && !dimensionsValid && <p className="mt-3 text-sm text-red-700">
              {locale === "ru" ? "Допустимые размеры" : "Ruxsat etilgan o‘lchamlar"} · {currentProduct.minWidthCm}–{currentProduct.maxWidthCm} × {currentProduct.minHeightCm}–{currentProduct.maxHeightCm} {locale === "ru" ? "см" : "sm"}
            </p>}
          </div>

          {/* Fabric */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <label className="block text-xs font-semibold text-slate-600">
              {locale === "ru" ? "Ткань и цвет" : "Mato va rang"}
            </label>
            <select
              value={currentFabric?.id ?? ""}
              onChange={(e) => { setSelectedFabricId(e.target.value); setPreviewColor(""); }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {currentProduct && fabrics.map(({ fabric: f, overridePricePerSqmUzs }) => {
                const price = fabricPricing(currentProduct, f, overridePricePerSqmUzs);
                if (!price) return null;
                return <option key={f.id} value={f.id}>
                  {locale === "ru" ? f.nameRu : f.nameUz} · {price.ruleType === "PLISSE"
                    ? `${formatUzs(price.plisseUpToHalfUzs)} / ${formatUzs(price.plisseUpToOneUzs)} UZS`
                    : `${formatUzs(price.pricePerSqmUzs)} UZS/m²`}
                </option>;
              })}
            </select>
            {!currentFabric?.textureUrl && <fieldset className="mt-4">
              <legend className="text-sm text-slate-600">{locale === "ru" ? "Примерка оттенка · только для просмотра" : "Rangni sinash · faqat ko‘rish uchun"}</legend>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {[
                  ["#f2ebdf","Слоновая кость","Fil suyagi"], ["#ceaf87","Песочный","Qumrang"],
                  ["#997557","Орех","Yong‘oq"], ["#6c7264","Шалфей","Mavrak"], ["#393838","Графит","Grafit"],
                ].map(([hex,ru,uz]) => <button key={hex} type="button" title={locale === "ru" ? ru : uz}
                  aria-label={locale === "ru" ? ru : uz} aria-pressed={previewColor === hex}
                  className="size-10 border border-slate-400 aria-pressed:ring-2 aria-pressed:ring-amber-400"
                  style={{ backgroundColor: hex }} onClick={() => setPreviewColor(hex)}/>)}
                <button className="p-2 text-sm underline" type="button" onClick={() => setPreviewColor("")}>
                  {locale === "ru" ? "Сбросить" : "Tiklash"}
                </button>
              </div>
            </fieldset>}
            {!currentFabric && currentProduct && <Link href={`/measure?product=${currentProduct.id}`} className="mt-2 inline-block text-sm underline">
              {locale === "ru" ? "Цена по запросу — связаться с замерщиком" : "Narx so‘rov bo‘yicha — o‘lchovga ariza"}
            </Link>}
          </div>

          {/* Options */}
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            {sides.length > 0 && <div>
              <label className="block text-xs font-semibold text-slate-600">
                {locale === "ru" ? "Сторона управления" : "Boshqaruv tomoni"}
              </label>
              <div className="mt-1.5 flex gap-2">
                {(["LEFT", "RIGHT"] as const).filter((side) => sides.some(({ option }) => option.code === (side === "LEFT" ? "side_left" : "side_right"))).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setControlSide(side)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      activeSide === side
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-300 text-slate-700"
                    }`}
                  >
                    {side === "LEFT"
                      ? locale === "ru"
                        ? "Левая"
                        : "Chap"
                      : locale === "ru"
                        ? "Правая"
                        : "O‘ng"}
                  </button>
                ))}
              </div>
            </div>}

            {mechanisms.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  {locale === "ru" ? "Механизм" : "Mexanizm"}
                </label>
                <select
                  value={selectedMechanism?.code ?? ""}
                  onChange={(e) => setMechanismCode(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {mechanisms.map(({ option: m }) => (
                    <option key={m.id} value={m.code}>
                      {locale === "ru" ? m.nameRu : m.nameUz}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mountTypes.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  {locale === "ru" ? "Способ крепления" : "O‘rnatish turi"}
                </label>
                <select
                  value={selectedMount?.code ?? ""}
                  onChange={(e) => setMountTypeCode(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {mountTypes.map(({ option: m }) => (
                    <option key={m.id} value={m.code}>
                      {locale === "ru" ? m.nameRu : m.nameUz}
                    </option>
                  ))}
                </select>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

export default function ConfiguratorPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <ConfiguratorContent />
    </Suspense>
  );
}
