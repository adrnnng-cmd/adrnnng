// HSI futures bars. Same shape as the daily catalog provider: load() returns
// { symbol, name, currency, bars, source, sample }.
//
// The year packs are not in git. A Pages Function reads the HSI_BARS KV binding
// and serves them at this provider's default base, /backtest/data/hsi/. A 404
// from that path still becomes BarsPending.
//
// Bind and env (never shown as a vendor on the page):
//   HSI_BARS       Cloudflare binding name for the bar bucket (R2 or KV)
//   HSI_BARS_URL   public base URL a worker or the page should fetch
//   HSI_BARS_BASE  same, read in the browser from window.__HSI_BARS_BASE
//                  or <meta name="hsi-bars-base" content="https://…/">
//   prefix         v1/1m/   year packs v1/1m/YYYY.bin (2026 is v1/1m/2026v2.bin) and v1/1m/manifest-v2.json
//   daily          v1/1d/HSImain.csv  page load for daily, weekly, and monthly
//   static fallback  /backtest/data/hsi/  (this provider's default base)

import { parseCsv } from '../engine/bars.js';
import { HSI_FUTURES } from '../symbols.js';
import { decodeHsiYear, HSI_ARCHIVE, hsiObjectKey } from './hsi-archive.js';

export const HSI_BARS_BINDING = HSI_ARCHIVE.binding;
export const HSI_BARS_PREFIX = HSI_ARCHIVE.prefix;
export const HSI_BARS_ENV = Object.freeze(['HSI_BARS', 'HSI_BARS_URL', 'HSI_BARS_BASE']);

export const HSI_BARS_MISSING = '本站未有恒指期貨日線數據。';

export class BarsPending extends Error {
  constructor(message) {
    super(message || HSI_BARS_MISSING);
    this.name = 'BarsPending';
    this.code = 'bars-pending';
  }
}

function joinUrl(base, path) {
  return `${String(base).replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export function hsiBarsBase(doc = globalThis.document, win = globalThis) {
  const meta = doc?.querySelector?.('meta[name="hsi-bars-base"]')?.getAttribute('content');
  if (meta) return meta;
  if (win?.__HSI_BARS_BASE) return win.__HSI_BARS_BASE;
  return new URL('../data/hsi/', import.meta.url).href;
}

async function fetchBytes(fetchImpl, url) {
  const res = await fetchImpl(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`恒指期貨數據讀取失敗 (HTTP ${res.status})`);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

async function fetchText(fetchImpl, url) {
  const res = await fetchImpl(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`恒指期貨數據讀取失敗 (HTTP ${res.status})`);
  return res.text();
}

function manifestYears(manifest) {
  const objects = manifest?.objects || manifest?.years || [];
  const years = [];
  for (const row of objects) {
    const year = Number(row.year ?? row);
    if (Number.isInteger(year)) years.push(year);
  }
  return [...new Set(years)].sort((a, b) => a - b);
}

/**
 * Load HSI futures bars from a public base. `fetchImpl` is injectable for tests.
 * Returns 1-minute bars when year packs exist, otherwise daily bars from v1/1d/.
 */
export async function loadHsiFutures({ base, fetchImpl = globalThis.fetch } = {}) {
  const root = base || hsiBarsBase();
  const manifestText = await fetchText(fetchImpl, joinUrl(root, HSI_ARCHIVE.manifestKey));
  if (manifestText) {
    let manifest;
    try {
      manifest = JSON.parse(manifestText);
    } catch {
      throw new BarsPending();
    }
    const years = manifestYears(manifest);
    if (!years.length) throw new BarsPending();
    const bars = [];
    for (const year of years) {
      const bytes = await fetchBytes(fetchImpl, joinUrl(root, hsiObjectKey(year)));
      if (!bytes) continue;
      const chunk = decodeHsiYear(bytes);
      for (let i = 0; i < chunk.length; i++) bars.push(chunk[i]);
    }
    if (!bars.length) throw new BarsPending();
    return pack(bars, '1m', bars.at(-1).time.slice(0, 10));
  }

  const dailyText = await fetchText(fetchImpl, joinUrl(root, 'v1/1d/HSImain.csv'));
  if (!dailyText) throw new BarsPending();
  const daily = parseCsv(dailyText);
  if (daily.length < 2) throw new BarsPending();
  return pack(daily, '1d', daily.at(-1).time.slice(0, 10));
}

/** Daily file only. The page uses this for HSImain daily, weekly, and monthly. */
export async function loadHsiDaily({ base, fetchImpl = globalThis.fetch } = {}) {
  const root = base || hsiBarsBase();
  const dailyText = await fetchText(fetchImpl, joinUrl(root, 'v1/1d/HSImain.csv'));
  if (!dailyText) throw new BarsPending();
  const daily = parseCsv(dailyText);
  if (daily.length < 2) throw new BarsPending();
  return pack(daily, '1d', daily.at(-1).time.slice(0, 10));
}

/**
 * How far the minute tape behind the score packs reaches. The catalog only, never a year pack.
 * Null when it is missing or unreadable: the page then says so instead of guessing.
 */
export async function loadHsiTape({ base, fetchImpl = globalThis.fetch } = {}) {
  try {
    const text = await fetchText(fetchImpl, joinUrl(base || hsiBarsBase(), HSI_ARCHIVE.manifestKey));
    const rows = text ? JSON.parse(text).objects || [] : [];
    const last = rows.map((row) => String(row.to || '')).filter((t) => /^\d{4}-\d{2}-\d{2}/.test(t)).sort().at(-1);
    return last ? { last } : null;
  } catch {
    return null;
  }
}

function pack(bars, resolution, asOf) {
  return {
    symbol: HSI_FUTURES.symbol,
    name: HSI_FUTURES.name,
    currency: HSI_FUTURES.currency,
    exchange: HSI_FUTURES.exchange,
    bars,
    resolution,
    intraday: resolution !== '1d',
    hasDividends: false,
    source: {
      name: '恒指期貨',
      note: '恒指期貨連續合約，香港時間日市。',
      asOf,
    },
    sample: false,
  };
}

const catalog = Object.freeze([{
  symbol: HSI_FUTURES.symbol,
  name: HSI_FUTURES.name,
  group: HSI_FUTURES.group,
  currency: HSI_FUTURES.currency,
  exchange: HSI_FUTURES.exchange,
  timeframes: ['1d', '1w', '1mo', '1m', '5m', '30m', '1h'],
}]);

export default {
  id: 'hsi-futures',
  name: 'HSI futures',
  kind: 'catalog',
  description: 'Hang Seng futures. 1m, 5m, 30m, and 1h ATR SuperTrend read a stored result. Daily bars come from v1/1d/HSImain.csv when that file is published.',
  async listSymbols() {
    return catalog.map((s) => ({ ...s }));
  },
  load() {
    return loadHsiFutures();
  },
};
