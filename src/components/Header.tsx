"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, X, UserRound, Search, Globe2 } from "lucide-react";
import { useApp } from "./AppProvider";

export function Header() {
  const { locale, setLocale, t, windows, user } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const ru = locale === "ru";
  const nav = [
    ["/", t.nav.home], ["/catalog", t.nav.catalog], ["/configurator", t.nav.configurator],
    ["/measure", ru ? "Замер" : "O‘lchov"], ["/orders", t.nav.orders],
  ];
  return <header className={"mast " + (path === "/" ? "over" : "")} onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
    <div className="utility">
      <Globe2 size={14}/>
      <button aria-pressed={ru} onClick={() => setLocale("ru")}>RU</button>
      <button aria-pressed={!ru} onClick={() => setLocale("uz-Latn")}>UZ</button>
      <span>{ru ? "Демомагазин · Только тестовые данные" : "Demo do‘kon · Faqat sinov ma’lumotlari"}</span>
      <Link href="/mini">Telegram Mini App</Link>
      <Link href="/info/contacts">{t.nav.contacts}</Link>
      <Link href="/#faq">FAQ</Link>
    </div>
    <div className="mainbar" onClick={e => { if ((e.target as Element).closest("a")) setOpen(false); }}>
      <Link href="/" className="wordmark"><i/>COMBO.UZ</Link>
      <nav className={open ? "expanded" : ""}>
        {nav.map(([href,label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}
        <Link className="lg:hidden" href="/info/contacts">{t.nav.contacts}</Link>
        <Link className="lg:hidden" href="/mini">Telegram Mini App</Link>
      </nav>
      <div className="tools">
        <Link href="/catalog#search" aria-label={ru ? "Поиск" : "Qidirish"}><Search /></Link>
        <Link href={user ? "/orders" : "/account/login"} aria-label={ru ? "Кабинет" : "Kabinet"}><UserRound /></Link>
        <Link href="/cart" aria-label={t.nav.cart}><ShoppingBag />{!!windows.length && <sup>{windows.length}</sup>}</Link>
        <button className="lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      </div>
    </div>
  </header>;
}
