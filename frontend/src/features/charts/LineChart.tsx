/*
This file draws a simple line chart as SVG: several colored lines over time, with axis labels and a legend.
Edit this file when all line charts should look or behave differently.
Copy how ChartsPanel.tsx uses it when you add another line chart.
*/

import { useState } from "react";
import { formatNumber } from "./chartMath";

export type LineSeries = { name: string; color: string; values: (number | null)[] };

type Props = {
  title: string;
  xs: number[];
  series: LineSeries[];
  height?: number;
  yLabel?: string;
};

const W = 520;
const PAD_L = 44;
const PAD_R = 10;
const PAD_T = 10;
const PAD_B = 22;

export function LineChart({ title, xs, series, height = 180, yLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  let min = Infinity;
  let max = -Infinity;
  for (const s of series) {
    for (const v of s.values) {
      if (v !== null && Number.isFinite(v)) {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    }
  }
  const empty = xs.length < 2 || !Number.isFinite(min);
  if (!empty && min === max) {
    min -= 1;
    max += 1;
  }
  if (!empty && min > 0 && min < (max - min) * 0.6) {
    min = 0;
  }
  const xMin = xs[0] ?? 0;
  const xMax = xs[xs.length - 1] ?? 1;
  const px = (x: number) => PAD_L + ((x - xMin) / Math.max(1, xMax - xMin)) * (W - PAD_L - PAD_R);
  const py = (y: number) => PAD_T + (1 - (y - min) / (max - min)) * (height - PAD_T - PAD_B);

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < xs.length; i++) {
      if (Math.abs(px(xs[i]) - x) < Math.abs(px(xs[best]) - x)) {
        best = i;
      }
    }
    setHover(best);
  };

  return (
    <figure className="rounded-2xl border border-white/10 bg-slate-900/60 p-3">
      <figcaption className="mb-1 flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-100">
        <span>{title}</span>
        {yLabel ? <span className="text-xs font-normal text-slate-400">{yLabel}</span> : null}
      </figcaption>
      {empty ? (
        <p className="py-8 text-center text-sm text-slate-400">Waiting for data...</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={title} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {[0, 0.5, 1].map((t) => {
            const value = min + (max - min) * t;
            return (
              <g key={t}>
                <line x1={PAD_L} x2={W - PAD_R} y1={py(value)} y2={py(value)} stroke="rgba(148,163,184,0.15)" />
                <text x={PAD_L - 6} y={py(value) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
                  {formatNumber(value)}
                </text>
              </g>
            );
          })}
          <text x={PAD_L} y={height - 6} fontSize="10" fill="#94a3b8">
            tick {formatNumber(xMin)}
          </text>
          <text x={W - PAD_R} y={height - 6} fontSize="10" fill="#94a3b8" textAnchor="end">
            tick {formatNumber(xMax)}
          </text>
          {series.map((s) => {
            let d = "";
            let pen = false;
            s.values.forEach((v, i) => {
              if (v === null || !Number.isFinite(v) || i >= xs.length) {
                pen = false;
                return;
              }
              d += `${pen ? "L" : "M"}${px(xs[i]).toFixed(1)},${py(v).toFixed(1)}`;
              pen = true;
            });
            return <path key={s.name} d={d} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />;
          })}
          {hover !== null ? <line x1={px(xs[hover])} x2={px(xs[hover])} y1={PAD_T} y2={height - PAD_B} stroke="rgba(255,255,255,0.35)" /> : null}
        </svg>
      )}
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
        {series.map((s) => {
          const v = hover !== null ? s.values[hover] : s.values[s.values.length - 1];
          return (
            <span key={s.name} className="inline-flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.name}
              {v !== null && v !== undefined && Number.isFinite(v) ? <strong className="text-slate-100">{formatNumber(v)}</strong> : null}
            </span>
          );
        })}
        {hover !== null ? <span className="text-slate-400">at tick {xs[hover]}</span> : null}
      </div>
    </figure>
  );
}
