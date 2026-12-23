import test from 'node:test';
import assert from 'node:assert/strict';
import { runBacktest } from '../engine/backtest.js';
import { STRATEGIES, defaultParams, getStrategy } from '../strategies/index.js';
import { engineReport, halves, labReport, rollingWindow, sensitivityGrid, sideStats } from '../ui/report.js';
import * as views from '../ui/views.js';
import * as exporters from '../ui/exports.js';
import { money, pct, pts, ratio, hkt } from '../ui/format.js';
import { barsFromCloses } from './helpers.mjs';

const closes = Array.from({ length: 700 }, (_, i) => 100 + i * 0.05 + 12 * Math.sin(i / 17));
const bars = barsFromCloses(closes);
const run = (options = {}) => runBacktest(bars, getStrategy('sma-cross'), { fast: 5, slow: 20 }, options);

const view = {
  daily: [
    { date: '2024-12-30', gross: 10, net: 4, trades: 1 },
    { date: '2024-12-31', gross: -20, net: -32, trades: 2 },
    { date: '2025-01-02', gross: 50, net: 44, trades: 1 },
  ],
  metrics: { netPoints: 16, grossPoints: 40, sharpe: 1.2, maxDrawdownPoints: -32, trades: 4, tradesPerDay: 1.33, avgNetPoints: 4, avgPoints: 10, winRate: 0.5, profitFactor: 1.5, avgHoldMinutes: 60, sessionDays: 3 },
  byYear: [{ year: 2024, trades: 3, winRate: 0.33, grossPoints: -10, netPoints: -28, avgPoints: -3.3, avgNetPoints: -9.3 }, { year: 2025, trades: 1, winRate: 1, grossPoints: 50, netPoints: 44, avgPoints: 50, avgNetPoints: 44 }],
  byEntryHour: [],
};

test('numbers: a value that rounds to zero has no sign, minus is a real minus', () => {
  assert.equal(pct(-0.0001), '0.0%');
  assert.equal(pct(-0.123), '−12.3%');
  assert.equal(pct(0.5), '+50.0%');
  assert.equal(pts(-1144.4), '−1,144');
  assert.equal(ratio(-0.001), '0.00');
  assert.equal(ratio(Infinity), '∞');
  assert.equal(money(-1234.4, 'USD'), '−1,234 USD');
  assert.equal(pct(NaN), '—');
  assert.equal(hkt('2026-12-23T02:47:09+00:00'), '2026-12-23 10:47');
});

test('the lab report is the daily net points: cumulative curve, drawdown from zero', () => {
  const r = labReport(view);
  assert.deepEqual(r.equity, [4, -28, 16]);
  assert.deepEqual(r.drawdown, [0, -32, 0]);
  assert.equal(r.benchmark, null);
});

test('both halves use every change, and a short run is not split', () => {
  const report = engineReport(run());
  const [a, b] = halves(report);
  const total = (1 + a.change) * (1 + b.change) - 1;
  assert.ok(Math.abs(total - report.metrics.totalReturn) < 1e-9);
  assert.deepEqual(halves(labReport(view)), []);
  assert.equal(rollingWindow(labReport(view)), null);
});

test('long and short trades add up to the total', () => {
  const { trades } = run({ allowShort: true });
  const s = sideStats(trades);
  assert.ok(s.long.trades > 0 && s.short.trades > 0);
  assert.equal(s.long.trades + s.short.trades, s.total.trades);
  assert.ok(Math.abs(s.long.pnl + s.short.pnl - s.total.pnl) < 1e-6);
});

test('every strategy grid is 5 × 5, runs, and drops pairs the strategy rejects', () => {
  for (const s of STRATEGIES) {
    const grid = sensitivityGrid(s, defaultParams(s));
    assert.equal(grid.cells.flat().length, 25, s.id);
    assert.equal(grid.cells.flat().filter((c) => c?.current).length, 1, `${s.id}: the default sits on the grid`);
    for (const c of grid.cells.flat()) if (c) assert.equal(s.check?.(c.params) || '', '');
  }
  assert.ok(sensitivityGrid(getStrategy('sma-cross'), { fast: 50, slow: 200 }).cells.flat().some((c) => c === null));
});

test('panels render for an equity run, a points run, a ruined run and a stored run', () => {
  const ruined = runBacktest(barsFromCloses(Array.from({ length: 60 }, (_, i) => 10 * 1.05 ** i)), { run: (b) => ({ target: b.map(() => -1) }) }, {}, { allowShort: true });
  assert.ok(ruined.ruinedAt);
  for (const report of [engineReport(run()), engineReport(run({ accounting: 'points', allowShort: true })), engineReport(ruined), labReport(view)]) {
    const html = [
      views.kpis(report), views.performanceTable(report, 'USD'), views.heatmap(report), views.drawdownTable(report), views.halvesTable(report),
      views.distributionTable(report), views.histogramSvg(report, 400), views.rollingSvg(report, 400), report.benchmark ? views.annualTable(report) : views.labYearTable(view),
    ].join('');
    assert.doesNotMatch(html, /NaN|undefined|null|Infinity/);
  }
});

test('a stored run states what the pack cannot know instead of inventing it', () => {
  const report = labReport(view);
  assert.match(views.kpis(report), /估算上限/);
  assert.match(views.performanceTable(report), /成績包未有/);
  assert.equal(views.labHourTable(view), '');
});

test('exports: trades, curve and stored days', () => {
  const result = run();
  const trades = exporters.tradesCsv(result).trim().split('\n');
  assert.equal(trades.length, 1 + result.trades.length + (result.openTrade ? 1 : 0));
  assert.match(trades[0], /return_pct,pnl,exit_reason,open$/);
  assert.equal(exporters.curveCsv(result).trim().split('\n').length, result.times.length + 1);
  assert.match(exporters.tradesCsv(run({ accounting: 'points' })).split('\n')[0], /net_points,exit_reason/);

  assert.equal(exporters.storedDailyCsv(view), 'session_date,trades,gross_points,net_points,cumulative_net_points,drawdown_points\n2024-12-30,1,10,4,4,0\n2024-12-31,2,-20,-32,-28,-32\n2025-01-02,1,50,44,16,0\n');
  assert.match(exporters.storedMonthsCsv(view), /2024-12,2,3,-10,-28/);
  assert.match(exporters.storedYearsCsv(view).split('\n')[0], /avg_gross_points,avg_net_points/);
  assert.equal(exporters.toCsv([['a,b', 'x"y', null, NaN]]), '"a,b","x""y",,\n');
  assert.match(exporters.summaryJson({ profitFactor: Infinity }), /"Infinity"/);
});
