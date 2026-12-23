import test from 'node:test';
import assert from 'node:assert/strict';
import { STRATEGIES, defaultParams, normaliseParams, getStrategy } from '../strategies/index.js';
import { runBacktest } from '../engine/backtest.js';
import { barsFromCloses } from './helpers.mjs';

// Deterministic pseudo-random walk so every strategy gets trades. Test fixture only.
function walk(n, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [100];
  for (let i = 1; i < n; i++) out.push(Math.max(1, out[i - 1] * (1 + (rnd() - 0.5) * 0.04 + Math.sin(i / 40) * 0.004)));
  return out;
}
const bars = barsFromCloses(walk(900), 0.8);

for (const s of STRATEGIES) {
  test(`${s.id}: declares a usable contract`, () => {
    assert.match(s.id, /^[a-z0-9-]+$/);
    assert.ok(s.name && s.summary);
    const p = defaultParams(s);
    const out = s.run(bars, p);
    assert.equal(out.target.length, bars.length);
    assert.ok(out.target.every((t) => t === null || t === 1 || t === 0 || t === -1));
    for (const o of out.overlays || []) assert.equal(o.values.length, bars.length);
    for (const pane of out.panes || []) for (const ser of pane.series) assert.equal(ser.values.length, bars.length);
    const r = runBacktest(bars, s, p, { allowShort: true });
    assert.ok(r.trades.length > 0, 'produces trades on a random walk');
  });

  test(`${s.id}: target[i] depends only on bars[0..i] (no look-ahead)`, () => {
    const p = defaultParams(s);
    const full = s.run(bars, p).target;
    for (const k of [250, 501, 777]) {
      const part = s.run(bars.slice(0, k), p).target;
      assert.deepEqual(part, full.slice(0, k), `prefix ${k}`);
    }
  });
}

const plateau = [...Array(12).fill(100), 104, 108, 112, 116, 112, 104, 96, 88, 84, 84];

test('SMA cross holds the side of the fast average and says nothing when the averages are equal', () => {
  const t = getStrategy('sma-cross').run(barsFromCloses(plateau, 0), { fast: 2, slow: 4 }).target;
  assert.deepEqual(t.slice(0, 12), Array(12).fill(null));
  // Bar 12: SMA2 = 102, SMA4 = 101. Bar 17: SMA2 = 108, SMA4 = 111. Bar 16 is 114 against 112.
  assert.equal(t[12], 1);
  assert.equal(t[16], 1);
  assert.equal(t[17], -1);
  assert.deepEqual([...new Set(getStrategy('sma-cross').run(barsFromCloses(plateau), { fast: 9, slow: 4 }).target)], [null]);
});

test('Donchian enters past the earlier channel only, leaves on the shorter one, and stays out until a new break', () => {
  const closes = [10, 11, 12, 11, 10, 11, 13, 14, 13, 12, 13, 9, 9];
  const t = getStrategy('donchian-breakout').run(barsFromCloses(closes, 0), { entry: 4, exit: 2 }).target;
  // Bar 6 (13) breaks the 12 high of bars 2-5. Bar 9 (12) breaks the 13 low of bars 7-8.
  // Bar 11 (9) breaks the 12 low of bars 7-10 and reverses to short.
  assert.deepEqual(t, [null, null, null, null, 0, 0, 1, 1, 1, 0, 0, -1, -1]);
});

test('RSI reversion buys the oversold close and leaves above the exit level; the filter gates entries only', () => {
  const closes = [100, 101, 102, 103, 104, 105, 101, 97, 99, 101, 101];
  const run = (params) => getStrategy('rsi-reversion').run(barsFromCloses(closes), { length: 2, oversold: 25, exit: 60, trend: 0, ...params }).target;
  const t = run({});
  assert.equal(t[6], 1, 'Wilder RSI(2) after +1, -4 is 20');
  assert.equal(t[7], 1);
  assert.equal(t[9], 0, 'out once RSI closes above 60');
  assert.equal(run({ trend: 6 })[6], 0, 'below the six-bar average, so the filter blocks the long');
});

test('presets and sensitivity axes stay inside the declared parameters', () => {
  for (const s of STRATEGIES) {
    const keys = new Set(s.params.map((p) => p.key));
    assert.ok(s.zh && s.notes.entry && s.notes.exit && s.notes.caution, s.id);
    for (const preset of s.presets) {
      const p = { ...defaultParams(s), ...preset.params };
      assert.deepEqual(normaliseParams(s, p), p, `${s.id} ${preset.id}`);
      assert.equal(s.check?.(p) || '', '', `${s.id} ${preset.id}`);
    }
    for (const axis of [s.sensitivity.x, s.sensitivity.y]) {
      assert.ok(keys.has(axis.key));
      for (const v of axis.values) assert.equal(normaliseParams(s, { [axis.key]: v })[axis.key], v);
    }
  }
});

test('normaliseParams clamps numbers, coerces booleans and rejects unknown options', () => {
  const s = getStrategy('td-sequential');
  const p = normaliseParams(s, { lookback: '99', perfectOnly: 'true', entry: 'nope' });
  assert.equal(p.lookback, 10);
  assert.equal(p.perfectOnly, true);
  assert.equal(p.entry, 'setup9');
  assert.equal(getStrategy('missing').id, 'td-sequential');
});
