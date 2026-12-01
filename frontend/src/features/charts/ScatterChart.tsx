/*
This file draws a scatter chart as SVG: one dot per dead creature, a trend line, and how strong the link is.
Edit this file when the "trait vs babies" chart should look different or show another number.
Copy how ChartsPanel.tsx uses it when you add another scatter chart.
*/

import { correlation, describeCorrelation, formatNumber } from "./chartMath";

export type ScatterPoint = { x: number; y: number; color: string };

type Props = {
  title: string;
  xLabel: string;
  yLabel: string;
  points: ScatterPoint[];
  height?: number;
};

const W = 520;
const PAD_L = 40;
const PAD_R = 10;
const PAD_T = 10;
const PAD_B = 26;

export function ScatterChart({ title, xLabel, yLabel, points, height = 220 }: Props) {
  if (points.length < 3) {
    return (
      <figure className="rounded-2xl border border-white/10 bg-slate-900/60 p-3">
        <figcaption className="text-sm font-semibold text-slate-100">{title}</figcaption>
        <p className="py-8 text-center text-sm text-slate-400">Waiting for creatures to finish their lives...</p>
      </figure>
    );
  }
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMax = 0;
  for (const p of points) {
    xMin = Math.min(xMin, p.x);
    xMax = Math.max(xMax, p.x);
    yMax = Math.max(yMax, p.y);
  }
  if (xMin === xMax) {
    xMin -= 1;
    xMax += 1;
  }
  yMax = Math.max(1, yMax);
  const px = (x: number) => PAD_L + ((x - xMin) / (xMax - xMin)) * (W - PAD_L - PAD_R);
  const py = (y: number) => PAD_T + (1 - y / yMax) * (height - PAD_T - PAD_B);
  const r = correlation(points);
  // Trend line (least squares).
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const vx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const slope = vx > 0 ? points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / vx : 0;
  const y1 = my + slope * (xMin - mx);
  const y2 = my + slope * (xMax - mx);

  return (
    <figure className="rounded-2xl border border-white/10 bg-slate-900/60 p-3">
      <figcaption className="mb-1 text-sm font-semibold text-slate-100">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={title}>
        <line x1={PAD_L} x2={W - PAD_R} y1={py(0)} y2={py(0)} stroke="rgba(148,163,184,0.25)" />
        <line x1={PAD_L} x2={PAD_L} y1={PAD_T} y2={height - PAD_B} stroke="rgba(148,163,184,0.25)" />
        {points.map((p, i) => (
          <circle key={i} cx={px(p.x)} cy={py(p.y + ((i * 7919) % 100) / 400)} r="2.2" fill={p.color} opacity="0.55" />
        ))}
        <line x1={px(xMin)} x2={px(xMax)} y1={py(y1)} y2={py(y2)} stroke="#fde047" strokeWidth="2.5" strokeDasharray="6 4" />
        <text x={PAD_L - 6} y={py(yMax) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
          {formatNumber(yMax)}
        </text>
        <text x={PAD_L - 6} y={py(0) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
          0
        </text>
        <text x={PAD_L} y={height - 8} fontSize="10" fill="#94a3b8">
          {formatNumber(xMin)}
        </text>
        <text x={W - PAD_R} y={height - 8} fontSize="10" fill="#94a3b8" textAnchor="end">
          {formatNumber(xMax)}
        </text>
        <text x={(W + PAD_L) / 2} y={height - 8} fontSize="10" fill="#cbd5e1" textAnchor="middle">
          {xLabel}
        </text>
      </svg>
      <p className="mt-1 text-xs text-slate-300">
        Y: {yLabel}. Link strength r = <strong className="text-yellow-300">{r.toFixed(2)}</strong> ({describeCorrelation(r)}). Based on {points.length} dead
        creatures.
      </p>
    </figure>
  );
}
