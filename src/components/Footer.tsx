"use client";

import Link from "next/link";
import { useApp } from "./AppProvider";

export function Footer() {
  const { t, locale } = useApp();
  const ru = locale === "ru";
  return <footer className="foot"><div className="wrap">
    <div><Link className="wordmark" href="/"><i/>COMBO.UZ</Link>
      <p>{ru ? "Ташкент и регионы Узбекистана" : "Toshkent va O‘zbekiston hududlari"}</p>
      <p>{ru ? "Демомагазин · Цены в UZS" : "Demo do‘kon · Narxlar UZS da"}</p></div>
    <div><b>{t.nav.catalog}</b>
      <Link href="/catalog?category=day-night">{ru ? "День и ночь" : "Kun va tun"}</Link>
      <Link href="/catalog?category=rollo">Rollo</Link>
      <Link href="/catalog?category=plisse">Plisse</Link>
      <Link href="/catalog">{ru ? "Все модели" : "Barcha modellar"}</Link></div>
    <div><b>{ru ? "Покупателям" : "Xaridorlarga"}</b>
      <Link href="/configurator">{t.nav.configurator}</Link>
      <Link href="/measure">{t.nav.measure}</Link>
      <Link href="/orders">{t.nav.orders}</Link>
      <Link href="/cart">{t.nav.cart}</Link></div>
    <div><b>{ru ? "Информация" : "Ma’lumot"}</b>
      <Link href="/info/contacts">{t.nav.contacts}</Link>
      <Link href="/info/terms">{t.nav.terms}</Link>
      <Link href="/mini">Telegram Mini App</Link>
      <Link href="/#faq">FAQ</Link></div>
  </div></footer>;
}
