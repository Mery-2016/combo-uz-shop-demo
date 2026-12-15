"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { ClipboardList, LayoutGrid, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { useApp } from "./AppProvider";

interface TelegramApp {
  ready(): void;
  expand(): void;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
}

export function ShopShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { locale, setLocale, windows } = useApp();
  const ru = locale === "ru";
  const home = path === "/mini";
  const [entered, setEntered] = useState(false);
  const [telegramLaunch, setTelegramLaunch] = useState(false);
  const [app, setApp] = useState<TelegramApp>();
  const mini = home || (entered && /^\/(configurator|cart|measure|orders|checkout|account|info)(\/|$)/.test(path));

  useEffect(() => {
    if (home) {
      setEntered(true);
      setTelegramLaunch(new URLSearchParams(location.hash.slice(1)).has("tgWebAppVersion"));
    } else if (!mini) setEntered(false);
  }, [home, mini]);

  useEffect(() => {
    if (!app) return;
    const back = () => router.back();
    if (mini && !home) {
      app.BackButton.onClick(back);
      app.BackButton.show();
    }
    return () => {
      app.BackButton.offClick(back);
      app.BackButton.hide();
    };
  }, [app, mini, home, router]);

  if (!mini) return <><Header /><main className="flex-1">{children}</main><Footer /></>;
  const tabs = [
    { href: "/mini", label: ru ? "Модели" : "Modellar", icon: LayoutGrid },
    { href: "/configurator", label: ru ? "Расчёт" : "Hisob", icon: SlidersHorizontal },
    { href: "/cart", label: (ru ? "Корзина" : "Savat") + (windows.length ? " · " + windows.length : ""), icon: ShoppingBag },
    { href: "/orders", label: ru ? "Заказы" : "Buyurtmalar", icon: ClipboardList },
  ];
  return <div className="mx-auto min-h-dvh w-full max-w-xl bg-white pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
    {telegramLaunch && <Script src="https://telegram.org/js/telegram-web-app.js" onReady={() => {
      const client = (window as Window & { Telegram?: { WebApp?: TelegramApp } }).Telegram?.WebApp;
      client?.ready();
      client?.expand();
      setApp(client);
    }} />}
    <header className="flex items-center justify-between px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <Link href="/mini" className="font-black tracking-tight">COMBO.UZ <span className="text-xs font-medium text-slate-500">Mini · Demo</span></Link>
      <button className="min-h-11 min-w-11 font-bold" onClick={() => setLocale(ru ? "uz-Latn" : "ru")}>{ru ? "UZ" : "RU"}</button>
    </header>
    <main className="mini-content">{children}</main>
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto grid max-w-xl grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
      {tabs.map(({ href, label, icon: Icon }) => <Link key={href} href={href}
        aria-current={path === href ? "page" : undefined}
        className="flex flex-col items-center gap-1 py-3 text-xs font-medium text-slate-500 aria-current:bg-amber-50 aria-current:text-amber-900">
        <Icon size={21} />{label}
      </Link>)}
    </nav>
  </div>;
}
