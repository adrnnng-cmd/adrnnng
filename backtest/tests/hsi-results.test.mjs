import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NOT_COMPUTED,
  NOT_SUPERTREND,
  OUTSIDE_RANGE,
  prepareHsiLookup,
  presetBounds,
  resultBundleKey,
  comboKey,
  encodeBundle,
  decodeBundleBytes,
  scoreStored,
  lookupHsiResult,
  scoreSiblings,
  resetHsiResultCache,
  ResultMissing,
} from '../providers/hsi-results.js';
import { hsiResultKey, serveHsiResult } from '../../functions/backtest/data/hsi/v1/results/[slug]/[file].js';

const now = new Date('2026-10-23T00:00:00Z');
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const fast = {
  strategy: 'atr-supertrend',
  entryTimeframe: '5m',
  exitTimeframe: '5m',
  atrLength: 10,
  exitAtrLength: 10,
  entryRule: 'clock',
  clock: '09:30',
  exitRule: 'reenter',
  factor: 2.5,
  smoothing: 2,
  confirm: 'none',
  flattenEod: true,
  sessionMode: 'year',
  year: 'all',
  costPoints: 6,
};

function sampleBundle() {
  return {
    entryTimeframe: 5,
    atrLength: 14,
    days: ['2024-03-04', '2024-03-05', '2025-01-02'],
    rows: {
      '5:14:clock:09:30:reenter': {
        g: [10, 5, 7],
        t: [8, 1, 2],
        w: [2, 1, 2],
        gw: [30, 5, 7],
        gl: [20, 0, 0],
        h: [8, 1, 4],
        mn: [0, 0, 0],
        hours: { all: [[9, 4, 2, 10]], years: { 2024: [[9, 4, 2, 10]] } },
      },
      '5:10:clock:09:30:reenter': {
        g: [1, 1, 1],
        t: [1, 1, 1],
        w: [1, 1, 1],
        gw: [1, 1, 1],
        gl: [0, 0, 0],
        h: [1, 1, 1],
        mn: [0, 0, 0],
        hours: { all: [], years: {} },
      },
    },
  };
}

test('Fast Response names the lab key and combo', () => {
  const spec = prepareHsiLookup(fast, now);
  assert.equal(spec.ok, true);
  assert.equal(spec.key, 'v1/results/5m-10/all.json.gz');
  assert.equal(spec.key, resultBundleKey(5, 10));
  assert.equal(spec.combo, '5:10:clock:09:30:reenter');
  assert.equal(spec.combo, comboKey({ exitTimeframe: 5, exitAtrLength: 10, entryRule: 'clock', clock: '09:30', exitRule: 'reenter' }));
  assert.equal(spec.range, 'all');
  assert.equal(spec.from, '2020-01-02');
  assert.equal(spec.to, '2026-10-23');
});

function dayRow(gross, trades, wins, grossWin, grossLoss, hold) {
  return {
    g: [gross],
    t: [trades],
    w: [wins],
    gw: [grossWin],
    gl: [grossLoss],
    h: [hold],
    mn: [0],
    hours: { all: [], years: {} },
  };
}

