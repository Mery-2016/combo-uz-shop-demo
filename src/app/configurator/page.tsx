"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { linkedSizes, percent, swatch } from "@/lib/blind-link";
import { ChevronUp, ChevronDown, Square, Share2 } from "lucide-react";
import "./configurator.css";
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

function ShareLink({url,ru,close}:{url:string;ru:boolean;close:()=>void}) {
  const [status,setStatus]=useState("");
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog ref={ref} className="config-summary" onClose={close}>
    <h2>{ru?"Ссылка на конфигурацию":"Konfiguratsiya havolasi"}</h2>
    <p>{ru?"Сохраняет размеры и настройки. Фото и название окна остаются у вас. Цена обновится по каталогу.":"O‘lcham va sozlamalar saqlanadi. Rasm va deraza nomi yuborilmaydi. Narx katalog bo‘yicha yangilanadi."}</p>
    <input className="w-full p-2" aria-label="URL" readOnly value={url} onFocus={event=>event.target.select()}/>
    <div className="config-actions">
      <button onClick={async()=>{
        try { await navigator.clipboard.writeText(url);setStatus(ru?"Скопировано":"Nusxalandi"); }
        catch {setStatus(ru?"Скопируйте ссылку из поля":"Havolani maydondan nusxalang");}
      }}>{ru?"Копировать":"Nusxalash"}</button>
      <button onClick={close}>{ru?"Закрыть":"Yopish"}</button>
    </div>
    <p role="status">{status}</p>
  </dialog>;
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
  const [controlSide, setControlSide] = useState<"LEFT" | "RIGHT">(searchParams.get("side")==="LEFT"?"LEFT":"RIGHT");
  const [mechanismCode, setMechanismCode] = useState(searchParams.get("mechanism") ?? "");
  const [mountTypeCode, setMountTypeCode] = useState(searchParams.get("mount") ?? "");
  const [sashes, setSashes] = useState<SashInput[]>([
    { sashIndex: 1, widthCm: 120, heightCm: 150 },
  ]);
  const previewSashes = useMemo(() => sashes.map((sash) => ({
    ...sash,
    widthCm: Math.max(1, sash.widthCm || 1),
    heightCm: Math.max(1, sash.heightCm || 1),
  })), [sashes]);
  const [stripePhase, setStripePhase] = useState(percent(searchParams.get("phase"),35));
  const [position, setPosition] = useState(percent(searchParams.get("open"),0));
  const [upperDrop, setUpperDrop] = useState(() =>
    Math.min(percent(searchParams.get("drop"), 0), 100 - percent(searchParams.get("open"), 0)));
  const [previewColor, setPreviewColor] = useState(swatch(searchParams.get("color")));
  const [frame,setFrame] = useState(swatch(searchParams.get("frame"),"#443a31"));
  const [light,setLight] = useState(percent(searchParams.get("light"),-1));
  const view = searchParams.get("view");
  const [preview, setPreview] = useState<PreviewMode>(view==="top" || view==="front" ? view : "three");
  const [direction,setDirection] = useState(0);
  const [shared,setShared]=useState("");
  const summary=useRef<HTMLDialogElement>(null);
  const ru=locale==="ru";
  useEffect(()=>{
    if (!direction) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPosition(direction===1?100:0);
      setDirection(0);
      return;
    }
    const from=position;
    const start=performance.now();
    let frameId=0;
    const move=(now:number)=>{
      const next=Math.round(Math.min(100,Math.max(0,from+direction*(now-start)/28)));
      setPosition(next);
      if(next===(direction===1?100:0)) setDirection(0);
      else frameId=requestAnimationFrame(move);
    };
    frameId=requestAnimationFrame(move);
    return ()=>cancelAnimationFrame(frameId);
  },[direction]);
  const sizesParam=searchParams.get("sizes");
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
        const sizes=linkedSizes(sizesParam,initialProduct?.pricingRuleType==="COMMON_RAIL");
        if(sizes) setSashes(sizes);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [initialFabricId, initialProductId,sizesParam]);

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
  const lightPreview = light>=0 ? light : visual.shape.includes("sheer") ? 55 : 0;
  const selectedMechanism = (mechanisms.find(({ option }) => option.code === mechanismCode) ?? mechanisms.find(({ isDefault }) => isDefault) ?? mechanisms[0])?.option;
  const adjustablePlisse = visual.shape === "pleated" && selectedMechanism?.code === "mech_plisse_handle";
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
  function shareConfiguration() {
    if(!currentProduct || !dimensionsValid) return;
    const url=new URL("/configurator",window.location.origin);
    url.search=new URLSearchParams({
      product:currentProduct.id, fabric:currentFabric?.id ?? "", view:preview==="three"?"3d":preview,
      sizes:sashes.map(s=>s.widthCm+"x"+s.heightCm).join(","),
      mechanism:selectedMechanism?.code ?? "",mount:selectedMount?.code ?? "",side:activeSide,
      phase:String(stripePhase),open:String(position),color:previewColor,frame,light:String(lightPreview)
    }).toString();
    if (adjustablePlisse) url.searchParams.set("drop", String(upperDrop));
    setShared(url.href);
  }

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
    <div className="configurator mx-auto px-4 py-8 sm:px-6">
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

      <div className="config-layout">
        {/* Preview and estimate */}
        <div className="min-w-0">
          <div className="sticky top-24 space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1" aria-label={locale === "ru" ? "Режим просмотра" : "Ko‘rish rejimi"}>
              {([["front", "2D"], ["top", locale === "ru" ? "Схема сверху" : "Yuqoridan sxema"], ["three", "3D"]] as const).map(([mode, label]) => (
                <button key={mode} type="button" aria-pressed={mode === preview} onClick={() => {setDirection(0);setPreview(mode);}}
                  className="rounded-lg px-2 py-2 text-sm font-semibold aria-pressed:bg-slate-900 aria-pressed:text-white">{label}</button>
              ))}
            </div>
            <div className="blind-stage" data-view={preview}>
            {preview === "front" && <WindowPreview2D
              sashes={previewSashes}
              colorHex={materialColor}
              controlSide={activeSide}
              showControl={!!sideOption && !adjustablePlisse}
              visual={visual}
              locale={locale}
              position={position}
              upperDrop={adjustablePlisse ? upperDrop : undefined}
              textureUrl={currentFabric?.textureUrl}
              stripePhasePercent={stripePhase}
            />}
            {preview === "top" && <WindowTopView locale={locale} mounting={selectedMount?.code} mountingLabel={mountingLabel} depth={boxDepth} projection={projection}
              sashes={previewSashes} visual={visual} position={position}
              profileUrl={currentProduct?.mediaAssets?.find(({ assetType }) => assetType === "PROFILE_SCHEMA")?.url} />}
            {preview === "three" && <WindowPreview3D sashes={previewSashes} color={materialColor} visual={visual}
              phase={stripePhase} position={position} mounting={selectedMount?.code} depthMm={boxDepth} side={sideOption && selectedMechanism?.code!=="mech_motorized_remote" ? activeSide : undefined} locale={locale}
              upperDrop={adjustablePlisse ? upperDrop : undefined}
              modelUrl={adjustablePlisse ? undefined : currentProduct?.mediaAssets?.find(({ assetType }) => assetType === "MODEL_3D")?.url}
              frame={frame} transparency={lightPreview}
              textureUrl={currentFabric?.textureUrl} onFallback={() => setPreview("front")}>
              {!adjustablePlisse && <div className="motor">
                <output>{tilts ? Math.round(position*.9)+"°" : position+"%"}</output>
                {([[1,ChevronUp,ru?"Открыть":"Ochish"],[0,Square,ru?"Стоп":"To‘xtatish"],[-1,ChevronDown,ru?"Закрыть":"Yopish"]] as const).map(([dir,Icon,title])=>{
                  return <button key={dir} aria-label={title} title={title} aria-pressed={direction===dir}
                    onClick={()=>setDirection(dir)}><Icon size={18}/></button>;
                })}
              </div>}
            </WindowPreview3D>}
            </div>

            {adjustablePlisse && preview !== "top" && (
              <fieldset className="rounded-xl border border-slate-200 bg-white px-4 pb-4">
                <legend className="px-2 text-sm font-semibold">{ru ? "Ручная регулировка плиссе" : "Plisseni qo‘lda sozlash"}</legend>
                <label className="mt-2 block text-sm">
                  {ru ? "Опустить верхнюю планку" : "Yuqori profilni tushirish"} · <output>{upperDrop}%</output>
                  <input aria-label={ru ? "Верхняя планка" : "Yuqori profil"} type="range" min={0} max={100} value={upperDrop}
                    onChange={event => setUpperDrop(Math.min(Number(event.target.value), 100 - position))} />
                </label>
                <label className="mt-3 block text-sm">
                  {ru ? "Поднять нижнюю планку" : "Pastki profilni ko‘tarish"} · <output>{position}%</output>
                  <input aria-label={ru ? "Нижняя планка" : "Pastki profil"} type="range" min={0} max={100} value={position}
                    onChange={event => setPosition(Math.min(Number(event.target.value), 100 - upperDrop))} />
                </label>
              </fieldset>
            )}
            {!adjustablePlisse && (preview !== "top" || tilts) && (
              <label className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium">
                <span>{tilts ? (locale === "ru" ? "Поворот ламелей" : "Lamellarni burish") : (locale === "ru" ? "Подъём полотна" : "Matoni ko‘tarish")} · {tilts ? `${Math.round(position * 0.9)}°` : `${position}%`}</span>
                <input type="range" min={0} max={100} value={position}
                  onChange={(event) => {setDirection(0);setPosition(Number(event.target.value));}} className="mt-2 block w-full accent-amber-500" />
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
        <div className="settings min-w-0">
          <div className="config-actions">
            <button onClick={shareConfiguration} disabled={!dimensionsValid}><Share2 size={16}/>{ru?"Поделиться":"Ulashish"}</button>
            <button onClick={()=>summary.current?.showModal()}>{ru?"Сводка":"Tafsilotlar"}</button>
          </div>
          {calc && <div className="flex items-center justify-between gap-2">
            <span>{ru?"Предварительно":"Dastlabki"}</span>
            <b className="text-xl text-amber-500 tabular-nums">{formatUzs(calc.totalUzs)} UZS</b>
          </div>}
          {shared && <ShareLink url={shared} ru={ru} close={()=>setShared("")}/>}
          <dialog className="config-summary" ref={summary}>
            <button className="float-right p-2" onClick={()=>summary.current?.close()}>{ru?"Закрыть":"Yopish"} ×</button>
            <h2>{ru?"Ваша конфигурация":"Sizning tanlovingiz"}</h2>
            <p>{windowLabel} · {ru?currentProduct?.nameRu:currentProduct?.nameUz}</p>
            <p>{ru?currentFabric?.nameRu:currentFabric?.nameUz}</p>
            <p>{[mountingLabel,ru?selectedMechanism?.nameRu:selectedMechanism?.nameUz,ru?sideOption?.nameRu:sideOption?.nameUz].filter(Boolean).join(" · ")}</p>
            <p>{sashes.map(s=>s.widthCm+" × "+s.heightCm).join(" / ")} {ru?"см":"sm"}</p>
            {calc ? <><WindowPriceBreakdown {...calc} locale={locale} perSash={calc.ruleType!=="COMMON_RAIL"}/>
              <b>{formatUzs(calc.totalUzs)} UZS</b></> : <p>{dimensionsValid?(ru?"Цена по запросу":"Narx so‘rov bo‘yicha"):(ru?"Проверьте размеры":"O‘lchamlarni tekshiring")}</p>}
          </dialog>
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
                setDirection(0);
                setLight(-1);
                setPreviewColor("");
                setPosition(0);
                setUpperDrop(0);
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
                    <input type="range" aria-label={(ru?"Ширина ":"Kenglik ")+(idx+1)} min={currentProduct?.minWidthCm} max={currentProduct?.maxWidthCm}
                      value={sash.widthCm} onChange={e=>handleUpdateSash(idx,"widthCm",Number(e.target.value))}/>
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
                    <input type="range" aria-label={(ru?"Высота ":"Balandlik ")+(idx+1)} min={currentProduct?.minHeightCm} max={currentProduct?.maxHeightCm}
                      value={sash.heightCm} onChange={e=>handleUpdateSash(idx,"heightCm",Number(e.target.value))}/>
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

          <details className="studio-settings" open>
            <summary>{ru?"Профиль и свет · 3D":"Profil va yorug‘lik · 3D"}</summary>
            <div className="flex gap-3">
              {["#443a31","#d9cdb7","#a47b4c","#252525"].map((hex,i)=>
                <button key={hex} className="size-10 border border-slate-400 aria-pressed:ring-2 aria-pressed:ring-amber-400"
                  aria-label={(ru?["Кофе","Шампань","Бронза","Чёрный"]:["Qahva","Shampan","Bronza","Qora"])[i]}
                  aria-pressed={frame===hex} style={{backgroundColor:hex}} onClick={()=>{setFrame(hex);setPreview("three");}}/>)}
            </div>
            <label className="mt-4 block">{ru?"Прозрачность ткани":"Mato shaffofligi"} · {lightPreview}%
              <input type="range" min={0} max={100} value={lightPreview} onChange={e=>{setLight(Number(e.target.value));setPreview("three");}}/>
            </label>
            <p className="text-sm text-slate-500">{ru?"Визуальная примерка. Оттенки и прозрачность уточняются по образцу и не входят в расчёт.":"Vizual sinov. Rang va shaffoflik namuna bo‘yicha aniqlanadi, hisobga kirmaydi."}</p>
          </details>
          <details className="studio-settings">
            <summary>{ru?"Как снять размеры?":"O‘lcham qanday olinadi?"}</summary>
            <p>{currentProduct?.pricingRuleType==="COMMON_RAIL"
              ? (ru?"Укажите общую ширину и высоту всего изделия в сантиметрах.":"Butun mahsulot eni va balandligini santimetrda kiriting.")
              : (ru?"Измерьте ширину и высоту каждой створки в сантиметрах. Для следующей нажмите «Добавить створку».":"Har bir tabaqani santimetrda alohida o‘lchang va qo‘shing.")}</p>
            <p>{ru?"Перед изготовлением размеры проверит замерщик.":"Ishlab chiqarishdan oldin o‘lchovchi tekshiradi."}</p>
          </details>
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
