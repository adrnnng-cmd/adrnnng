import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, isLab, lockToMatrix, parseUrl, resolveRange, serialise, withRecipe } from '../ui/state.js';
import { EXIT_TIMEFRAMES, normaliseMatrix, ruleGrid } from '../composition/matrix.js';
import { RECIPES, getRecipe } from '../composition/recipes.js';
import { prepareHsiLookup } from '../providers/hsi-results.js';

const LAB_REDIRECT = '?strategy=atr-supertrend&symbol=HSImain&tf=5m&xtf=5m&entry=clock&clock=09:30&exit=reenter&recipe=fast-response&session=year&year=all';

test('a link round-trips, and defaults stay out of it', () => {
  assert.equal(serialise(initialState()), 'symbol=SPY&strategy=td-sequential&tf=1d&range=10y');
  for (const hash of [
    '#symbol=0700.HK',
    '#symbol=AAPL&strategy=sma-cross&p.fast=10&from=2020-01-01&short=1&bor=3&sl=8&adj=0',
    '#strategy=atr-supertrend&symbol=HSImain&tf=1h&xtf=1m&entry=flip&exit=reverse&xatr=12&cost=2.5&session=year&year=2024',
    LAB_REDIRECT,
  ]) {
    const first = parseUrl('', hash).state;
    const again = parseUrl('', `#${serialise(first)}`);
    assert.deepEqual(again.state, first, hash);
    assert.deepEqual(again.changes, []);
  }
});

test('the /hsi-lab/ query string opens Fast Response, and the hash wins over the query', () => {
  const { state, changes } = parseUrl(LAB_REDIRECT, '');
  assert.equal(state.recipe, 'fast-response');
  assert.equal(state.symbol, 'HSImain');
  assert.equal(state.costPoints, 6);
  assert.deepEqual(changes, []);
  assert.equal(parseUrl('?symbol=AAPL', '#symbol=msft').state.symbol, 'MSFT');
});

test('bad link values fall back instead of reaching the engine', () => {
  const { state } = parseUrl('', '#symbol=SPY&strategy=nope&tf=15m&comm=-4&cap=abc&from=yesterday&cost=999&year=20x4&p.setupLength=-3');
  assert.equal(state.strategy, 'td-sequential');
  assert.equal(state.tf, '1d');
  assert.equal(state.commission, 0);
  assert.equal(state.capital, 10000);
  assert.equal(state.preset, '10y');
  assert.equal(state.year, 'all');
  assert.ok(state.params.setupLength > 0);
});

test('an old link with settings the matrix never stored is moved, and every move is named', () => {
  const { state, changes } = parseUrl('', '#strategy=atr-supertrend&symbol=HSImain&tf=5m&xtf=1h&p.atrLength=20&p.factor=3&flat=0&confirm=daily');
  assert.equal(state.exitTf, '5m');
  assert.equal(state.params.atrLength, 14);
  assert.equal(state.params.factor, 2.5);
  assert.equal(state.confirm, 'none');
  assert.equal(state.flattenEod, true);
  assert.equal(changes.length, 5);
  assert.deepEqual(parseUrl('', '#recipe=daily-confirm').changes, ['日線確認已關閉']);
});

test('daily runs are never touched by the matrix rules', () => {
  const daily = { ...initialState(), strategy: 'atr-supertrend', params: { atrLength: 30, factor: 4, smoothing: 1 } };
  assert.equal(isLab(daily), false);
  assert.deepEqual(lockToMatrix(daily), { state: daily, changes: [] });
  assert.equal(isLab({ ...withRecipe(daily, 'fast-response'), provider: 'csv' }), false, 'a local file never reads the matrix');
});

test('everything the lab offers is a combination the lookup accepts', () => {
  const now = new Date('2026-12-23T00:00:00Z');
  for (const [tf, exits] of Object.entries(EXIT_TIMEFRAMES)) for (const exitTf of exits) {
    for (const row of ruleGrid().rows) for (const col of ruleGrid().cols) {
      const spec = { tf, exitTf, params: { atrLength: 12, factor: 2.5, smoothing: 2 }, exitAtr: 12, entryRule: row.entryRule, clock: row.clock || '09:30', exitRule: col.exitRule, confirm: 'none', flattenEod: true };
      assert.deepEqual(normaliseMatrix(spec).changes, []);
      const found = prepareHsiLookup({ entryTimeframe: tf, exitTimeframe: exitTf, atrLength: 12, exitAtrLength: 12, entryRule: spec.entryRule, clock: spec.clock, exitRule: spec.exitRule, sessionMode: 'year', year: 'all' }, now);
      assert.equal(found.ok, true, JSON.stringify(spec));
    }
  }
  for (const r of RECIPES) {
    assert.equal(lockToMatrix(withRecipe(initialState(), r.id)).changes.length === 0, r.stored, r.id);
  }
  assert.equal(getRecipe('daily-confirm').stored, false);
});

test('ranges end on the last bar, not on today', () => {
  const s = initialState();
  assert.deepEqual(resolveRange({ ...s, preset: '1y' }, '2000-01-03', '2026-12-21'), { from: '2025-12-21', to: '2026-12-21' });
  assert.deepEqual(resolveRange({ ...s, preset: '20y' }, '2020-05-01', '2026-12-21'), { from: '2020-05-01', to: '2026-12-21' });
  assert.deepEqual(resolveRange({ ...s, preset: 'max' }, '2000-01-03', '2026-12-21'), { from: '2000-01-03', to: '2026-12-21' });
  assert.deepEqual(resolveRange({ ...s, sessionMode: 'year', year: '2026' }, '2000-01-03', '2026-12-21'), { from: '2026-01-01', to: '2026-12-21' });
  assert.deepEqual(resolveRange({ ...s, preset: 'custom', from: '2024-02-01', to: '2030-01-01' }, '2000-01-03', '2026-12-21'), { from: '2024-02-01', to: '2026-12-21' });
});