test('30m and 1h name the same bundle and combo shape', () => {
  const half = prepareHsiLookup({ ...fast, entryTimeframe: '30m', exitTimeframe: '30m' }, now);
  assert.equal(half.ok, true);
  assert.equal(half.entryTimeframe, 30);
  assert.equal(half.exitTimeframe, 30);
  assert.equal(half.key, 'v1/results/30m-10/all.json.gz');
  assert.equal(half.key, resultBundleKey('30m', 10));
  assert.equal(half.key, resultBundleKey(30, 10));
  assert.equal(half.combo, '30:10:clock:09:30:reenter');
  assert.equal(half.combo, comboKey({ exitTimeframe: '30m', exitAtrLength: 10, entryRule: 'clock', clock: '09:30', exitRule: 'reenter' }));

  const hour = prepareHsiLookup({ ...fast, entryTimeframe: '1h', exitTimeframe: '1h' }, now);
  assert.equal(hour.ok, true);
  assert.equal(hour.entryTimeframe, 60);
  assert.equal(hour.exitTimeframe, 60);
  assert.equal(hour.key, 'v1/results/60m-10/all.json.gz');
  assert.equal(hour.key, resultBundleKey('1h', 10));
  assert.equal(hour.key, resultBundleKey('60m', 10));
  assert.equal(hour.key, resultBundleKey(60, 10));
  assert.equal(hour.combo, '60:10:clock:09:30:reenter');
  assert.equal(hour.combo, comboKey({ exitTimeframe: '1h', exitAtrLength: 10, entryRule: 'clock', clock: '09:30', exitRule: 'reenter' }));

  for (const entry of [30, '30', '30m']) {
    const spec = prepareHsiLookup({ ...fast, entryTimeframe: entry, exitTimeframe: '30m' }, now);
    assert.equal(spec.ok, true, String(entry));
    assert.equal(spec.entryTimeframe, 30, String(entry));
    assert.equal(spec.key, 'v1/results/30m-10/all.json.gz', String(entry));
  }
  for (const entry of [60, '60', '60m', '1h']) {
    const spec = prepareHsiLookup({ ...fast, entryTimeframe: entry, exitTimeframe: '1h' }, now);
    assert.equal(spec.ok, true, String(entry));
    assert.equal(spec.entryTimeframe, 60, String(entry));
    assert.equal(spec.exitTimeframe, 60, String(entry));
    assert.equal(spec.key, 'v1/results/60m-10/all.json.gz', String(entry));
    assert.equal(spec.combo, '60:10:clock:09:30:reenter', String(entry));
  }

  const split = prepareHsiLookup({
    ...fast,
    entryTimeframe: '30m',
    exitTimeframe: '1h',
    atrLength: 12,
    exitAtrLength: 14,
    entryRule: 'flip',
    exitRule: 'flat',
  }, now);
  assert.equal(split.ok, true);
  assert.equal(split.clock, null);
  assert.equal(split.key, 'v1/results/30m-12/all.json.gz');
  assert.equal(split.combo, '60:14:flip:-:flat');

  const sameTf = prepareHsiLookup({
    ...fast,
    entryTimeframe: '1h',
    exitTimeframe: '1h',
    atrLength: 12,
    exitAtrLength: 14,
  }, now);
  assert.equal(sameTf.ok, false);
  assert.equal(sameTf.message, NOT_COMPUTED);
  assert.equal(sameTf.key, undefined);

  for (const patch of [
    { entryTimeframe: '30m', exitTimeframe: '30m', atrLength: 9 },
    { entryTimeframe: '1h', exitTimeframe: '1h', confirm: 'daily' },
    { entryTimeframe: '30m', exitTimeframe: '30m', flattenEod: false },
    { entryTimeframe: '1h', exitTimeframe: '1h', factor: 3 },
    { entryTimeframe: '30m', exitTimeframe: '30m', smoothing: 3 },
    { entryTimeframe: '1h', exitTimeframe: '1h', entryRule: 'signal' },
    { entryTimeframe: '30m', exitTimeframe: '2h' },
    { entryTimeframe: '15m', exitTimeframe: '30m' },
  ]) {
    const spec = prepareHsiLookup({ ...fast, ...patch }, now);
    assert.equal(spec.ok, false, JSON.stringify(patch));
    assert.equal(spec.message, NOT_COMPUTED, JSON.stringify(patch));
    assert.equal(spec.key, undefined, JSON.stringify(patch));
  }
});

