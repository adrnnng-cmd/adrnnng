// Distribution, rolling and drawdown statistics shared by the daily engine and the stored HSI matrix.
// Both feed one value per bar: returns for an equity run, net index points for a points run.

import { parseBarTime } from './metrics.js';

const DAY_MS = 864e5;

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

function sampleStd(a, m = mean(a)) {
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}

/**
 * Change per bar. A ratio series starts at its second bar; a points series starts from 0, so its first
 * bar counts. `times` stay aligned with `values`.
 */
export function barChanges(times, equity, { absolute = false } = {}) {
  const outTimes = [];
  const values = [];
  for (let i = absolute ? 0 : 1; i < equity.length; i++) {
    const prev = i ? equity[i - 1] : 0;
    outTimes.push(times[i]);
    values.push(absolute ? equity[i] - prev : prev > 0 ? equity[i] / prev - 1 : 0);
  }
  return { times: outTimes, values };
}

/** Linear-interpolated quantile of an ascending array (the usual "type 7"). */
export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

/**
 * Historical, not parametric. VaR 95 is the 5th percentile of the bar changes and expected shortfall is
 * the mean of the changes at or below it. Skew and excess kurtosis are the population moments.
 */
export function describe(values) {
  const n = values.length;
  if (n < 2) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const m = mean(values);
  const pop = Math.sqrt(values.reduce((s, x) => s + (x - m) ** 2, 0) / n);
  const moment = (k) => (pop > 0 ? values.reduce((s, x) => s + ((x - m) / pop) ** k, 0) / n : NaN);
  const var95 = quantile(sorted, 0.05);
  const tail = sorted.filter((x) => x <= var95);
  return {
    n,
    mean: m,
    std: sampleStd(values, m),
    skew: moment(3),
    excessKurtosis: moment(4) - 3,
    var95,
    es95: mean(tail),
    best: sorted[n - 1],
    worst: sorted[0],
    positiveShare: values.filter((x) => x > 0).length / n,
    flatShare: values.filter((x) => x === 0).length / n,
  };
}

/** Rolling mean ÷ sample stdev × √periodsPerYear. Null until the window is full, and when it is flat. */
export function rollingSharpe(values, window, periodsPerYear, riskFreePerBar = 0) {
  const out = new Array(values.length).fill(null);
  for (let i = window - 1; i < values.length; i++) {
    const w = values.slice(i - window + 1, i + 1);
    const m = mean(w);
    const sd = sampleStd(w, m);
    if (sd > 1e-12) out[i] = ((m - riskFreePerBar) / sd) * Math.sqrt(periodsPerYear);
  }
  return out;
}

export function histogram(values, bins = 31) {
  if (!values.length) return [];
  const sorted = values.slice().sort((a, b) => a - b);
  // The outer bins collect the tails, so one extreme bar does not flatten the rest.
  const reach = Math.max(Math.abs(quantile(sorted, 0.005)), Math.abs(quantile(sorted, 0.995))) || Math.max(...values.map(Math.abs)) || 1;
  const width = (2 * reach) / bins;
  const out = Array.from({ length: bins }, (_, i) => ({ from: -reach + i * width, to: -reach + (i + 1) * width, count: 0 }));
  for (const v of values) out[Math.max(0, Math.min(bins - 1, Math.floor((v + reach) / width)))].count += 1;
  return out;
}

/** The deepest peak-to-recovery episodes. `recovery` is null while the curve is still under water. */
export function drawdownEpisodes(times, equity, { absolute = false, top = 5 } = {}) {
  const out = [];
  let peak = absolute ? 0 : equity[0];
  let peakTime = times[0];
  let open = null;
  const days = (a, b) => Math.round((parseBarTime(b) - parseBarTime(a)) / DAY_MS);
  for (let i = 0; i < equity.length; i++) {
    const v = equity[i];
    if (v >= peak) {
      if (open) {
        out.push({ ...open, recovery: times[i], days: days(open.start, times[i]) });
        open = null;
      }
      peak = v;
      peakTime = times[i];
      continue;
    }
    const depth = absolute ? v - peak : v / peak - 1;
    open ??= { start: peakTime, trough: times[i], depth };
    if (depth < open.depth) {
      open.depth = depth;
      open.trough = times[i];
    }
  }
  if (open) out.push({ ...open, recovery: null, days: days(open.start, times.at(-1)) });
  return out.sort((a, b) => a.depth - b.depth).slice(0, top);
}
