import test from 'node:test';
import assert from 'node:assert/strict';
import { barChanges, describe, drawdownEpisodes, histogram, quantile, rollingSharpe } from '../engine/analytics.js';
import { periodReturns } from '../engine/metrics.js';
import { close, dates } from './helpers.mjs';

test('changes are ratios from the second bar, or points from zero', () => {
  const t = dates(3);
  const ratio = barChanges(t, [100, 110, 99]);
  assert.deepEqual(ratio.times, t.slice(1));
  assert.ok(close(ratio.values[0], 0.1) && close(ratio.values[1], -0.1));
  assert.deepEqual(barChanges(t, [-5, 3, 3], { absolute: true }), { times: t, values: [-5, 8, 0] });
  assert.deepEqual(barChanges(t, [100, 0, 0]).values, [-1, 0], 'no NaN after ruin');
});

// Expected moments computed independently in Python.
test('distribution statistics', () => {
  const d = describe([-4, -1, 0, 1, 2, 3, 6]);
  assert.equal(d.n, 7);
  assert.ok(close(d.mean, 1));
  assert.ok(close(d.std, 3.1622776601683795));
  assert.ok(close(d.skew, 0));
  assert.ok(close(d.excessKurtosis, -0.5033333333333334));
  assert.ok(close(d.var95, -3.1));
  assert.equal(d.es95, -4);
  assert.equal(d.best, 6);
  assert.equal(d.worst, -4);
  assert.ok(close(d.positiveShare, 4 / 7));
  assert.equal(describe([1]), null);
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
});

test('rolling Sharpe waits for the window and is null when the window is flat', () => {
  const r = rollingSharpe([1, 2, 3, 3, 3], 3, 4);
  assert.deepEqual(r.slice(0, 2), [null, null]);
  assert.ok(close(r[2], (2 / 1) * 2));
  assert.equal(r[4], null);
});

test('histogram keeps every value and puts the tails in the outer bins', () => {
  const values = [...Array(500)].map((_, i) => Math.sin(i)).concat([90, -90]);
  const bins = histogram(values, 21);
  assert.equal(bins.reduce((s, b) => s + b.count, 0), values.length);
  assert.ok(bins[0].count >= 1 && bins.at(-1).count >= 1);
});

test('drawdown episodes start at the peak and stay open without a recovery', () => {
  const t = ['2024-01-01', '2024-01-02', '2024-01-03', '2024-01-04', '2024-01-05', '2024-01-08'];
  assert.deepEqual(drawdownEpisodes(t, [-2, 1, -4, 1, 5, 2], { absolute: true }), [
    { start: '2024-01-02', trough: '2024-01-03', depth: -5, recovery: '2024-01-04', days: 2 },
    { start: '2024-01-05', trough: '2024-01-08', depth: -3, recovery: null, days: 3 },
    { start: '2024-01-01', trough: '2024-01-01', depth: -2, recovery: '2024-01-02', days: 1 },
  ]);
  assert.equal(drawdownEpisodes(t, [100, 90, 100, 80, 100, 100], { top: 1 })[0].depth, 80 / 100 - 1);
});

test('points periods include the first bar, and a year that starts at zero equity has no return', () => {
  const t = ['2023-12-29', '2024-01-02', '2024-01-03'];
  assert.deepEqual(periodReturns(t, [5, 7, 4], { absolute: true }).years, [{ year: 2023, ret: 5 }, { year: 2024, ret: -1 }]);
  assert.equal(periodReturns(t, [100, 0, 0]).years[1].ret, -1);
  assert.equal(periodReturns(['2023-12-29', '2023-12-30', '2024-01-02'], [100, 0, 0]).years[1].ret, null);
});
