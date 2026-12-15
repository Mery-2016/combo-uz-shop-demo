import type { Metadata } from "next";
import "./globals.css";
import "@fontsource-variable/montserrat";
import "./studio.css";
import { AppProvider } from "@/components/AppProvider";
import { ShopShell } from "@/components/ShopShell";

export const metadata: Metadata = {
  title: "COMBO.UZ — Жалюзи и рулонные шторы на заказ",
  description:
    "Онлайн-конфигуратор и магазин жалюзи COMBO.UZ в Ташкенте и Узбекистане. Расчёт в сумах (UZS), 2D-просмотр, вызов замерщика.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <AppProvider>
          <ShopShell>{children}</ShopShell>
        </AppProvider>
      </body>
    </html>
  );
}
