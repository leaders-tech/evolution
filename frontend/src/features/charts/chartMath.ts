/*
This file keeps small math and format helpers for charts: short numbers, correlation, and colony colors.
Edit this file when numbers on charts should be formatted differently or a chart needs another helper.
Copy a function pattern here when you add another chart helper.
*/

export function formatNumber(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 10000) {
    return `${(value / 1000).toFixed(0)}k`;
  }
  if (abs >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  if (abs >= 100 || Number.isInteger(value)) {
    return value.toFixed(0);
  }
  if (abs >= 1) {
    return value.toFixed(1);
  }
  return value.toFixed(2);
}

/** Pearson correlation: 1 = more X means more Y, -1 = more X means less Y, 0 = no link. */
export function correlation(points: { x: number; y: number }[]): number {
  const n = points.length;
  if (n < 3) {
    return 0;
  }
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  const mx = sx / n;
  const my = sy / n;
  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (const p of points) {
    cov += (p.x - mx) * (p.y - my);
    vx += (p.x - mx) ** 2;
    vy += (p.y - my) ** 2;
  }
  if (vx === 0 || vy === 0) {
    return 0;
  }
  return cov / Math.sqrt(vx * vy);
}

export function describeCorrelation(r: number): string {
  const strength = Math.abs(r) < 0.1 ? "no clear link" : Math.abs(r) < 0.3 ? "a weak link" : Math.abs(r) < 0.6 ? "a clear link" : "a strong link";
  if (Math.abs(r) < 0.1) {
    return strength;
  }
  return `${strength}: ${r > 0 ? "more" : "less"} of this trait means more babies`;
}

export function colonyColor(hue: number): string {
  return `hsl(${hue}, 85%, 62%)`;
}
