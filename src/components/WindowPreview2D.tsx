"use client";

import { useId } from "react";
import { foldCount, verticalSlatCount, type BlindVisual } from "@/lib/blind-visual";
import type { SashInput } from "@/lib/calculator";
import type { Locale } from "@/lib/i18n";

export function WindowPreview2D({
  sashes, colorHex, controlSide, visual, locale, showControl = true,
  stripePhasePercent = 35, position = 0, textureUrl, upperDrop,
}: {
  sashes: SashInput[]; colorHex: string; controlSide: "LEFT" | "RIGHT"; visual: BlindVisual; locale: Locale;
  showControl?: boolean; stripePhasePercent?: number; position?: number; textureUrl?: string | null; upperDrop?: number;
}) {
  const id = useId();
  const texture = textureUrl?.startsWith("/api/media/") ? textureUrl : null;
  const ru = locale === "ru";
  const widthCm = sashes.reduce((sum, sash) => sum + sash.widthCm, 0);
  const heightCm = Math.max(...sashes.map((sash) => sash.heightCm), 1);
  const scale = Math.min(330 / Math.max(1, widthCm), 228 / heightCm);
  const top = 44;
  let x = (420 - widthCm * scale) / 2;
  const { shape, hardware, zebra } = visual;
  const tilt = Math.cos(position / 100 * Math.PI / 2);
  const vertical = shape === "vertical" || shape === "vertical-sheer";
  const plainFill = texture ? `url(#${id}-texture)` : colorHex;
  const fabricFill = zebra ? `url(#${id}-stripe)` : plainFill;

  return (
    <figure className="rounded-2xl border border-slate-200 bg-slate-100/70 p-3">
      <svg viewBox="0 0 420 320" className="mx-auto w-full max-w-lg" role="img"
        aria-label={ru ? "Вид жалюзи спереди" : "Jalyuzining old ko‘rinishi"} data-blind-shape={shape}>
        <defs>
          {texture && <pattern id={`${id}-texture`} width="48" height="48" patternUnits="userSpaceOnUse">
            <rect width="48" height="48" fill={colorHex} />
            <image href={texture} width="48" height="48" preserveAspectRatio="xMidYMid slice" />
          </pattern>}
          <pattern id={`${id}-stripe`} width="20" height="25" patternUnits="userSpaceOnUse"
            patternTransform={`translate(0,${stripePhasePercent * 0.14})`}>
            <rect width="20" height="25" fill={plainFill} />
            <rect y="13" width="20" height="12" fill="white" fillOpacity="0.7" />
          </pattern>
        </defs>
        {sashes.map((sash, index) => {
          const width = sash.widthCm * scale;
          const height = sash.heightCm * scale;
          const left = x;
          x += width;
          const inset = Math.min(5, width / 7);
          const panel = Math.max(1, width - 2 * inset);
          const fabricTop = top + height * (upperDrop ?? 0) / 100;
          const openHeight = height * Math.max(upperDrop === undefined ? (shape === "pleated" || shape === "roman" ? 0.1 : 0.025) : 0, 1 - (position + (upperDrop ?? 0)) / 100);
          const folds = foldCount(shape, sash.heightCm);
          const slats = verticalSlatCount(sash.widthCm);
          const railHeight = hardware === "cassette" ? 14 : hardware === "pleated" ? 5 : 9;
          const chainX = controlSide === "LEFT" ? left + inset : left + width - inset;

          return <g key={index}>
            <rect x={left} y={top} width={width} height={height} fill="#e6f0f6" stroke="#8fa6bb" strokeWidth={1.5} />
            <path d={`M${left + inset} ${top + height * 0.8}l${panel} ${-height * 0.64}`} stroke="white" strokeWidth={2} opacity={0.7} />
            {vertical ? Array.from({ length: slats }, (_, i) => {
              const pitch = panel / slats;
              const w = pitch * (0.09 + 0.88 * tilt);
              const cx = left + inset + pitch * (i + 0.5);
              return <rect key={i} x={cx - w / 2} y={top + 2} width={w} height={height - 3}
                rx={shape === "vertical-sheer" ? w / 3 : 0} fill={plainFill} fillOpacity={shape === "vertical-sheer" ? 0.55 : 0.95}
                stroke="#64748b" strokeWidth={0.45} />;
            }) : shape === "horizontal" ? Array.from({ length: folds }, (_, i) => {
              const pitch = height / folds;
              const h = pitch * (0.15 + 0.78 * tilt);
              return <rect key={i} x={left + inset} y={top + pitch * (i + 0.5) - h / 2} width={panel} height={h}
                rx={Math.min(h / 2, 2)} fill={colorHex} stroke="#64748b" strokeWidth={0.5} />;
            }) : <>
              {shape === "double" && <rect x={left + inset} y={top} width={panel} height={height} rx={1} fill="white" fillOpacity={0.68} stroke="#afbfcc" />}
              <rect x={left + inset} y={fabricTop} width={panel} height={openHeight}
                fill={fabricFill} fillOpacity={shape === "sheer" ? 0.48 : zebra ? 1 : 0.94} stroke="#94a3b8" strokeWidth={0.65} />
              {openHeight > 0 && (shape === "pleated" || shape === "roman" || shape === "sheer") && Array.from({ length: folds }, (_, i) => {
                const y = fabricTop + (i + 1) * openHeight / (folds + 1);
                return <path key={i} d={shape === "roman"
                  ? `M${left + inset} ${y}q${panel / 2} ${Math.min(12, openHeight / 12)} ${panel} 0`
                  : `M${left + inset} ${y}h${panel}`}
                  stroke={i % 2 === 0 ? "#475569" : "white"} opacity={shape === "sheer" ? 0.17 : 0.44} fill="none" />;
              })}
              <rect data-blind-profile={upperDrop !== undefined ? "lower" : undefined} x={left + inset} y={fabricTop + openHeight - 2} width={panel} height={4} rx={1} fill="#475569" />
            </>}
            {hardware === "cassette" && <>
              <path d={`M${left + inset / 2} ${top}v${height}m${width - inset} ${-height}v${height}`} stroke="#475569" strokeWidth={Math.min(inset, 3)} />
            </>}
            <rect data-blind-profile={upperDrop !== undefined ? "upper" : undefined} x={left + (hardware === "exposed" || upperDrop !== undefined ? inset : 0)} y={fabricTop - railHeight / 2}
              width={hardware === "exposed" || upperDrop !== undefined ? panel : width} height={railHeight}
              rx={hardware === "exposed" ? railHeight / 2 : 2} fill={hardware === "exposed" ? "#94a3b8" : "#334155"} />
            {shape === "double" && <line x1={left} x2={left + width} y1={top - 7} y2={top - 7} stroke="#64748b" strokeWidth={3} />}
            {showControl && <path d={`M${chainX} ${top + 6}v${Math.min(height * 0.52, 125)}`} stroke="#334155" strokeWidth={1.5} strokeDasharray="2 2" />}
            <text x={left + width / 2} y={top + height + 17} textAnchor="middle" fill="#334155" fontSize={Math.max(5, Math.min(11, width / 6))}>
              {sash.widthCm} × {sash.heightCm} {ru ? "см" : "sm"}
            </text>
          </g>;
        })}
      </svg>
    </figure>
  );
}