test('a combo outside the grid does not name a key', () => {
  assert.equal(prepareHsiLookup({ ...fast, atrLength: 9 }, now).ok, false);
  assert.equal(prepareHsiLookup({ ...fast, confirm: 'daily' }, now).message, NOT_COMPUTED);
  assert.equal(prepareHsiLookup({ ...fast, flattenEod: false }, now).message, NOT_COMPUTED);
  assert.equal(prepareHsiLookup({ ...fast, factor: 3 }, now).message, NOT_COMPUTED);
  assert.equal(prepareHsiLookup({ ...fast, strategy: 'td-sequential' }, now).message, NOT_SUPERTREND);
  const quarter = prepareHsiLookup({ ...fast, entryTimeframe: '15m', exitTimeframe: '15m' }, now);
  assert.equal(quarter.ok, false);
  assert.equal(quarter.message, NOT_COMPUTED);
  assert.equal(quarter.key, undefined);
  assert.equal(prepareHsiLookup({ ...fast, sessionMode: 'year', year: '2024' }, now).ok, true);
  assert.equal(prepareHsiLookup({ ...fast, sessionMode: 'year', year: '2024' }, now).from, '2024-01-01');
  assert.equal(prepareHsiLookup({ ...fast, sessionMode: 'year', year: '2024' }, now).to, '2024-12-31');
});

test('stored points match the lab cost rules, including a single year', async () => {
  const raw = encodeBundle({
    entryTimeframe: 5,
    atrLength: 14,
    days: ['2024-03-04', '2024-03-05'],
    rows: {
      '5:14:clock:09:30:reenter': {
        g: [10, 5],
        t: [8, 1],
        w: [2, 1],
        gw: [30, 5],
        gl: [20, 0],
        h: [8, 1],
        mn: [0, 0],
        hours: { all: [[9, 4, 2, 10]], years: {} },
      },
    },
  });
  const decoded = await decodeBundleBytes(gzipSync(raw));
  const spec = prepareHsiLookup({
    ...fast,
    entryTimeframe: 5,
    atrLength: 14,
    exitAtrLength: 14,
    sessionMode: 'dates',
    from: '2024-03-04',
    to: '2024-03-05',
    costPoints: 6,
  }, now);
  const scored = scoreStored(decoded, spec);
  assert.equal(scored.metrics.grossPoints, 15);
  assert.equal(scored.metrics.netPoints, -39);
  assert.equal(scored.metrics.profitFactor, 0.3158);
  assert.equal(scored.metrics.winRate, Number((2 / 9).toFixed(4)));
  assert.equal(scored.byYear[0].netPoints, -39);
  assert.equal(scored.equity.length, 2);
});

test('lookup fetches only the one bundle and slices the selected year', async () => {
  resetHsiResultCache();
  const gz = gzipSync(encodeBundle(sampleBundle()));
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    if (String(url).endsWith('v1/results/5m-14/all.json.gz')) {
      return { status: 200, ok: true, arrayBuffer: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength) };
    }
    return { status: 404, ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  const year = await lookupHsiResult({
    ...fast,
    atrLength: 14,
    exitAtrLength: 14,
    sessionMode: 'year',
    year: '2024',
    costPoints: 6,
  }, { base: 'https://bars.example/', fetchImpl, now });
  assert.deepEqual(urls, ['https://bars.example/v1/results/5m-14/all.json.gz']);
  assert.equal(year.metrics.trades, 9);
  assert.equal(year.byYear.length, 1);
  assert.equal(year.byYear[0].year, '2024');
  assert.ok(!urls.some((url) => url.includes('.bin')));

  const again = await lookupHsiResult({
    ...fast,
    atrLength: 14,
    exitAtrLength: 14,
    sessionMode: 'year',
    year: 'all',
    costPoints: 0,
  }, { base: 'https://bars.example/', fetchImpl, now });
  assert.equal(urls.length, 1);
  assert.equal(again.metrics.trades, 11);
  assert.equal(again.byYear.length, 2);

  await assert.rejects(
    () => lookupHsiResult({
      ...fast,
      atrLength: 14,
      exitAtrLength: 14,
      exitRule: 'flat',
      sessionMode: 'year',
      year: 'all',
    }, { base: 'https://bars.example/', fetchImpl, now }),
    (err) => err instanceof ResultMissing && err.message === NOT_COMPUTED,
  );
  assert.equal(urls.length, 1);
});

