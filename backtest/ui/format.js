// Number, date and label formatting for the Backtest page. Pure.

const MINUS = '−';
// A value that rounds to zero carries no sign.
const signed = (text, v, plus) => (!/[1-9]/.test(text) ? text : v < 0 ? MINUS + text : plus && v > 0 ? `+${text}` : text);

export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

const other = (v) => (v === Infinity ? '∞' : '—');

/** Ratio as a percentage: 0.123 → +12.3%. */
export function pct(v, digits = 1, plus = true) {
  return isNum(v) ? signed(`${Math.abs(v * 100).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`, v, plus) : other(v);
}

/** A number that is already a percentage. */
export const pctRaw = (v, digits = 2, plus = true) => pct(isNum(v) ? v / 100 : v, digits, plus);

export const ratio = (v, digits = 2) => (isNum(v) ? signed(Math.abs(v).toFixed(digits), v) : other(v));

export const int = (v) => (isNum(v) ? Math.round(v).toLocaleString('en-US') : '—');

export const pts = (v, digits = 0, plus = true) =>
  isNum(v) ? signed(Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }), v, plus) : '—';

export const money = (v, currency = '') => (isNum(v) ? `${signed(Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 }), v)}${currency ? ` ${currency}` : ''}` : '—');

export const price = (v) => (isNum(v) ? (Math.abs(v) >= 1000 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toPrecision(4)) : '—');

export const tone = (v) => (isNum(v) && v !== 0 ? (v > 0 ? 'up' : 'down') : '');

export const dayOf = (t) => (t ? String(t).slice(0, 10) : '');

/** An instant in Hong Kong wall-clock time, e.g. 2026-12-23 10:47. */
export function hkt(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' ');
}

export function daysBetween(a, b) {
  const n = (Date.parse(`${dayOf(b)}T00:00:00Z`) - Date.parse(`${dayOf(a)}T00:00:00Z`)) / 864e5;
  return Number.isFinite(n) ? Math.round(n) : null;
}

const REASONS = {
  signal: '訊號',
  'stop loss': '止蝕',
  'take profit': '止賺',
  'max bars': '持倉上限',
  session: '收市平倉',
  'open at end': '未平倉',
  ruin: '本金虧盡',
};
export const reasonLabel = (reason) => REASONS[reason] || reason;

export const sideLabel = (side) => (side === 'long' ? '好倉' : '淡倉');
