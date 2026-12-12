"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useApp } from "@/components/AppProvider";

export default function BuyerLogin() {
  const { locale, refreshUser } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const ru = locale === "ru";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password"), buyerOnly: true }),
      });
      if (!response.ok) throw new Error("Login failed");
      await refreshUser();
      router.replace("/orders");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <section className="mx-auto max-w-md px-4 py-8">
    <h1 className="text-2xl font-bold">{ru ? "Вход покупателя" : "Xaridor kirishi"}</h1>
    <form onSubmit={submit} className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <label className="block text-sm">Email<input className="mt-1 w-full rounded-lg border border-slate-300 p-2" name="email" type="email" autoComplete="username" required /></label>
      <label className="block text-sm">{ru ? "Пароль" : "Parol"}<input className="mt-1 w-full rounded-lg border border-slate-300 p-2" name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="text-sm text-red-700">{ru ? "Проверьте данные тестового покупателя." : "Sinov xaridori ma’lumotlarini tekshiring."}</p>}
      <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{ru ? "Войти" : "Kirish"}</button>
      <Link href="/orders" className="ml-3 text-sm underline">{ru ? "Продолжить как гость" : "Mehmon sifatida davom etish"}</Link>
    </form>
  </section>;
}
