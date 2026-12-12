import type { Locale } from "@/lib/i18n";

export function WindowTopView({ widthCm, mounting, depth, projection, locale, profileUrl }: {
  widthCm: number; mounting?: string; depth?: number | null; projection?: number | null; locale: Locale; profileUrl?: string;
}) {
  const ru = locale === "ru";
  const recessed = mounting === "mount_opening" || mounting?.startsWith("mount_sash") || mounting === "mount_frame_screw";
  const width = Math.min(280, Math.max(110, widthCm * 1.4));
  const left = (420 - width) / 2;
  const top = recessed ? 118 : 145;
  const profile = Math.min(45, Math.max(12, (depth ?? 35) / 2));
  const millimeters = ru ? "мм" : "mm";

  return (
    <figure className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <svg viewBox="0 0 420 255" role="img" aria-label={ru ? "Схема установки сверху" : "O‘rnatishning yuqoridan sxemasi"} className="w-full">
        <text x="210" y="32" textAnchor="middle" fill="#475569" fontSize="12">{ru ? "Сторона улицы" : "Ko‘cha tomoni"}</text>
        <path d={`M15 80H${left}V125H15 Z M${left + width} 80H405V125H${left + width} Z`} fill="#cbd5e1" stroke="#64748b" />
        <rect x={left} y="91" width={width} height="11" fill="#e0f2fe" stroke="#475569" />
        <text x="210" y="72" textAnchor="middle" fill="#475569" fontSize="12">{ru ? "Оконная рама" : "Deraza romi"}</text>
        <rect x={left + 6} y={top} width={width - 12} height={profile} rx="3" fill="#b45309" />
        <line x1={left} y1="208" x2={left + width} y2="208" stroke="#475569" />
        <path d={`M${left} 201v14 m${width} -14v14`} stroke="#475569" />
        <text x="210" y="228" textAnchor="middle" fill="#334155" fontSize="13">{widthCm} {ru ? "см" : "sm"}</text>
        <text x="210" y="248" textAnchor="middle" fill="#475569" fontSize="12">{ru ? "Сторона комнаты" : "Xona tomoni"}</text>
      </svg>
      <figcaption className="grid gap-1 text-sm text-slate-700">
        <span>{ru ? "Глубина короба" : "Quti chuqurligi"} · {depth != null ? `${depth} ${millimeters}` : (ru ? "требует уточнения" : "aniqlashtiriladi")}</span>
        <span>{ru ? "Выступ от стены или рамы" : "Devor yoki romdan chiqishi"} · {projection != null ? `${projection} ${millimeters}` : (ru ? "требует уточнения" : "aniqlashtiriladi")}</span>
        <span className="text-xs text-slate-500">{ru ? "Разрез условный, размеры указаны для выбранного крепления." : "Kesim sxematik, o‘lchamlar tanlangan mahkamlagich uchun."}</span>
        {profileUrl?.startsWith("/api/media/") && <a className="underline" href={profileUrl}>{ru ? "Открыть чертёж профиля" : "Profil chizmasini ochish"}</a>}
      </figcaption>
    </figure>
  );
}