test('a 30m lookup fetches the stored bundle and does not replay bars', async () => {
  resetHsiResultCache();
  const gz = gzipSync(encodeBundle({
    entryTimeframe: 30,
    atrLength: 10,
    days: ['2024-03-04'],
    rows: {
      '30:10:clock:09:30:reenter': dayRow(12, 3, 2, 18, 6, 90),
    },
  }));
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    if (String(url).endsWith('v1/results/30m-10/all.json.gz')) {
      return { status: 200, ok: true, arrayBuffer: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength) };
    }
    return { status: 404, ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  const view = await lookupHsiResult({
    ...fast,
    entryTimeframe: '30m',
    exitTimeframe: '30m',
    sessionMode: 'dates',
    from: '2024-03-04',
    to: '2024-03-04',
    costPoints: 6,
  }, { base: 'https://bars.example/', fetchImpl, now });
  assert.deepEqual(urls, ['https://bars.example/v1/results/30m-10/all.json.gz']);
  assert.equal(view.params.entryTimeframe, 30);
  assert.equal(view.params.exitTimeframe, 30);
  assert.equal(view.combo, '30:10:clock:09:30:reenter');
  assert.equal(view.metrics.trades, 3);
  assert.equal(view.metrics.grossPoints, 12);
  assert.equal(view.metrics.netPoints, -6);
  assert.ok(!urls.some((url) => url.includes('.bin') || url.includes('/1m/')));

  resetHsiResultCache();
  const hourUrls = [];
  const hourFetch = async (url) => {
    hourUrls.push(String(url));
    return { status: 404, ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  await assert.rejects(
    () => lookupHsiResult({
      ...fast,
      entryTimeframe: '1h',
      exitTimeframe: '1h',
    }, { base: 'https://bars.example/', fetchImpl: hourFetch, now }),
    (err) => err instanceof ResultMissing && err.message === NOT_COMPUTED,
  );
  assert.deepEqual(hourUrls, ['https://bars.example/v1/results/60m-10/all.json.gz']);
});

test('a missing bundle or combo is not computed, and a bad combo is not fetched', async () => {
  resetHsiResultCache();
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    return { status: 404, ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  await assert.rejects(
    () => lookupHsiResult({ ...fast, atrLength: 9 }, { base: 'https://bars.example/', fetchImpl, now }),
    (err) => {
      assert.equal(err instanceof ResultMissing, true);
      assert.equal(err.message, NOT_COMPUTED);
      return true;
    },
  );
  assert.equal(urls.length, 0);

  await assert.rejects(
    () => lookupHsiResult(fast, { base: 'https://bars.example/', fetchImpl, now }),
    (err) => err instanceof ResultMissing && err.message === NOT_COMPUTED,
  );
  assert.deepEqual(urls, ['https://bars.example/v1/results/5m-10/all.json.gz']);
});

test('custom dates slice the all bundle even when year is still all', async () => {
  resetHsiResultCache();
  assert.equal(presetBounds(1, now).from, '2025-10-23');
  assert.equal(presetBounds(1, now).to, '2026-10-23');
  assert.equal(presetBounds(null, now).from, '2020-01-02');
  assert.equal(presetBounds(20, now).from, '2020-01-02');
  const inverted = prepareHsiLookup({ ...fast, sessionMode: 'dates', year: 'all', from: '2024-04-01', to: '2024-03-01' }, now);
  assert.equal(inverted.ok, false);
  assert.equal(inverted.message, OUTSIDE_RANGE);

  const gz = gzipSync(encodeBundle(sampleBundle()));
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    if (String(url).endsWith('v1/results/5m-14/all.json.gz')) {
      return { status: 200, ok: true, arrayBuffer: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength) };
    }
    return { status: 404, ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  const view = await lookupHsiResult({
    ...fast,
    atrLength: 14,
    exitAtrLength: 14,
    sessionMode: 'dates',
    year: 'all',
    from: '2024-03-05',
    to: '2024-03-05',
    costPoints: 0,
  }, { base: 'https://bars.example/', fetchImpl, now });
  assert.deepEqual(urls, ['https://bars.example/v1/results/5m-14/all.json.gz']);
  assert.equal(view.metrics.sessionDays, 1);
  assert.equal(view.equity.length, 1);
  assert.equal(view.equity[0].date, '2024-03-05');
  assert.equal(view.params.from, '2024-03-05');
  assert.equal(view.params.to, '2024-03-05');

  const all = await lookupHsiResult({
    ...fast,
    atrLength: 14,
    exitAtrLength: 14,
    sessionMode: 'year',
    year: 'all',
    costPoints: 0,
  }, { base: 'https://bars.example/', fetchImpl, now });
  assert.equal(urls.length, 1);
  assert.equal(all.metrics.sessionDays, 3);
});

test('the results function serves the bundle key and refuses anything else', async () => {
  assert.equal(hsiResultKey('5m-10', 'all.json.gz'), 'v1/results/5m-10/all.json.gz');
  assert.equal(hsiResultKey('1m-14', '2024.json.gz'), 'v1/results/1m-14/2024.json.gz');
  assert.equal(hsiResultKey('30m-10', 'all.json.gz'), 'v1/results/30m-10/all.json.gz');
  assert.equal(hsiResultKey('60m-14', '2024.json.gz'), 'v1/results/60m-14/2024.json.gz');
  assert.equal(hsiResultKey('1h-10', 'all.json.gz'), null);
  assert.equal(hsiResultKey('15m-10', 'all.json.gz'), null);
  assert.equal(hsiResultKey('5m-9', 'all.json.gz'), null);
  assert.equal(hsiResultKey('5m-10', '../secret.json.gz'), null);

  const gz = gzipSync(encodeBundle(sampleBundle()));
  const calls = [];
  const kv = {
    async get(key, options) {
      calls.push(key);
      if (key !== 'v1/results/5m-14/all.json.gz') return null;
      if (options?.type === 'arrayBuffer') return gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength);
      return new Blob([gz]).stream();
    },
  };
  const res = await serveHsiResult({ method: 'GET', slug: '5m-14', file: 'all.json.gz', kv });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/gzip');
  assert.match(res.headers.get('cache-control'), /max-age=300/);
  const scored = scoreStored(await decodeBundleBytes(new Uint8Array(await res.arrayBuffer())), prepareHsiLookup({
    ...fast,
    atrLength: 14,
    exitAtrLength: 14,
    sessionMode: 'year',
    year: '2024',
    costPoints: 6,
  }, now));
  assert.equal(scored.metrics.trades, 9);

  const missing = await serveHsiResult({ method: 'GET', slug: '5m-10', file: 'all.json.gz', kv });
  assert.equal(missing.status, 404);
  const odd = await serveHsiResult({ method: 'GET', slug: 'notes', file: 'all.json.gz', kv });
  assert.equal(odd.status, 404);
  const quarter = await serveHsiResult({ method: 'GET', slug: '15m-10', file: 'all.json.gz', kv });
  assert.equal(quarter.status, 404);
  const half = await serveHsiResult({ method: 'GET', slug: '30m-12', file: 'all.json.gz', kv });
  assert.equal(half.status, 404);
  const hour = await serveHsiResult({ method: 'GET', slug: '60m-10', file: 'all.json.gz', kv });
  assert.equal(hour.status, 404);
  assert.deepEqual(calls, [
    'v1/results/5m-14/all.json.gz',
    'v1/results/5m-10/all.json.gz',
    'v1/results/30m-12/all.json.gz',
    'v1/results/60m-10/all.json.gz',
  ]);

  const text = readFileSync(join(root, 'functions/backtest/data/hsi/v1/results/[slug]/[file].js'), 'utf8');
  const page = readFileSync(join(root, 'backtest/providers/hsi-results.js'), 'utf8');
  assert.doesNotMatch(text + page, /\byahoo\b|\bfutu\b/i);
});

function packFetch(days) {
  const row = (g) => ({ g: days.map(() => g), t: days.map(() => 1), w: days.map(() => 1), gw: days.map(() => g), gl: days.map(() => 0), h: days.map(() => 5), mn: days.map(() => 0), hours: { all: [[9, days.length, days.length, g * days.length]], years: { 2024: [[9, 2, 2, g * 2]] } } });
  const bytes = gzipSync(encodeBundle({ entryTimeframe: 5, atrLength: 10, days, rows: { '5:10:clock:09:30:reenter': row(10), '5:10:flip:-:flat': row(20) } }));
  return async () => ({ status: 200, ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
}

test('dates come from the pack: presets, all, a part year, and a range past the end', async () => {
  resetHsiResultCache();
  const opts = { fetchImpl: packFetch(['2023-06-01', '2024-03-04', '2024-03-05', '2026-10-27']), base: 'https://bars.example/', now: new Date('2026-12-23T00:00:00Z') };
  const all = await lookupHsiResult(fast, opts);
  assert.deepEqual(all.coverage, { first: '2023-06-01', last: '2026-10-27', sessionDays: 4 });
  assert.equal(all.params.from, '2023-06-01');
  assert.equal(all.params.to, '2026-10-27', 'not the day the page was opened');
  assert.deepEqual(all.daily.map((d) => [d.date, d.net]), [['2023-06-01', 4], ['2024-03-04', 4], ['2024-03-05', 4], ['2026-10-27', 4]]);
  assert.equal(all.metrics.avgNetPoints, 4);

  const preset = await lookupHsiResult({ ...fast, presetYears: 1 }, opts);
  assert.equal(preset.params.from, '2025-10-27', 'one year back from the last session');
  assert.equal(preset.metrics.sessionDays, 1);

  const dates = { ...fast, sessionMode: 'dates' };
  const year = await lookupHsiResult({ ...dates, from: '2024-01-01', to: '2024-12-31' }, opts);
  assert.equal(year.byEntryHour.length, 1, 'custom dates that cover a whole stored year keep its hours');
  assert.equal((await lookupHsiResult({ ...dates, from: '2024-03-05', to: '2024-12-31' }, opts)).byEntryHour.length, 0);
  assert.equal((await lookupHsiResult({ ...dates, from: '2020-01-02', to: '2026-12-23' }, opts)).byEntryHour.length, 1);
  await assert.rejects(lookupHsiResult({ ...dates, from: '2026-11-01', to: '2026-12-01' }, opts), { message: OUTSIDE_RANGE });
  await assert.rejects(lookupHsiResult({ ...dates, from: '2025-01-01', to: '2025-12-31' }, opts), { message: OUTSIDE_RANGE }, 'no stored session inside');
});

test('sibling rules are scored from the loaded pack on the same dates and cost', async () => {
  resetHsiResultCache();
  let calls = 0;
  const load = packFetch(['2024-03-04', '2024-03-05']);
  const view = await lookupHsiResult(fast, { base: 'https://bars.example/', now, fetchImpl: (...a) => { calls += 1; return load(...a); } });
  const [same, flip, missing] = scoreSiblings(view, [
    { entryRule: 'clock', clock: '09:30', exitRule: 'reenter' },
    { entryRule: 'flip', clock: null, exitRule: 'flat' },
    { entryRule: 'flip', clock: null, exitRule: 'reverse' },
  ]);
  assert.equal(same.netPoints, view.metrics.netPoints);
  assert.equal(flip.netPoints, 2 * (20 - 6));
  assert.equal(missing, null);
  assert.equal(calls, 1);
});
