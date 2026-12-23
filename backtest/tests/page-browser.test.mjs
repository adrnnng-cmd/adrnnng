import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { ruleGrid } from '../composition/matrix.js';
import { comboKey, encodeBundle } from '../providers/hsi-results.js';

// The committed page in real Chrome. Equity prices are the committed files; the stored HSI scores are synthetic,
// so nothing here depends on, or states, a real HSI result.

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };

function weekdays(from, count) {
  const out = [];
  for (let t = Date.parse(from); out.length < count; t += 86400000) {
    if (![0, 6].includes(new Date(t).getUTCDay())) out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

function syntheticPack() {
  const days = weekdays('2024-01-02', 420);
  const row = (k) => {
    const g = days.map((_, i) => Math.round(60 * Math.sin(i / 5 + k)) + k);
    return { g, t: days.map(() => 2), w: g.map((v) => (v > 0 ? 1 : 0)), gw: g.map((v) => Math.max(0, v)), gl: g.map((v) => Math.max(0, -v)), h: days.map(() => 40), mn: days.map(() => 0), hours: { all: [[9, 840, 420, 100]], years: {} } };
  };
  const rows = {};
  let k = 0;
  for (const r of ruleGrid().rows) for (const c of ruleGrid().cols) rows[comboKey({ exitTimeframe: 5, exitAtrLength: 10, entryRule: r.entryRule, clock: r.clock, exitRule: c.exitRule })] = row(k++);
  return { last: days.at(-1), body: gzipSync(encodeBundle({ entryTimeframe: 5, atrLength: 10, days, rows })) };
}
const pack = syntheticPack();

function serve(requests) {
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    requests.push(pathname);
    const send = (body, type) => res.writeHead(200, { 'content-type': type }).end(body);
    try {
      if (pathname.startsWith('/backtest/data/hsi/')) {
        if (pathname.endsWith('v1/results/5m-10/all.json.gz')) return send(pack.body, 'application/octet-stream');
        if (pathname.endsWith('manifest-v2.json')) return send(JSON.stringify({ objects: [{ year: 2026, key: 'v1/1m/2026v2.bin', to: '2026-12-01T03:00:00' }] }), 'application/json');
        return res.writeHead(404).end();
      }
      const abs = normalize(join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname));
      if (!abs.startsWith(root)) return res.writeHead(403).end();
      return send(await readFile(abs), types[extname(abs)] || 'application/octet-stream');
    } catch {
      return res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

async function chromePath() {
  for (const p of [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/local/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)) {
    try { await stat(p); return p; } catch { /* next */ }
  }
  throw new Error('Chrome is required for the Backtest page check. Set CHROME_PATH.');
}

async function launch(t) {
  const requests = [];
  const chrome = await chromePath();
  const server = await serve(requests);
  const profile = await mkdtemp(join(tmpdir(), 'backtest-page-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  t.after(async () => {
    proc.kill('SIGKILL');
    if (proc.exitCode == null && proc.signalCode == null) await new Promise((done) => proc.once('exit', done));
    server.closeAllConnections();
    server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const port = await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('Chrome did not open a debugging port')), 15000);
    proc.stderr.on('data', (buf) => {
      const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(String(buf));
      if (m) { clearTimeout(timer); done(m[1]); }
    });
  });

  return async function open(path, { width = 1280, height = 900, mobile = false } = {}) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((done, fail) => { ws.onopen = done; ws.onerror = fail; });
    const waiting = new Map();
    const errors = [];
    let id = 0;
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id) { waiting.get(msg.id)?.(msg); waiting.delete(msg.id); }
      if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    };
    const send = (method, params = {}) => new Promise((done, fail) => {
      waiting.set(++id, (msg) => (msg.error ? fail(new Error(msg.error.message)) : done(msg.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const until = async (expression, label) => {
      for (let i = 0; i < 200; i++) {
        if (await evaluate(expression)) return;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error(`${label} never happened. Status: ${await evaluate(`document.getElementById('status')?.textContent`)}`);
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}${path}` });
    const text = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)}).textContent`);
    const click = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)}).click()`);
    const settled = (title) => until(`document.getElementById('results') && !document.getElementById('results').hidden && !document.getElementById('results').hasAttribute('aria-busy') && document.getElementById('result-title').textContent.includes(${JSON.stringify(title)})`, title);
    const overflow = () => evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    return { evaluate, until, text, click, settled, overflow, errors, requests };
  };
}

test('daily research, the lab and the missing daily file, desktop and phone', { timeout: 180000 }, async (t) => {
  const open = await launch(t);

  await t.test('daily: KPIs, charts, trades, grid, and the last bar on show', async () => {
    const p = await open('/backtest/');
    await p.settled('SPY · TD Sequential');
    const manifest = JSON.parse(await readFile(join(root, 'backtest/data/prices/manifest.json'), 'utf8'));
    const status = await p.text('#data-status');
    assert.ok(status.includes(manifest.symbols.find((s) => s.symbol === 'SPY').last), status);
    assert.match(status, /數據更新/);
    assert.ok(await p.evaluate(`document.querySelectorAll('#chart-price canvas').length`) > 0);
    assert.ok(await p.evaluate(`document.querySelectorAll('#trades [data-trade]').length`) > 0);
    assert.equal(await p.evaluate(`document.getElementById('exports').children.length`), 4);
    assert.equal(await p.evaluate(`document.getElementById('lab-controls').hidden`), true);
    await p.click('#robust-run');
    await p.until(`!document.getElementById('robust-run').disabled`, 'the 25-cell grid');
    assert.equal(await p.evaluate(`document.querySelectorAll('#robust button[data-row]').length`), 25);
    assert.ok(!p.requests.some((r) => r.includes('/data/hsi/')), 'a daily run does not read HSI objects');
    assert.deepEqual(p.errors, []);
  });

  await t.test('lab: stored cutoff, locked controls, no trade list, no minute tape', async () => {
    const p = await open('/backtest/?strategy=atr-supertrend&symbol=HSImain&tf=5m&xtf=5m&entry=clock&clock=09:30&exit=reenter&recipe=fast-response&session=year&year=all');
    await p.settled('HSImain · ATR SuperTrend 5m');
    await p.until(`document.getElementById('data-status').textContent.includes('價格圖')`, 'the overlay lookup');
    const status = await p.text('#data-status');
    assert.ok(status.includes(pack.last), status);
    assert.match(status, /2026-12-01 03:00/);
    assert.match(status, /成績包比分鐘數據早 \d+ 日/);
    assert.ok((await p.text('#result-sub')).includes(`→ ${pack.last}`), 'the run ends on the last stored session, not today');
    assert.deepEqual(await p.evaluate(`['confirm', 'flatten'].map((id) => document.getElementById(id).disabled)`), [true, true]);
    assert.equal(await p.evaluate(`document.querySelector('#exit-tf [data-v="1h"]').getAttribute('aria-disabled')`), 'true');
    assert.equal(await p.evaluate(`document.querySelector('#recipe [value="daily-confirm"]').disabled`), true);
    assert.equal(await p.evaluate(`document.querySelector('#year [value="all"]').disabled`), false, 'All years stays available');
    assert.equal(await p.evaluate(`document.querySelectorAll('#robust button[data-row]').length`), 15);
    assert.equal(await p.evaluate(`document.querySelectorAll('[data-trade]').length`), 0);
    assert.match(await p.text('#trades-note'), /沒有逐宗成交/);
    assert.ok(!p.requests.some((r) => /v1\/1m\/.*\.bin$/.test(r)), 'the minute tape is never downloaded');

    await p.click('#exit-tf [data-v="1h"]');
    assert.match(await p.text('#result-title'), /5m$/, 'a locked choice does nothing');
    await p.click('#mode [data-v="daily"]');
    await p.settled('SPY · TD Sequential');
    assert.deepEqual(p.errors, []);
  });

  await t.test('an old link off the matrix loads the nearest stored run and says so', async () => {
    const p = await open('/backtest/#symbol=HSImain&strategy=atr-supertrend&tf=5m&confirm=daily&p.factor=3');
    await p.settled('HSImain');
    const notice = await p.text('#notices');
    assert.match(notice, /已改為最接近的組合/);
    assert.match(notice, /日線確認已關閉/);
    assert.match(await p.evaluate('location.hash'), /symbol=HSImain/);
    assert.doesNotMatch(await p.evaluate('location.hash'), /confirm|p\.factor/);
  });

  await t.test('HSImain daily: an explicit missing state that never loads ^HSI', async () => {
    const p = await open('/backtest/#symbol=HSImain&strategy=atr-supertrend&tf=1d');
    await p.until(`document.getElementById('empty')?.hidden === false`, 'the missing state');
    assert.match(await p.text('#empty-title'), /恒指期貨日線未提供/);
    assert.match(await p.text('#empty-text'), /不會自動代替/);
    assert.equal(await p.evaluate(`document.getElementById('results').hidden`), true);
    assert.ok(!p.requests.some((r) => /prices\/.*HSI.*\.csv/.test(decodeURIComponent(r))));
    await p.click('#empty-actions button');
    await p.settled('HSImain · ATR SuperTrend 5m');
    assert.deepEqual(p.errors, []);
  });

  await t.test('phone: no sideways scroll in either mode, settings open or closed', async () => {
    for (const [path, title] of [['/backtest/#symbol=0700.HK&strategy=donchian-breakout', '0700.HK'], ['/backtest/#recipe=fast-response', 'HSImain']]) {
      const p = await open(path, { width: 375, height: 812, mobile: true });
      await p.settled(title);
      assert.equal(await p.overflow(), 0, title);
      await p.click('#settings-toggle');
      assert.equal(await p.overflow(), 0, `${title} with settings`);
      assert.deepEqual(p.errors, []);
    }
  });
});
