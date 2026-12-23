// One shape for both modes, so the tables, charts and risk panels read a browser run and a stored HSI
// run the same way. A stored run has daily net points only: no trades, no position, no buy & hold.

import { barChanges } from '../engine/analytics.js';
import { drawdownSeries, pointsDrawdown } from '../engine/metrics.js';

export function engineReport(result, { riskFreeRate = 0 } = {}) {
  const points = result.accounting === 'points';
  const ppy = result.metrics.periodsPerYear;
  return {
    mode: 'engine',
    points,
    times: result.times,
    equity: result.equity,
    benchmark: result.benchmark,
    drawdown: result.drawdown,
    benchmarkDrawdown: result.benchmarkDrawdown,
    changes: barChanges(result.times, result.equity, { absolute: points }),
    periodsPerYear: ppy,
    riskFreePerBar: points ? 0 : (1 + riskFreeRate) ** (1 / ppy) - 1,
    metrics: result.metrics,
    benchmarkMetrics: result.benchmarkMetrics,
  };
}

export function labReport(view) {
  const times = view.daily.map((d) => d.date);
  let sum = 0;
  const equity = view.daily.map((d) => (sum += d.net));
  return {
    mode: 'lab',
    points: true,
    times,
    equity,
    benchmark: null,
    drawdown: pointsDrawdown(equity),
    benchmarkDrawdown: null,
    changes: { times, values: view.daily.map((d) => d.net) },
    periodsPerYear: 252,
    riskFreePerBar: 0,
    metrics: view.metrics,
    benchmarkMetrics: null,
  };
}

/** About one year of bars, or less when the run is short. Null when there is too little to roll. */
export function rollingWindow(report) {
  const year = Math.round(report.periodsPerYear) || 0;
  const n = report.changes.values.length;
  if (year >= 12 && n >= year * 1.5) return year;
  const half = Math.round(year / 2);
  return half >= 12 && n >= half * 1.5 ? half : null;
}

/**
 * The run cut into two equal stretches of bars. Not an out-of-sample test (the settings were chosen
 * with both halves in view), but a result that lives in one half only shows up here.
 */
export function halves(report) {
  const { times, values } = report.changes;
  const mid = Math.floor(values.length / 2);
  if (mid < 20) return [];
  return [[0, mid], [mid, values.length]].map(([a, b]) => {
    const part = values.slice(a, b);
    let level = report.points ? 0 : 1;
    const curve = part.map((v) => (level = report.points ? level + v : level * (1 + v)));
    const m = part.reduce((s, v) => s + v, 0) / part.length;
    const sd = Math.sqrt(part.reduce((s, v) => s + (v - m) ** 2, 0) / (part.length - 1));
    const dd = report.points ? pointsDrawdown(curve) : drawdownSeries([1, ...curve]);
    return {
      from: times[a],
      to: times[b - 1],
      change: report.points ? curve.at(-1) : curve.at(-1) - 1,
      sharpe: sd > 1e-12 ? ((m - report.riskFreePerBar) / sd) * Math.sqrt(report.periodsPerYear) : null,
      maxDrawdown: Math.min(0, ...dd),
    };
  });
}

/** Closed trades by side. */
export function sideStats(trades, { points = false } = {}) {
  const pack = (list) => {
    const wins = list.filter((t) => t.pnl > 0);
    const losses = list.filter((t) => t.pnl < 0);
    const sum = (a, pick) => a.reduce((s, t) => s + pick(t), 0);
    const change = (t) => (points ? t.pnl : t.returnPct);
    const avg = (a, pick) => (a.length ? sum(a, pick) / a.length : null);
    const loss = -sum(losses, (t) => t.pnl);
    const win = sum(wins, (t) => t.pnl);
    return {
      trades: list.length,
      pnl: list.length ? sum(list, (t) => t.pnl) : null,
      winRate: list.length ? wins.length / list.length : null,
      profitFactor: loss > 0 ? win / loss : win > 0 ? Infinity : null,
      avg: avg(list, change),
      avgWin: avg(wins, change),
      avgLoss: avg(losses, change),
      best: list.length ? Math.max(...list.map(change)) : null,
      worst: list.length ? Math.min(...list.map(change)) : null,
      avgBars: avg(list, (t) => t.bars),
    };
  };
  return {
    long: pack(trades.filter((t) => t.side === 'long')),
    short: pack(trades.filter((t) => t.side === 'short')),
    total: pack(trades),
  };
}

/** Parameter sets for a strategy's 5 × 5 grid. A pair the strategy rejects is null. */
export function sensitivityGrid(strategy, params) {
  const s = strategy.sensitivity;
  if (!s) return null;
  const label = (key) => strategy.params.find((p) => p.key === key)?.label || key;
  return {
    x: { ...s.x, label: label(s.x.key) },
    y: { ...s.y, label: label(s.y.key) },
    cells: s.y.values.map((y) => s.x.values.map((x) => {
      const p = { ...params, [s.x.key]: x, [s.y.key]: y };
      const ok = (!s.valid || s.valid(p)) && !strategy.check?.(p);
      return ok ? { params: p, current: params[s.x.key] === x && params[s.y.key] === y } : null;
    })),
  };
}

