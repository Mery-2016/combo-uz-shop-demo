import type { Locale } from "@/lib/i18n";
import type { SashInput } from "@/lib/calculator";
import { mountingPlane, verticalSlatCount, type BlindVisual } from "@/lib/blind-visual";

export function WindowTopView({ sashes, visual, position, mounting, mountingLabel, depth, projection, locale, profileUrl }: {
  sashes: SashInput[]; visual: BlindVisual; position: number;
  mounting?: string; mountingLabel?: string; depth?: number | null; projection?: number | null; locale: Locale; profileUrl?: string;
}) {
  const ru = locale === "ru";
  const plane = mountingPlane(mounting);
  const widthCm = sashes.reduce((sum, sash) => sum + sash.widthCm, 0);
  const width = Math.min(304, Math.max(145, widthCm * 1.45));
  const left = (420 - width) / 2;
  const y = { frame: 103, opening: 120, ceiling: 143, wall: 159 }[plane];
  const halfDepth = Math.min(15, Math.max(4, (depth ?? 35) / 5));
  const vertical = visual.shape === "vertical" || visual.shape === "vertical-sheer";
  const bracketY = plane === "frame" ? 96 : plane === "opening" ? 109 : 125;
  let x = left;

  return (
    <figure className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <svg viewBox="0 0 420 247" role="img" aria-label={ru ? "Схема установки сверху" : "O‘rnatishning yuqoridan sxemasi"}
        className="w-full" data-mounting-plane={plane} data-blind-shape={visual.shape}>
        <text x="210" y="35" textAnchor="middle" fill="#475569" fontSize="12">{ru ? "Сторона улицы" : "Ko‘cha tomoni"}</text>
        <path d={`M15 71H${left}V125H15 Z M${left + width} 71H405V125H${left + width} Z`} fill="#cbd5e1" stroke="#64748b" />
        <rect x={left} y="84" width={width} height="12" fill="#e0f2fe" stroke="#475569" />
        <text x="210" y="67" textAnchor="middle" fill="#475569" fontSize="12">{ru ? "Оконная рама" : "Deraza romi"}</text>
        {sashes.map(({ widthCm: sashWidth }, i) => {
          const panel = width * sashWidth / widthCm;
          const start = x;
          x += panel;
          const slats = verticalSlatCount(sashWidth);
          const angle = position * 0.9;
          const horizontalDepth = 1 + 5 * Math.sin(angle * Math.PI / 180);
          return <g key={i}>
            {i > 0 && <line x1={start} x2={start} y1={84} y2={96} stroke="#475569" strokeWidth={2} />}
            {[start + panel * 0.2, start + panel * 0.8].map((point, j) =>
              <path key={j} d={`M${point - 4} ${bracketY}h8v${y - bracketY}h-8Z`} fill="#94a3b8" stroke="#475569" strokeWidth={0.6} />)}
            <rect x={start + 2} y={y - halfDepth} width={Math.max(1, panel - 4)} height={halfDepth * 2}
              rx={visual.hardware === "exposed" ? 6 : 2} fill="#334155" opacity={vertical ? 0.32 : 0.86} />
            {vertical ? Array.from({ length: slats }, (_, j) => {
              const cx = start + panel * (j + 0.5) / slats;
              return <line key={j} x1={cx - panel / slats * 0.42} x2={cx + panel / slats * 0.42}
                y1={y} y2={y} transform={`rotate(${angle} ${cx} ${y})`} stroke={visual.shape === "vertical-sheer" ? "#075985" : "#92400e"}
                strokeOpacity={visual.shape === "vertical-sheer" ? 0.65 : 1} strokeWidth={2.5} strokeLinecap="round" />;
            }) : visual.shape === "horizontal" ? <rect x={start + 3} y={y - horizontalDepth / 2} width={Math.max(1, panel - 6)}
              height={horizontalDepth} rx={0.5} fill="#cbd5e1" /> : visual.shape === "double" ? <>
              <line x1={start + 5} x2={start + panel - 5} y1={y - 3} y2={y - 3} stroke="#bae6fd" strokeWidth={2} />
              <line x1={start + 5} x2={start + panel - 5} y1={y + 4} y2={y + 4} stroke="#fbbf24" strokeWidth={2} />
            </> : visual.shape === "pleated" ? <path d={`M${start + 5} ${y} l${Math.max(1, panel - 10)} 0`} stroke="#fbbf24" strokeWidth={3} strokeDasharray="4 2" />
              : <line x1={start + 4} x2={start + panel - 4} y1={y + 1} y2={y + 1} stroke={visual.shape === "sheer" ? "#bae6fd" : "#fbbf24"}
                strokeDasharray={visual.shape === "sheer" ? "4 2" : undefined} strokeWidth={2} />}
          </g>;
        })}
        <path d={`M${left} 185v14 m${width} -14v14 M${left} 192h${width}`} stroke="#475569" />
        <text x="210" y="217" textAnchor="middle" fill="#334155" fontSize="13">{widthCm} {ru ? "см" : "sm"}</text>
        <text x="210" y="238" textAnchor="middle" fill="#475569" fontSize="12">{ru ? "Сторона комнаты" : "Xona tomoni"}</text>
      </svg>
      <figcaption className="grid gap-1 text-sm text-slate-700">
        {mountingLabel && <span>{mountingLabel}</span>}
        <span>{ru ? "Глубина профиля" : "Profil chuqurligi"} · {depth != null ? `${depth} ${ru ? "мм" : "mm"}` : (ru ? "уточняется" : "aniqlashtiriladi")}</span>
        <span>{ru ? "Выступ от стены или рамы" : "Devor yoki romdan chiqishi"} · {projection != null ? `${projection} ${ru ? "мм" : "mm"}` : (ru ? "уточняется" : "aniqlashtiriladi")}</span>
        <span className="text-xs text-slate-500">{ru ? "Схематичный вид. Монтажные размеры проверяются при замере." : "Sxematik ko‘rinish. Montaj o‘lchamlari o‘lchovda tekshiriladi."}</span>
        {profileUrl?.startsWith("/api/media/") && <a className="underline" href={profileUrl}>{ru ? "Открыть чертёж профиля" : "Profil chizmasini ochish"}</a>}
      </figcaption>
    </figure>
  );
}
