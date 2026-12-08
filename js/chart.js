// Prosty wykres liniowy w SVG (bez bibliotek, działa offline).
import { diffDays, shortDate, kgStr } from './logic.js';

export function lineChart(points, { unit = '', color = 'var(--accent)', height = 180 } = {}) {
  if (points.length === 0) return `<div class="empty">Brak danych.</div>`;
  const W = 340, H = height, L = 38, R = 10, T = 12, B = 24;
  const d0 = points[0].x, span = Math.max(1, diffDays(d0, points[points.length - 1].x));
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.12; min -= pad; max += pad;
  const X = (x) => L + (points.length === 1 ? (W - L - R) / 2 : (diffDays(d0, x) / span) * (W - L - R));
  const Y = (y) => T + (1 - (y - min) / (max - min)) * (H - T - B);
  const grid = [0, 0.5, 1].map((f) => {
    const v = min + (max - min) * (1 - f), y = T + f * (H - T - B);
    return `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" class="axis">${kgStr(Math.round(v * 10) / 10)}</text>`;
  }).join('');
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const dots = points.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.5" fill="${color}"><title>${shortDate(p.x)}: ${kgStr(Math.round(p.y * 10) / 10)} ${unit}</title></circle>`).join('');
  const labels = `<text x="${L}" y="${H - 6}" class="axis">${shortDate(d0)}</text>` +
    (points.length > 1 ? `<text x="${W - R}" y="${H - 6}" text-anchor="end" class="axis">${shortDate(points[points.length - 1].x)}</text>` : '');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${grid}<path d="${path}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dots}${labels}</svg>`;
}
