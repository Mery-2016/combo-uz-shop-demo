"use client";

import React, { useId } from "react";
import type { SashInput } from "./AppProvider";

interface WindowPreview2DProps {
  sashes: SashInput[];
  colorHex: string;
  controlSide: "LEFT" | "RIGHT";
  showControl?: boolean;
  isDayNight?: boolean;
  stripePhasePercent?: number;
  textureUrl?: string | null;
}

export function WindowPreview2D({
  sashes,
  colorHex,
  controlSide,
  showControl = true,
  isDayNight = true,
  stripePhasePercent = 35,
  textureUrl,
}: WindowPreview2DProps) {
  const patternId = useId();
  const textureId = useId();
  const texture = textureUrl?.startsWith("/api/media/") ? textureUrl : null;
  const safeSashes =
    sashes.length > 0 ? sashes : [{ sashIndex: 1, widthCm: 100, heightCm: 140 }];

  const totalWidthCm = safeSashes.reduce((s, x) => s + Math.max(20, x.widthCm), 0);
  const maxHeightCm = Math.max(...safeSashes.map((x) => Math.max(20, x.heightCm)));

  const svgWidth = 420;
  const svgHeight = 320;
  const padX = 50;
  const padY = 36;
  const availW = svgWidth - padX * 2;
  const availH = svgHeight - padY * 2;

  const scale = Math.min(availW / totalWidthCm, availH / maxHeightCm);
  const drawTotalW = totalWidthCm * scale;
  const startX = (svgWidth - drawTotalW) / 2;
  const startY = padY;

  const stripeShift = ((stripePhasePercent % 100) / 100) * 14;

  let currentX = startX;

  return (
    <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100/70 p-4">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full max-w-md overflow-visible"
        role="img"
        aria-label="2D Window Preview"
      >
        <defs>
          {texture && <pattern id={textureId} width="48" height="48" patternUnits="userSpaceOnUse">
            <rect width="48" height="48" fill={colorHex} />
            <image href={texture} width="48" height="48" preserveAspectRatio="xMidYMid slice" />
          </pattern>}
          <pattern
            id={patternId}
            width="20"
            height="28"
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(0, ${stripeShift})`}
          >
            <rect width="20" height="16" fill={colorHex} fillOpacity="0.92" />
            <rect y="16" width="20" height="12" fill="#ffffff" fillOpacity="0.35" />
          </pattern>
        </defs>

        {/* Top cornice / cassette box */}
        <rect
          x={startX - 4}
          y={startY - 10}
          width={drawTotalW + 8}
          height={10}
          rx={3}
          fill="#334155"
        />

        {safeSashes.map((sash, idx) => {
          const w = Math.max(20, sash.widthCm) * scale;
          const h = Math.max(20, sash.heightCm) * scale;
          const x = currentX;
          currentX += w;

          return (
            <g key={idx}>
              {/* Window frame */}
              <rect
                x={x}
                y={startY}
                width={w}
                height={h}
                fill="#e2e8f0"
                stroke="#475569"
                strokeWidth={2}
              />
              {/* Fabric */}
              <rect
                x={x + 4}
                y={startY + 4}
                width={Math.max(4, w - 8)}
                height={Math.max(4, h - 8)}
                fill={isDayNight ? `url(#${patternId})` : texture ? `url(#${textureId})` : colorHex}
                fillOpacity={isDayNight ? 1 : 0.88}
                stroke="#94a3b8"
                strokeWidth={0.5}
              />
              {/* Bottom bar */}
              <rect
                x={x + 3}
                y={startY + h - 7}
                width={Math.max(6, w - 6)}
                height={4}
                rx={1}
                fill="#334155"
              />
              {/* Width label */}
              <text
                x={x + w / 2}
                y={startY + h + 16}
                textAnchor="middle"
                className="fill-slate-600 text-[11px] font-semibold tabular-nums"
              >
                {sash.widthCm} cm
              </text>
            </g>
          );
        })}

        {/* Control chain */}
        {showControl && (() => {
          const chainX =
            controlSide === "LEFT" ? startX - 12 : startX + drawTotalW + 12;
          const chainH = Math.min(maxHeightCm * scale * 0.75, 180);
          return (
            <g>
              <line
                x1={chainX}
                y1={startY}
                x2={chainX}
                y2={startY + chainH}
                stroke="#475569"
                strokeWidth={2}
                strokeDasharray="3 3"
              />
              <circle cx={chainX} cy={startY + chainH} r={4} fill="#334155" />
            </g>
          );
        })()}

        {/* Height label */}
        <text
          x={startX - 18}
          y={startY + (maxHeightCm * scale) / 2}
          textAnchor="middle"
          transform={`rotate(-90, ${startX - 18}, ${
            startY + (maxHeightCm * scale) / 2
          })`}
          className="fill-slate-600 text-[11px] font-semibold tabular-nums"
        >
          {maxHeightCm} cm
        </text>
      </svg>
    </div>
  );
}
