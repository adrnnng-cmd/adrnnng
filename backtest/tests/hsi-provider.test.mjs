import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeHsiYear, decodeHsiYear, hsiObjectKey, HSI_ARCHIVE } from '../providers/hsi-archive.js';
import { loadHsiFutures, loadHsiTape, loadHsiDaily, BarsPending, HSI_BARS_BINDING, HSI_BARS_ENV } from '../providers/hsi-futures.js';

const bars = [
  { time: '2024-06-03T09:15:00', open: 18000, high: 18010, low: 17990, close: 18005, volume: 12 },
  { time: '2024-06-03T09:16:00', open: 18005, high: 18020, low: 18000, close: 18015, volume: 8 },
];

test('year packs round-trip and name the public bind', () => {
  const bytes = encodeHsiYear(bars, 2024);
  const back = decodeHsiYear(bytes);
  assert.deepEqual(back, bars.map((b) => ({ ...b, volume: b.volume })));
  assert.equal(hsiObjectKey(2024), 'v1/1m/2024.bin');
  assert.equal(hsiObjectKey(2025), 'v1/1m/2025.bin');
  assert.equal(hsiObjectKey(2026), 'v1/1m/2026v2.bin');
  assert.equal(HSI_ARCHIVE.manifestKey, 'v1/1m/manifest-v2.json');
  assert.equal(HSI_ARCHIVE.binding, 'HSI_BARS');
  assert.equal(HSI_ARCHIVE.prefix, 'v1/1m/');
  assert.equal(HSI_BARS_BINDING, 'HSI_BARS');
  assert.ok(HSI_BARS_ENV.includes('HSI_BARS_URL'));
  assert.ok(HSI_BARS_ENV.includes('HSI_BARS_BASE'));
});

test('a missing public store is a clean bars-pending error', async () => {
  const fetchImpl = async () => ({ status: 404, ok: false, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) });
  await assert.rejects(() => loadHsiFutures({ base: 'https://bars.example/', fetchImpl }), (err) => {
    assert.equal(err instanceof BarsPending, true);
    assert.equal(err.code, 'bars-pending');
    assert.doesNotMatch(err.message, /\byahoo\b|\bfutu\b/i);
    return true;
  });
});

test('load reads a published year pack from the public base', async () => {
  const bytes = encodeHsiYear(bars, 2024);
  const manifest = JSON.stringify({ objects: [{ year: 2024, key: 'v1/1m/2024.bin' }] });
  const fetchImpl = async (url) => {
    if (String(url).endsWith('v1/1m/manifest-v2.json')) return { status: 200, ok: true, text: async () => manifest };
    if (String(url).endsWith('2024.bin')) return { status: 200, ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
    return { status: 404, ok: false, text: async () => '' };
  };
  const loaded = await loadHsiFutures({ base: 'https://bars.example/', fetchImpl });
  assert.equal(loaded.symbol, 'HSImain');
  assert.equal(loaded.resolution, '1m');
  assert.equal(loaded.bars.length, 2);
  assert.equal(loaded.bars[1].close, 18015);
  assert.equal(loaded.source.name, '恒指期貨');
  assert.equal(loaded.sample, false);
});

test('load fetches manifest-v2, a plain year pack, and the 2026 v2 pack', async () => {
  const older = [{ time: '2025-06-03T09:15:00', open: 18000, high: 18010, low: 17990, close: 18005, volume: 12 }];
  const current = [{ time: '2026-12-01T03:00:00', open: 19000, high: 19010, low: 18990, close: 19005, volume: 4 }];
  const olderBytes = encodeHsiYear(older, 2025);
  const currentBytes = encodeHsiYear(current, 2026);
  const manifest = JSON.stringify({
    objects: [
      { year: 2025, key: 'v1/1m/2025.bin' },
      { year: 2026, key: 'v1/1m/2026v2.bin' },
    ],
  });
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    const path = String(url);
    if (path.endsWith('v1/1m/manifest-v2.json')) return { status: 200, ok: true, text: async () => manifest };
    if (path.endsWith('v1/1m/2025.bin')) {
      return { status: 200, ok: true, arrayBuffer: async () => olderBytes.buffer.slice(olderBytes.byteOffset, olderBytes.byteOffset + olderBytes.byteLength) };
    }
    if (path.endsWith('v1/1m/2026v2.bin')) {
      return { status: 200, ok: true, arrayBuffer: async () => currentBytes.buffer.slice(currentBytes.byteOffset, currentBytes.byteOffset + currentBytes.byteLength) };
    }
    return { status: 404, ok: false, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
  };
  const loaded = await loadHsiFutures({ base: 'https://bars.example/', fetchImpl });
  assert.deepEqual(urls, [
    'https://bars.example/v1/1m/manifest-v2.json',
    'https://bars.example/v1/1m/2025.bin',
    'https://bars.example/v1/1m/2026v2.bin',
  ]);
  assert.equal(loaded.resolution, '1m');
  assert.deepEqual(loaded.bars.map((bar) => bar.time), ['2025-06-03T09:15:00', '2026-12-01T03:00:00']);
});

test('the daily loader fetches the daily file and no year pack', async () => {
  const urls = [];
  const csv = 'date,open,high,low,close,volume\n2024-01-02,18000,18010,17990,18005,12\n2024-01-03,18005,18020,18000,18015,8\n';
  const fetchImpl = async (url) => {
    urls.push(String(url));
    if (String(url).endsWith('v1/1d/HSImain.csv')) return { status: 200, ok: true, text: async () => csv, arrayBuffer: async () => new ArrayBuffer(0) };
    return { status: 404, ok: false, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
  };
  const loaded = await loadHsiDaily({ base: 'https://bars.example/', fetchImpl });
  assert.equal(loaded.resolution, '1d');
  assert.equal(loaded.bars.length, 2);
  assert.deepEqual(urls, ['https://bars.example/v1/1d/HSImain.csv']);
});

test('the tape cutoff is the latest stamp in the catalog, and unknown stays unknown', async () => {
  const reply = (body, status = 200) => async (url) => {
    assert.match(String(url), /v1\/1m\/manifest-v2\.json$/);
    return { status, ok: status === 200, text: async () => body };
  };
  const base = 'https://bars.example/';
  const objects = [{ year: 2026, to: '2026-12-01T03:00:00' }, { year: 2025, to: '2025-12-31T23:59:00' }];
  assert.deepEqual(await loadHsiTape({ base, fetchImpl: reply(JSON.stringify({ objects })) }), { last: '2026-12-01T03:00:00' });
  assert.equal(await loadHsiTape({ base, fetchImpl: reply('', 404) }), null);
  assert.equal(await loadHsiTape({ base, fetchImpl: reply('<html>') }), null);
  assert.equal(await loadHsiTape({ base, fetchImpl: reply('', 500) }), null);
});
