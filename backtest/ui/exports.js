// CSV and JSON the visitor can download. Pure: each returns text.
// A stored HSI run has no trade log, so there is no trade export for it.

import { periodReturns } from '../engine/metrics.js';

const cell = (v) => {
  if (v == null || (typeof v === 'number' && !Number.isFinite(v))) return v === Infinity ? 'inf' : '';
  const text = String(v);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(rows) {
  return `${rows.map((r) => r.map(cell).join(',')).join('\n')}\n`;
}

export function tradesCsv({ trades, openTrade, accounting }) {
  const points = accounting === 'points';
  const rows = [['n', 'side', 'entry_date', 'entry_price', 'exit_date', 'exit_price', 'bars', points ? 'net_points' : 'return_pct', ...(points ? [] : ['pnl']), 'exit_reason', 'open']];
  [...trades, ...(openTrade ? [openTrade] : [])].forEach((t, i) =>
    rows.push([i + 1, t.side, t.entryTime, t.entryPrice, t.exitTime, t.exitPrice, t.bars, ...(points ? [t.pnl] : [t.returnPct, t.pnl]), t.reason, t.open ? 1 : 0]));
  return toCsv(rows);
}

export function curveCsv(result) {
  const unit = result.accounting === 'points' ? 'points' : 'equity';
  const rows = [['date', `strategy_${unit}`, `buy_hold_${unit}`, 'position', 'strategy_drawdown', 'buy_hold_drawdown']];
  result.times.forEach((t, i) => rows.push([t, result.equity[i], result.benchmark[i], result.positions[i], result.drawdown[i], result.benchmarkDrawdown[i]]));
  return toCsv(rows);
}

export function monthsCsv(result) {
  const absolute = result.accounting === 'points';
  const unit = absolute ? 'points' : 'return';
  const a = periodReturns(result.times, result.equity, { absolute }).months;
  const b = periodReturns(result.times, result.benchmark, { absolute }).months;
  return toCsv([['month', `strategy_${unit}`, `buy_hold_${unit}`], ...a.map((m, i) => [`${m.year}-${String(m.month + 1).padStart(2, '0')}`, m.ret, b[i]?.ret])]);
}

export function storedDailyCsv(view) {
  let sum = 0;
  let peak = 0;
  const rows = [['session_date', 'trades', 'gross_points', 'net_points', 'cumulative_net_points', 'drawdown_points']];
  for (const d of view.daily) {
    sum += d.net;
    peak = Math.max(peak, sum);
    rows.push([d.date, d.trades, ...[d.gross, d.net, sum, sum - peak].map((v) => Number(v.toFixed(2)))]);
  }
  return toCsv(rows);
}

export function storedMonthsCsv(view) {
  const months = new Map();
  for (const d of view.daily) {
    const key = d.date.slice(0, 7);
    const m = months.get(key) || { sessions: 0, trades: 0, gross: 0, net: 0 };
    m.sessions += 1;
    m.trades += d.trades;
    m.gross += d.gross;
    m.net += d.net;
    months.set(key, m);
  }
  return toCsv([['month', 'sessions', 'trades', 'gross_points', 'net_points'], ...[...months].map(([k, m]) => [k, m.sessions, m.trades, Number(m.gross.toFixed(2)), Number(m.net.toFixed(2))])]);
}

export function storedYearsCsv(view) {
  return toCsv([
    ['year', 'trades', 'win_rate_estimate', 'gross_points', 'net_points', 'avg_gross_points', 'avg_net_points'],
    ...view.byYear.map((r) => [r.year, r.trades, r.winRate, r.grossPoints, r.netPoints, r.avgPoints, r.avgNetPoints]),
  ]);
}

/** Settings, data dates and metrics, enough to say later what a screenshot showed. */
export function summaryJson(summary) {
  return `${JSON.stringify(summary, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v), 2)}\n`;
}
