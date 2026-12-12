import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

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
    <html lang="uz">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <AppProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
