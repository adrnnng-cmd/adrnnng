import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const shots = '/opt/cursor/artifacts';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
};

async function chromePath() {
  for (const path of [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)) {
    try {
      await stat(path);
      return path;
    } catch { /* next */ }
  }
  return '';
}

function serve() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const abs = normalize(join(root, rel));
    if (!abs.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(abs);
      res.writeHead(200, { 'content-type': types[extname(abs)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function cdp(ws, errors) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.text || 'exception');
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args?.map((arg) => arg.value || arg.description).join(' ') || 'console.error');
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const msgId = ++id;
    pending.set(msgId, { resolve, reject });
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
}

async function openPage(port, debugPort, url, width, height) {
  const created = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const target = await created.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const errors = [];
  const send = cdp(ws, errors);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 800 });
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i += 1) {
    const ready = await send('Runtime.evaluate', { expression: 'document.querySelector("[data-ready]") ? 1 : 0', returnByValue: true });
    if (ready.result.value === 1) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
  return { ws, send, errors, target };
}

async function evalJson(send, expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) {
    const detail = result.exceptionDetails;
    throw new Error(detail.exception?.description || detail.text || JSON.stringify(detail));
  }
  return result.result.value;
}

async function click(send, selector) {
  const ok = await evalJson(send, `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; })()`);
  assert.equal(ok, true, selector);
}

async function shot(send, name) {
  await mkdir(shots, { recursive: true });
  const png = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(join(shots, name), Buffer.from(png.data, 'base64'));
}

function overflowProbe() {
  return `(() => {
    const doc = document.documentElement;
    const offenders = [];
    for (const el of document.body.querySelectorAll('*')) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.right > doc.clientWidth + 1 && el.scrollWidth > el.clientWidth + 1) {
        offenders.push(el.className || el.tagName);
        if (offenders.length > 6) break;
      }
    }
    return { scroll: doc.scrollWidth, client: doc.clientWidth, offenders };
  })()`;
}

