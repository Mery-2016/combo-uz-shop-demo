"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Ruler, Sliders } from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface CategoryItem {
  id: string;
  slug: string;
  nameRu: string;
  nameUz: string;
  descriptionRu?: string | null;
  descriptionUz?: string | null;
}

export default function HomePage() {
  const { locale, t } = useApp();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/catalog?view=cards")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero */}
      <section className="rounded-3xl bg-slate-900 px-6 py-10 text-white shadow-xl sm:px-12 sm:py-16">
        <p className="text-sm font-medium text-amber-300">{locale === "ru"
          ? "Демонстрационный магазин. Используйте только тестовые данные."
          : "Namoyish do‘koni. Faqat sinov ma’lumotlaridan foydalaning."}</p>

        <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
          {t.home.heroTitle}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
          {t.home.heroSubtitle}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/configurator"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            <Sliders className="h-4 w-4" />
            <span>{t.home.ctaConfigure}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/measure"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <Ruler className="h-4 w-4" />
            <span>{t.home.ctaMeasure}</span>
          </Link>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <span>{t.home.ctaCatalog}</span>
          </Link>
        </div>
      </section>

      {/* Tashkent measurement terms */}
      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
          <div className="flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold">{t.home.tashkentBoxTitle}</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-emerald-800">
            {t.home.tashkentBoxText}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            {locale === "ru" ? "Регионы Узбекистана" : "O‘zbekiston hududlari"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {t.home.regionsBoxText}
          </p>
        </div>
      </section>

      {/* 12 Categories */}
      <section className="mt-12">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            {t.home.categoriesTitle}
          </h2>
          <Link
            href="/catalog"
            className="text-sm font-semibold text-amber-600 hover:text-amber-700"
          >
            {t.home.ctaCatalog} →
          </Link>
        </div>

        {loading ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/catalog?category=${encodeURIComponent(cat.slug)}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-amber-400 hover:shadow-md"
              >
                <div className="text-base font-bold text-slate-900 group-hover:text-amber-700">
                  {locale === "ru" ? cat.nameRu : cat.nameUz}
                </div>
                {(locale === "ru" ? cat.descriptionRu : cat.descriptionUz) && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                    {locale === "ru" ? cat.descriptionRu : cat.descriptionUz}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
