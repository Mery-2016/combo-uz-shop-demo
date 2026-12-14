"use client";

import Link from "next/link";
import { useState } from "react";
import type { Prisma } from "@prisma/client";
import { useApp } from "@/components/AppProvider";
import { fabricRate, formatUzs } from "@/lib/calculator";
import { WindowPreview2D } from "@/components/WindowPreview2D";

type CatalogProduct = Prisma.ProductGetPayload<{ include: {
  category: true;
  productFabrics: { include: { fabric: true } };
  optionCompatibility: { include: { option: true } };
  mediaAssets: { select: { id: true; url: true } };
} }>;

export function ProductDetails({ product, initialFabric }: { product: CatalogProduct; initialFabric?: string }) {
  const { locale, t } = useApp();
  const ru = locale === "ru";
  const [selection, setSelection] = useState(initialFabric ?? "");
  const choice = product.productFabrics.find(({ fabric }) => fabric.id === selection) ?? product.productFabrics[0];
  const fabric = choice?.fabric;
  const model = ru ? product.nameRu : product.nameUz;
  const query = new URLSearchParams({ product: product.id, ...(fabric ? { fabric: fabric.id } : {}) });
  const shade = fabric && ({
    TULLE: ru ? "Прозрачная" : "Shaffof",
    DIMOUT: ru ? "Полузатемнение" : "Yarim qoraytirish",
    BLACKOUT: ru ? "Полное затемнение" : "To‘liq qoraytirish",
    DAY_NIGHT: ru ? "День и Ночь" : "Kun va Tun",
  })[fabric.dimoutLevel ?? "TULLE"];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href={`/catalog?category=${product.category.slug}`} className="text-sm underline">{ru ? product.category.nameRu : product.category.nameUz}</Link>
      <div className="mt-4 grid items-start gap-8 md:grid-cols-2">
        <div className="space-y-4">
          {product.mediaAssets.length ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4" aria-label={ru ? "Фотографии" : "Rasmlar"}>
              {product.mediaAssets.map(({ id, url }) => <img key={id} src={url} alt={model} className="max-h-96 w-full rounded-lg object-contain" referrerPolicy="no-referrer" />)}
            </div>
          ) : (
            <WindowPreview2D sashes={[{ sashIndex: 1, widthCm: 120, heightCm: 150 }]} colorHex={fabric?.colorHex ?? "#cbd5e1"}
              controlSide="RIGHT" isDayNight={Boolean(fabric?.stripePatternJson)} textureUrl={fabric?.textureUrl} />
          )}
        </div>
        <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-bold">{model}</h1>
            <p className="mt-2 text-sm text-slate-600">{ru ? product.descriptionRu : product.descriptionUz}</p>
          </div>
          {fabric && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap gap-2">
                {product.productFabrics.map(({ fabric: sample }) => (
                  <button key={sample.id} type="button" title={ru ? sample.nameRu : sample.nameUz} aria-label={ru ? sample.nameRu : sample.nameUz}
                    aria-pressed={sample.id === fabric.id} onClick={() => setSelection(sample.id)}
                    className="h-10 w-10 rounded-lg border border-slate-300 aria-pressed:ring-2 aria-pressed:ring-slate-700 aria-pressed:ring-offset-2"
                    style={{ backgroundColor: sample.colorHex }} />
                ))}
              </div>
              <p className="font-semibold">{ru ? fabric.nameRu : fabric.nameUz}</p>
              <p className="text-sm text-slate-600">{fabric.collection}{!fabric.retailSource && ` · ${fabric.sku}`}{fabric.dimoutLevel && ` · ${shade}`}</p>
              {(fabric.isDemo || (product.isDemo && !fabric.retailSource)) && <p className="text-sm font-semibold text-amber-800">{t.catalog.demoBadge}</p>}
              <p className="text-lg font-bold">
                {fabric.plisseUpToHalfUzs != null
                  ? `${ru ? "от" : "dan"} ${formatUzs(fabric.plisseUpToHalfUzs)} UZS / ${ru ? "створка" : "tabaqa"}`
                  : `${formatUzs(fabricRate(product.slug, fabric, choice.overridePricePerSqmUzs))} UZS${fabric.retailSource ? "" : "/m²"}`}
              </p>
              {fabric.retailSource && <p className="text-xs text-slate-600">{ru ? "Цена из прайса. Итог подтверждает менеджер." : "Narx praysdan olingan. Yakuniy summani menejer tasdiqlaydi."}</p>}
            </div>
          )}
          <dl className="space-y-2 text-sm">
            <div><dt className="font-semibold">{ru ? "Допустимые размеры, см" : "Ruxsat etilgan o‘lchamlar, sm"}</dt>
              <dd>{product.minWidthCm}–{product.maxWidthCm} × {product.minHeightCm}–{product.maxHeightCm}</dd></div>
            <div><dt className="font-semibold">{ru ? "Совместимые механизмы и крепления" : "Mos mexanizmlar va mahkamlagichlar"}</dt>
              <dd>{product.optionCompatibility.map(({ option }) => ru ? option.nameRu : option.nameUz).join(" · ")}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-3">
            {fabric && <Link href={`/configurator?${query}`} className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">{t.catalog.configureBtn}</Link>}
            <Link href={`/measure?${query}`} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold">{t.catalog.measureNoSizeBtn}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
