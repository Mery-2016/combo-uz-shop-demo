"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "./AppProvider";

export function Footer() {
  const { t, locale } = useApp();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="text-sm font-bold text-slate-900">{t.brand}</div>
          <p className="mt-1 text-xs text-slate-500">
            {locale === "ru"
              ? "Ташкент и регионы Узбекистана · Расчёт в сумах (UZS)"
              : "Toshkent va O‘zbekiston hududlari · Hisob-kitob so‘mda (UZS)"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
          <Link href="/mini" className="hover:text-slate-900">Telegram Mini App</Link>
          <Link href="/catalog" className="hover:text-slate-900">
            {t.nav.catalog}
          </Link>
          <Link href="/configurator" className="hover:text-slate-900">
            {t.nav.configurator}
          </Link>
          <Link href="/measure" className="hover:text-slate-900">
            {t.nav.measure}
          </Link>
          <Link href="/info/terms" className="hover:text-slate-900">
            {t.nav.terms}
          </Link>
          <Link href="/info/contacts" className="hover:text-slate-900">
            {t.nav.contacts}
          </Link>
        </div>
      </div>
    </footer>
  );
}
