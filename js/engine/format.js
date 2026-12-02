/** Format numèric en català (coma decimal) i prefixos SI. */

export function fmt(v, dec = 2) {
  if (v == null || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '−∞';
  const r = Number(v.toFixed(dec));
  const s = (Object.is(r, -0) ? 0 : r).toLocaleString('ca-ES', { minimumFractionDigits: 0, maximumFractionDigits: dec, useGrouping: Math.abs(r) >= 10000 });
  return s.replace('-', '−');
}

/** Valor amb unitat i prefix automàtic (m, k). sig = xifres significatives aproximades. */
export function fmtU(v, unit, dec = 2) {
  if (v == null || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return `∞ ${unit}`;
  const a = Math.abs(v);
  if (a < 5e-5) return `0 ${unit}`;
  if (a < 0.995 && a >= 0.000995 && unit !== 'Ω' && unit !== '€') return `${fmt(v * 1000, a * 1000 < 10 ? 2 : 1)} m${unit}`;
  if (a < 0.000995 && unit !== 'Ω') return `${fmt(v * 1e6, 0)} µ${unit}`;
  if (a >= 1000 && (unit === 'Ω' || unit === 'W' || unit === 'Wh')) return `${fmt(v / 1000, 2)} k${unit}`;
  return `${fmt(v, a < 10 ? dec : a < 100 ? Math.min(dec, 1) : 0)} ${unit}`;
}

/** Interpreta un número escrit per l'alumne (accepta coma o punt). */
export function parseNum(s) {
  if (s == null) return NaN;
  const t = String(s).trim().replace(/\s/g, '').replace(',', '.').replace('−', '-');
  if (!t) return NaN;
  return Number(t);
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
