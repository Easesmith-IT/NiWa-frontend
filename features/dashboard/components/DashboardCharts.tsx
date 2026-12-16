"use client";

import { useState } from "react";
import type { TrendPoint } from "../dashboard-view-model";

function pickTickIndices(length: number, maxTicks = 6): number[] {
  if (length <= 0) return [];
  if (length <= maxTicks) return Array.from({ length }, (_, i) => i);
  const step = Math.ceil((length - 1) / (maxTicks - 1));
  const indices: number[] = [];
  for (let i = 0; i < length; i += step) {
    indices.push(i);
  }
  if (indices[indices.length - 1] !== length - 1) {
    indices.push(length - 1);
  }
  return indices;
}

function formatCompactMoney(value: number, symbol: string): string {
  if (value >= 100000) return `${symbol}${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `${symbol}${Math.round(value / 1000)}k`;
  return `${symbol}${Math.round(value)}`;
}

function niceMax(rawMax: number, stepCount = 3): number {
  if (rawMax <= 0) return stepCount * 1000;
  const rough = rawMax * 1.15;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const niceNorm = norm <= 1.5 ? 1.5 : norm <= 2 ? 2 : norm <= 3 ? 3 : norm <= 5 ? 5 : norm <= 8 ? 8 : 10;
  return Math.ceil(niceNorm * mag);
}

export function SalesTrendChart({
  title,
  subtitle,
  totalLabel,
  avgLabel,
  points,
  symbol,
}: {
  title: string;
  subtitle: string;
  totalLabel: string;
  avgLabel: string;
  points: TrendPoint[];
  symbol: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxRaw = Math.max(0, ...points.map((p) => p.value));
  const yMax = niceMax(maxRaw, 3);
  const left = 46;
  const right = 520;
  const top = 15;
  const bottom = 150;
  const plotWidth = right - left;
  const plotHeight = bottom - top;

  const coords = points.map((p, idx) => {
    const x = points.length <= 1 ? left + plotWidth / 2 : left + (idx / (points.length - 1)) * plotWidth;
    const y = bottom - (Math.min(p.value, yMax) / yMax) * plotHeight;
    return { x, y, point: p };
  });

  const linePath =
    coords.length > 0
      ? coords.map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ")
      : `M ${left} ${bottom} L ${right} ${bottom}`;

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${bottom} L ${coords[0].x.toFixed(1)} ${bottom} Z`
      : "";

  const tickIndices = pickTickIndices(coords.length, 6);
  const yTicks = [1, 2 / 3, 1 / 3, 0].map((ratio) => ({
    y: bottom - ratio * plotHeight,
    label: ratio === 0 ? `${symbol}0` : formatCompactMoney(yMax * ratio, symbol),
  }));

  return (
    <article className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-sm font-semibold text-[#157454] dark:text-[#359B76] tabular-nums">
            {totalLabel}
          </span>
          <p className="text-xs text-muted-foreground tabular-nums">{avgLabel}</p>
        </div>
      </header>

      <div className="w-full">
        <svg
          aria-label={title}
          className="h-44 w-full overflow-visible"
          role="img"
          viewBox="0 0 540 185"
        >
          <defs>
            <linearGradient id="niwaSalesAreaGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#157454" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#157454" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <defs>
            <linearGradient id="niwaOrdersBarGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>

          <g className="text-muted-foreground" fill="currentColor" fontSize="11">
            {yTicks.map((t, idx) => (
              <g key={idx}>
                <line
                  stroke="currentColor"
                  strokeDasharray={idx === yTicks.length - 1 ? undefined : "3 3"}
                  strokeOpacity={idx === yTicks.length - 1 ? 0.35 : 0.2}
                  x1={left}
                  x2={right}
                  y1={t.y}
                  y2={t.y}
                />
                <text textAnchor="end" x={left - 8} y={t.y + 4}>
                  {t.label}
                </text>
              </g>
            ))}
          </g>

          {areaPath ? <path d={areaPath} fill="url(#niwaSalesAreaGrad)" /> : null}
          <path
            d={linePath}
            fill="none"
            stroke="#157454"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.5"
          />

          <g fill="#FFFFFF" stroke="#157454" strokeWidth="2">
            {coords.map((c, idx) => {
              const isHovered = hoveredIdx === idx;
              const isLast = idx === coords.length - 1;
              return (
                <g
                  className="cursor-pointer"
                  key={c.point.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {isHovered ? (
                    <circle cx={c.x} cy={c.y} fill="#157454" fillOpacity="0.16" r="9" stroke="none" />
                  ) : null}
                  <circle
                    cx={c.x}
                    cy={c.y}
                    fill={isHovered || isLast ? "#157454" : "#FFFFFF"}
                    r={isHovered ? 5 : isLast ? 4 : 3.2}
                  />
                  <circle cx={c.x} cy={c.y} fill="transparent" r="12" stroke="none" />
                  <title>{`${c.point.label}: ${symbol}${Math.round(c.point.value).toLocaleString("en-IN")}`}</title>
                </g>
              );
            })}
          </g>

          {hoveredIdx !== null && coords[hoveredIdx] ? (
            <g pointerEvents="none" transform={`translate(${Math.min(Math.max(coords[hoveredIdx].x, left + 40), right - 40)}, ${Math.max(coords[hoveredIdx].y - 14, 18)})`}>
              <rect fill="#18181B" height="20" rx="6" width="84" x="-42" y="-16" />
              <text fill="#FFFFFF" fontSize="10" fontWeight="600" textAnchor="middle" y="-3">
                {`${coords[hoveredIdx].point.label}: ${formatCompactMoney(coords[hoveredIdx].point.value, symbol)}`}
              </text>
            </g>
          ) : null}

          <g className="text-muted-foreground" fill="currentColor" fontSize="11" textAnchor="middle">
            {tickIndices.map((idx) => (
              <text key={coords[idx].point.key} x={coords[idx].x} y={170}>
                {coords[idx].point.label}
              </text>
            ))}
          </g>
        </svg>
      </div>
    </article>
  );
}

export function OrdersTrendChart({
  title,
  subtitle,
  totalLabel,
  avgLabel,
  points,
}: {
  title: string;
  subtitle: string;
  totalLabel: string;
  avgLabel: string;
  points: TrendPoint[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxRaw = Math.max(0, ...points.map((p) => p.value));
  const yMax = Math.max(4, Math.ceil((maxRaw * 1.2) / 4) * 4);
  const left = 34;
  const right = 525;
  const top = 15;
  const bottom = 150;
  const plotWidth = right - left;
  const plotHeight = bottom - top;

  const slotWidth = points.length > 0 ? plotWidth / points.length : plotWidth;
  const barWidth = Math.max(6, Math.min(24, slotWidth * 0.55));
  const tickIndices = pickTickIndices(points.length, 6);

  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => ({
    y: bottom - ratio * plotHeight,
    label: String(Math.round(yMax * ratio)),
  }));

  return (
    <article className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
            {totalLabel}
          </span>
          <p className="text-xs text-muted-foreground tabular-nums">{avgLabel}</p>
        </div>
      </header>

      <div className="w-full">
        <svg
          aria-label={title}
          className="h-44 w-full overflow-visible"
          role="img"
          viewBox="0 0 540 185"
        >
          <defs>
            <linearGradient id="niwaOrdersBarGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>

          <g className="text-muted-foreground" fill="currentColor" fontSize="11">
            {yTicks.map((t, idx) => (
              <g key={idx}>
                <line
                  stroke="currentColor"
                  strokeDasharray={idx === yTicks.length - 1 ? undefined : "3 3"}
                  strokeOpacity={idx === yTicks.length - 1 ? 0.35 : 0.2}
                  x1={left}
                  x2={right}
                  y1={t.y}
                  y2={t.y}
                />
                <text textAnchor="end" x={left - 8} y={t.y + 4}>
                  {t.label}
                </text>
              </g>
            ))}
          </g>

          <g fill="url(#niwaOrdersBarGrad)">
            {points.map((p, idx) => {
              const cx = left + slotWidth * idx + slotWidth / 2;
              const h = (Math.min(p.value, yMax) / yMax) * plotHeight;
              const y = bottom - h;
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  className="cursor-pointer"
                  key={p.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <rect
                    height={Math.max(0, h)}
                    opacity={isHovered ? 1 : idx === points.length - 1 ? 0.96 : 0.82}
                    rx="4"
                    width={barWidth}
                    x={cx - barWidth / 2}
                    y={y}
                  />
                  {isHovered && p.value > 0 ? (
                    <text fill="#1D4ED8" fontSize="10" fontWeight="700" textAnchor="middle" x={cx} y={Math.max(y - 5, 12)}>
                      {p.value}
                    </text>
                  ) : null}
                  <title>{`${p.label}: ${p.value}`}</title>
                </g>
              );
            })}
          </g>

          <g className="text-muted-foreground" fill="currentColor" fontSize="11" textAnchor="middle">
            {tickIndices.map((idx) => {
              const cx = left + slotWidth * idx + slotWidth / 2;
              return (
                <text key={points[idx].key} x={cx} y={170}>
                  {points[idx].label}
                </text>
              );
            })}
          </g>
        </svg>
      </div>
    </article>
  );
}
