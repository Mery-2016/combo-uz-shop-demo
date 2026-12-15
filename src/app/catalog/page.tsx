"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Ruler, Sliders } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { CatalogCard, CatalogPreviewModel } from "@/lib/catalog-query";
import { photo } from "@/lib/showcase";

interface Category {
  id: string;
  slug: string;
  nameRu: string;
  nameUz: string;
}

function CatalogContent() {
  const { locale, t } = useApp();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "";

  const [categories, setCategories] = useState<Category[]>([]);
  const [fabrics, setFabrics] = useState<CatalogCard[]>([]);
  const [previewModels, setPreviewModels] = useState<CatalogPreviewModel[]>([]);
  const [category, setCategory] = useState(initialCategory);
  const [color, setColor] = useState("");
  const [dimout, setDimout] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    const params = new URLSearchParams({ view: "cards", page: String(page) });
    if (category) params.set("category", category);
    if (color) params.set("color", color);
    if (dimout) params.set("dimout", dimout);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (search.trim()) params.set("q", search.trim());

    const request = new AbortController();
    fetch(`/api/catalog?${params.toString()}`, { signal: request.signal })
      .then((r) => {
        if (!r.ok) throw new Error("Catalog unavailable");
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data.categories)) setCategories(data.categories);
        setFabrics(data.cards);
        setPreviewModels(data.previewModels);
        setHasNext(data.hasNext);
      })
      .catch(() => { if (!request.signal.aborted) setError(true); })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [category, color, dimout, maxPrice, search, page]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {t.catalog.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.catalog.subtitle}</p>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="catalog-Type" className="block text-xs font-semibold text-slate-600">
            {t.catalog.filterType}
          </label>
          <select
            id="catalog-Type"
            value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">{t.catalog.all}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {locale === "ru" ? c.nameRu : c.nameUz}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="catalog-Color" className="block text-xs font-semibold text-slate-600">
            {t.catalog.filterColor}
          </label>
          <select
            id="catalog-Color"
            value={color}
              onChange={(e) => { setColor(e.target.value); setPage(1); }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">{t.catalog.all}</option>
            <option value="white">White / Белый</option>
            <option value="beige">Beige / Бежевый</option>
            <option value="grey">Grey / Серый</option>
            <option value="brown">Brown / Коричневый</option>
            <option value="dark">Dark / Тёмный</option>
          </select>
        </div>

        <div>
          <label htmlFor="catalog-Dimout" className="block text-xs font-semibold text-slate-600">
            {t.catalog.filterDimout}
          </label>
          <select
            id="catalog-Dimout"
            value={dimout}
              onChange={(e) => { setDimout(e.target.value); setPage(1); }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">{t.catalog.all}</option>
            <option value="DAY_NIGHT">Day & Night</option>
            <option value="DIMOUT">Dimout</option>
            <option value="BLACKOUT">Blackout</option>
            <option value="TULLE">Sheer / Тюль</option>
          </select>
        </div>

        <div>
          <label htmlFor="catalog-MaxPrice" className="block text-xs font-semibold text-slate-600">
            {t.catalog.filterMaxPrice}
          </label>
          <input
            id="catalog-MaxPrice"
            type="number"
            min={0}
            step={10000}
            value={maxPrice}
            onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
            placeholder="250000"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <label className="mt-4 block text-sm font-medium">
        {locale === "ru" ? "Поиск по коллекции или артикулу" : "Kolleksiya yoki artikul bo‘yicha qidiruv"}
        <input id="search" type="search" maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="mt-1 block w-full max-w-lg rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </label>
      {/* Fabrics grid */}
      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <p className="mt-8 text-center text-sm text-red-700" role="alert">{locale === "ru" ? "Не удалось загрузить каталог." : "Katalog yuklanmadi."}</p>
      ) : previewModels.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {previewModels.map((model) => (
            <article key={model.id} className="collection-entry rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <img className="mb-5 aspect-video w-full object-cover" src={photo(category)} alt="" />
              <h2 className="font-bold"><Link href={`/catalog/${category}/${model.slug}`} className="hover:underline">
                {locale === "ru" ? model.nameRu : model.nameUz}
              </Link></h2>
              <p className="mt-2 text-sm text-slate-600">{locale === "ru" ? "Цена по запросу" : "Narx so‘rov bo‘yicha"}</p>
              <Link href={`/configurator?product=${model.id}`} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
                <Sliders size={16} aria-hidden="true" />{locale === "ru" ? "Посмотреть в конфигураторе" : "Konfiguratorda ko‘rish"}
              </Link>
            </article>
          ))}
        </div>
      ) : fabrics.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.catalog.empty}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fabrics.map((f) => {
            const selection = new URLSearchParams({ fabric: f.id, product: f.productId });
            return (
            <div
              key={`${f.productId}-${f.id}`}
              className="collection-entry flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <Link href={`/catalog/${f.categorySlug}/${f.productSlug}?fabric=${f.id}`} className="-mx-5 -mt-5 mb-5 block overflow-hidden" aria-label={locale === "ru" ? f.nameRu : f.nameUz}>
                  <img loading="lazy" className="studio-image aspect-[1.65] w-full object-cover" src={f.textureUrl?.startsWith("/api/media/") ? f.textureUrl : photo(f.categorySlug)} alt=""/>
                </Link>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 shadow-inner"
                      style={{ backgroundColor: f.colorHex }}
                    />
                    <div>
                      <Link href={`/catalog/${f.categorySlug}/${f.productSlug}?fabric=${f.id}`} className="font-bold text-slate-900 hover:underline">
                        {locale === "ru" ? f.nameRu : f.nameUz}
                      </Link>
                      <p className="text-xs text-slate-600">{locale === "ru" ? f.productNameRu : f.productNameUz}</p>
                      <p className="text-xs text-slate-500">
                        {t.catalog.collectionLabel}: {f.collection}
                        {f.sku && <> · {t.catalog.skuLabel}: {f.sku}</>}
                      </p>
                    </div>
                  </div>
                  {f.isDemo && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      {t.catalog.demoBadge}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-xs text-slate-500">
                    {t.catalog.priceFrom}
                  </span>
                  <span className="text-xl font-bold text-slate-900 tabular-nums">
                    {f.pricePerSqmUzs.toLocaleString("ru-RU")}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    {f.pricePerSash ? (locale === "ru" ? "UZS/створка" : "UZS/tabaqa") : t.catalog.perSqm}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={`/configurator?${selection}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>{t.catalog.configureBtn}</span>
                </Link>
                <Link
                  href={`/measure?${selection}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>{t.catalog.measureNoSizeBtn}</span>
                </Link>
              </div>
            </div>
            );
          })}
        </div>
      )}
      {!loading && !error && (page > 1 || hasNext) && (
        <nav aria-label={locale === "ru" ? "Страницы каталога" : "Katalog sahifalari"} className="mt-6 flex items-center justify-center gap-4">
          <button type="button" className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40" disabled={page === 1} onClick={() => setPage(page - 1)}>
            {locale === "ru" ? "Назад" : "Orqaga"}
          </button>
          <span className="text-sm">{page}</span>
          <button type="button" className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40" disabled={!hasNext} onClick={() => setPage(page + 1)}>
            {locale === "ru" ? "Далее" : "Keyingi"}
          </button>
        </nav>
      )}
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <CatalogContent />
    </Suspense>
  );
}