test('agent demo works at desktop and mobile widths', { timeout: 120000 }, async (t) => {
  const chrome = await chromePath();
  if (!chrome) throw new Error('Chrome is required for the agent demo. Set CHROME_PATH.');
  const server = await serve();
  const { port } = server.address();
  const profile = await mkdtemp(join(tmpdir(), 'agent-demo-'));
  const proc = spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let debugPort = 0;
  const debugReady = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome did not open a debugging port')), 15000);
    proc.stderr.on('data', (buf) => {
      const match = String(buf).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) {
        debugPort = Number(match[1]);
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', (code) => reject(new Error(`Chrome exited ${code} before the debugging port opened`)));
  });
  t.after(async () => {
    proc.kill('SIGKILL');
    await new Promise((resolve) => {
      if (proc.exitCode != null || proc.signalCode != null) resolve();
      else proc.once('exit', resolve);
    });
    server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  await debugReady;
  const url = `http://127.0.0.1:${port}/agent-demo/?step=160`;

  const desktop = await openPage(port, debugPort, url, 1440, 900);
  t.after(() => desktop.ws.close());
  const desk = desktop.send;
  assert.equal(await evalJson(desk, 'document.querySelector("[data-ready]")?.dataset.symbol'), '0700.HK');
  assert.match(await evalJson(desk, 'document.body.innerText'), /騰訊控股/);
  assert.match(await evalJson(desk, 'document.body.innerText'), /概念原型演示｜示例資料｜非投資建議｜來源可溯源/);
  assert.equal(await evalJson(desk, 'document.querySelectorAll(".step").length'), 6);
  let box = await evalJson(desk, overflowProbe());
  assert.ok(box.scroll <= box.client + 1, `1440 overflow ${box.scroll} ${JSON.stringify(box.offenders)}`);
  await shot(desk, 'agent-demo-desktop-workspace.png');

  await click(desk, '[data-symbol="9988.HK"]');
  assert.equal(await evalJson(desk, 'document.querySelector("[data-ready]").dataset.symbol'), '9988.HK');
  assert.match(await evalJson(desk, 'document.querySelector("h1").textContent'), /阿里巴巴/);
  await click(desk, '[data-symbol="1211.HK"]');
  assert.match(await evalJson(desk, 'document.body.innerText'), /關聯不足/);
  await click(desk, '[data-symbol="3690.HK"]');
  assert.match(await evalJson(desk, 'document.body.innerText'), /美團/);
  await click(desk, '[data-symbol="0700.HK"]');

  await click(desk, '#run-pipeline');
  const mid = await evalJson(desk, 'document.querySelector(".step.is-running, .step.is-pending") ? 1 : 0');
  assert.equal(mid, 1);
  for (let i = 0; i < 40; i += 1) {
    const runs = await evalJson(desk, 'document.querySelector("[data-ready]").dataset.runs');
    if (runs === '1') break;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(await evalJson(desk, 'document.querySelector("[data-ready]").dataset.runs'), '1');
  assert.equal(await evalJson(desk, 'document.querySelectorAll(".step.is-done").length'), 6);
  assert.match(await evalJson(desk, 'document.querySelector(".step-meta").textContent'), /ms/);

  await click(desk, '[data-open-tool="cite.check"]');
  assert.match(await evalJson(desk, 'document.querySelector(".drawer").innerText'), /cite\.check/);
  assert.match(await evalJson(desk, 'document.querySelector(".drawer").innerText'), /出處核對日誌/);
  await shot(desk, 'agent-demo-desktop-trace.png');
  await click(desk, '[data-dismiss]');

  await click(desk, '#cite-toggle');
  assert.match(await evalJson(desk, 'document.querySelector("#rumor-box").innerText'), /已攔截並丟棄/);
  assert.match(await evalJson(desk, 'document.querySelector("#gate-label").textContent'), /0 條無來源推斷/);
  assert.match(await evalJson(desk, 'document.querySelector("#brief-text").textContent'), /已攔截 1 條/);
  await shot(desk, 'agent-demo-desktop-cite-gate.png');

  await click(desk, '[data-query="南向資金"]');
  assert.match(await evalJson(desk, 'document.querySelector("#focus-banner").innerText'), /南向資金/);
  assert.ok(await evalJson(desk, 'document.querySelectorAll(".is-hit").length') > 0);
  await click(desk, '[data-query="目標價是多少"]');
  assert.match(await evalJson(desk, 'document.querySelector("#focus-banner").innerText'), /未見公開來源支持・標示不確定（拒絕硬編因果）/);

  await click(desk, '#noise-toggle');
  assert.equal(await evalJson(desk, 'document.querySelectorAll(".anno-noise").length'), 0);
  await click(desk, '#noise-toggle');
  await click(desk, '[data-open-source="0700-earn"]');
  assert.match(await evalJson(desk, 'document.querySelector(".drawer").innerText'), /NC-DEMO-0700-EARN/);
  assert.match(await evalJson(desk, 'document.querySelector(".drawer").innerText'), /06:15/);
  await shot(desk, 'agent-demo-desktop-citation.png');
  await click(desk, '[data-dismiss]');

  await click(desk, '[data-jump-todo="0700-south"]');
  assert.match(await evalJson(desk, 'document.querySelector("[id=\\"0700-south\\"]").className'), /is-current/);
  await click(desk, '[data-lane="lane-1211"]');
  assert.match(await evalJson(desk, 'document.querySelector("#lane-detail").innerText'), /關聯不足/);
  await evalJson(desk, 'document.querySelector("#mod-3").scrollIntoView()');
  await shot(desk, 'agent-demo-desktop-modules.png');
  await click(desk, '[data-analog="0700-a2"]');
  assert.match(await evalJson(desk, 'document.querySelector(".analog-detail").textContent'), /不是預測|事後分布/);
  assert.match(await evalJson(desk, 'document.body.innerText'), /不構成未來收益預測或保證/);

  await evalJson(desk, `document.querySelector('#todo-draft').value = '核對成交額口徑'`);
  await evalJson(desk, `document.querySelector('#todo-draft').dispatchEvent(new Event('input', { bubbles: true }))`);
  await evalJson(desk, `document.querySelector('#todo-form').requestSubmit()`);
  assert.match(await evalJson(desk, 'document.body.innerText'), /核對成交額口徑/);
  await click(desk, '#todos input[type="checkbox"]');
  assert.match(await evalJson(desk, 'document.querySelector(".todo-count").textContent'), /已核對 [1-9]/);
  await evalJson(desk, `document.querySelector('#todo-draft').value = '買入一千股'`);
  await evalJson(desk, `document.querySelector('#todo-draft').dispatchEvent(new Event('input', { bubbles: true }))`);
  await evalJson(desk, `document.querySelector('#todo-form').requestSubmit()`);
  assert.match(await evalJson(desk, 'document.querySelector(".form-error").textContent'), /不收納/);
  await evalJson(desk, 'document.querySelector("#todos").scrollIntoView()');
  await click(desk, '#copy-brief');
  const toast = await evalJson(desk, 'document.querySelector("#toast").textContent');
  assert.match(toast, /已複製研究簡報摘要|手動選取/);
  assert.match(await evalJson(desk, 'document.querySelector("#brief-text").textContent'), /不持有香港證監會/);
  await shot(desk, 'agent-demo-desktop-todos.png');

  await desk('Page.reload', { ignoreCache: true });
  for (let i = 0; i < 40; i += 1) {
    const ready = await evalJson(desk, 'document.querySelector("[data-ready]") ? document.body.innerText.includes("核對成交額口徑") : false');
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.match(await evalJson(desk, 'document.body.innerText'), /核對成交額口徑/);
  assert.equal(await evalJson(desk, 'document.querySelector("#todos input[type=checkbox]").checked'), true);

  const tablet = await openPage(port, debugPort, url, 1280, 800);
  t.after(() => tablet.ws.close());
  const tabBox = await evalJson(tablet.send, overflowProbe());
  assert.ok(tabBox.scroll <= tabBox.client + 1, `1280 overflow ${tabBox.scroll}`);

  const phone = await openPage(port, debugPort, url, 390, 844);
  t.after(() => phone.ws.close());
  const phoneBox = await evalJson(phone.send, overflowProbe());
  assert.ok(phoneBox.scroll <= phoneBox.client + 1, `390 overflow ${phoneBox.scroll} ${JSON.stringify(phoneBox.offenders)}`);
  assert.match(await evalJson(phone.send, 'document.body.innerText'), /開市前投研副駕/);
  await shot(phone.send, 'agent-demo-mobile-workspace.png');
  await click(phone.send, '[data-symbol="1211.HK"]');
  await evalJson(phone.send, 'document.querySelector("#mod-3").scrollIntoView()');
  await shot(phone.send, 'agent-demo-mobile-modules.png');
  const phoneAfter = await evalJson(phone.send, overflowProbe());
  assert.ok(phoneAfter.scroll <= phoneAfter.client + 1, `390 after switch ${phoneAfter.scroll}`);

  const noises = [...desktop.errors, ...tablet.errors, ...phone.errors].filter((line) => !/favicon/i.test(line));
  assert.deepEqual(noises, [], noises.join('\n'));
});
