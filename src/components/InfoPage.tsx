"use client";

import { useApp } from "./AppProvider";

export function InfoPage({ content }: { content: { titleRu: string; titleUz: string; bodyRu: string; bodyUz: string } }) {
  const { locale } = useApp();
  const ru = locale === "ru";
  return <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <img src="/studio/r2.webp" className="mb-8 aspect-[3/1] w-full object-cover" alt=""/>
    <h1 className="text-2xl font-bold">{ru ? content.titleRu : content.titleUz}</h1>
    <div className="mt-5 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">{ru ? content.bodyRu : content.bodyUz}</div>
  </section>;
}
