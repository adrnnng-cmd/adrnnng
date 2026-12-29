import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { applyHeaders } from '../headers.mjs';
import { buildSitemaps, extractLocs, isNoindexHtml } from '../sitemap.mjs';
import { SAME_AS, siteGraph } from '../seo-meta.mjs';
import { copyText, fallbackCopy } from '../../contact/contact.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const SIMPLIFIED = /[价涨额汇资业医药网专这们两东车银证债险类盘场营续]/;
const CHANNELS = [
  'https://www.instagram.com/news_chart/',
  'https://www.threads.com/@news_chart',
  'https://www.facebook.com/profile.php?id=61598150613108',
  'https://www.youtube.com/@news-chart',
  'https://newschart.substack.com/',
];

test('Contact page is Traditional Chinese, branded News Chart, and publishes the inbox', () => {
  const html = read('contact/index.html');
  assert.match(html, /<html lang="zh-Hant-HK">/);
  assert.match(html, /<title>聯絡 News Chart<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/news-chart\.com\/contact\/">/);
  assert.match(html, /property="og:url" content="https:\/\/news-chart\.com\/contact\/"/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /name="twitter:card"/);
  assert.equal(isNoindexHtml(html), false);
  assert.match(html, /<h1>聯絡我們<\/h1>/);
  assert.match(html, /mailto:info@news-chart\.com/);
  assert.match(html, /id="copy-email"/);
  assert.match(html, />複製電郵</);
  assert.match(html, /讀者報錯與功能建議/);
  assert.match(html, /數據異常、頁面問題、新功能想法/);
  assert.match(html, /商業合作與贊助查詢/);
  assert.match(html, /品牌合作、廣告、內容授權/);
  assert.match(html, /媒體與其他查詢/);
  assert.match(html, /一般於 2–3 個工作天內回覆/);
  assert.match(html, /News Chart 僅提供公開市場資訊與研究工具，不提供個人投資意見、買賣建議或個別持倉諮詢。/);
  assert.match(html, /官方頻道/);
  for (const href of CHANNELS) assert.match(html, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(html, SIMPLIFIED);
  assert.doesNotMatch(html, /\bADRRR\b|News Chart by ADRRR|name="twitter:site"/);
  assert.doesNotMatch(html, /\bfutu\b|富途|\byahoo\b|雅虎/i);
  assert.match(html, /data-newsletter="off"/);
  assert.match(html, /\/assets\/js\/site\.js/);
  assert.match(html, /\/contact\/contact\.js/);
  const site = JSON.parse(/<script type="application\/ld\+json" id="adrnnng-site">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.deepEqual(site, siteGraph('News Chart'));
  const org = site['@graph'].find((node) => node['@type'] === 'Organization');
  assert.deepEqual(org.sameAs, SAME_AS);
});

test('Contact is in the page sitemap', () => {
  const locs = extractLocs(read('sitemap-pages.xml'));
  assert.ok(locs.includes('https://news-chart.com/contact/'));
  const built = extractLocs(buildSitemaps(root).files['sitemap-pages.xml']);
  assert.ok(built.includes('https://news-chart.com/contact/'));
});

test('public-HTML header rules keep /contact/ indexable under a prepended noindex', () => {
  const text = `/*\n  X-Robots-Tag: noindex, nofollow\n${read('_headers')}`;
  for (const path of ['/contact', '/contact/', '/contact/index.html']) {
    assert.equal(applyHeaders(text, path).get('x-robots-tag'), null, path);
  }
});

test('copy helper uses the clipboard API and falls back to execCommand', async () => {
  const written = [];
  await copyText('info@news-chart.com', { clipboard: { writeText: async (value) => { written.push(value); } } }, {});
  assert.deepEqual(written, ['info@news-chart.com']);

  const copies = [];
  const fakeDoc = {
    body: { append() {} },
    createElement() {
      return {
        value: '',
        style: {},
        setAttribute() {},
        select() {},
        setSelectionRange() {},
        remove() {},
      };
    },
    execCommand(cmd) {
      copies.push(cmd);
      return true;
    },
  };
  fallbackCopy('info@news-chart.com', fakeDoc);
  assert.deepEqual(copies, ['copy']);
  await copyText('info@news-chart.com', { clipboard: { writeText: async () => { throw new Error('denied'); } } }, fakeDoc);
  assert.deepEqual(copies, ['copy', 'copy']);
});

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

async function chromePath() {
  for (const path of [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/local/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)) {
    try { await stat(path); return path; } catch { /* next */ }
  }
  return '';
}

function serve() {
  const server = createServer(async (req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const abs = normalize(join(root, rel));
    try {
      const body = await readFile(abs);
      res.writeHead(200, { 'content-type': types[extname(abs)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const msgId = ++id;
    pending.set(msgId, { resolve, reject });
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
}

const PROBE = `(() => {
  const doc = document.documentElement;
  const footer = document.querySelector('[data-site-footer]');
  return {
    scroll: doc.scrollWidth, client: doc.clientWidth,
    h1: document.querySelector('h1')?.textContent,
    mailto: document.querySelector('a[href="mailto:info@news-chart.com"]')?.textContent,
    copy: document.getElementById('copy-email')?.textContent,
    channels: [...document.querySelectorAll('.contact-channels a')].map((a) => a.getAttribute('href')),
    footerContact: [...document.querySelectorAll('.site-footer a[href="/contact/"]')].map((a) => a.textContent),
    footerSocial: [...document.querySelectorAll('.site-footer a')].map((a) => a.getAttribute('href')).filter((href) => /instagram|threads|facebook|(?:^|[^a-z])x\\.com|twitter\\.com/i.test(href || '')),
    footerPublic: [...document.querySelectorAll('.site-footer .site-links a')].map((a) => a.textContent),
    newsletter: !!document.getElementById('newsletter'),
    topics: [...document.querySelectorAll('.contact-topics h3')].map((el) => el.textContent),
  };
})()`;

test('Contact renders at phone and desktop widths, copies the inbox, and keeps the footer minimal', { timeout: 90000 }, async (t) => {
  const chrome = await chromePath();
  if (!chrome) throw new Error('Chrome is required. Set CHROME_PATH.');
  const server = await serve();
  const { port } = server.address();
  const profile = await mkdtemp(join(tmpdir(), 'contact-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let debugPort = 0;
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no debugging port')), 15000);
    proc.stderr.on('data', (buf) => {
      const m = String(buf).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) { debugPort = Number(m[1]); clearTimeout(timer); resolve(); }
    });
  });
  t.after(async () => {
    proc.kill('SIGKILL');
    await new Promise((resolve) => (proc.exitCode != null || proc.signalCode != null ? resolve() : proc.once('exit', resolve)));
    server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  await ready;

  for (const width of [320, 375, 1280]) {
    const created = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/contact/`)}`, { method: 'PUT' });
    const target = await created.json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
    const send = cdp(ws);
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 800 });
    await send('Browser.grantPermissions', { origin: `http://127.0.0.1:${port}`, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
    await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    let s = null;
    for (let i = 0; i < 40; i++) {
      s = (await send('Runtime.evaluate', { expression: PROBE, returnByValue: true })).result.value;
      if (s?.footerContact.length && s?.channels.length === 5 && (await send('Runtime.evaluate', { expression: `document.querySelector('[data-site-header] .d')?.textContent.includes('HKT')`, returnByValue: true })).result.value) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.equal(s.h1, '聯絡我們');
    assert.equal(s.mailto, 'info@news-chart.com');
    assert.equal(s.copy, '複製電郵');
    assert.deepEqual(s.channels, CHANNELS);
    assert.deepEqual(s.footerContact, ['聯絡我們']);
    assert.deepEqual(s.footerSocial, []);
    assert.deepEqual(s.footerPublic, ['Newsletter', 'YouTube', 'Substack']);
    assert.deepEqual(s.topics, ['讀者報錯與功能建議', '商業合作與贊助查詢', '媒體與其他查詢']);
    assert.equal(s.newsletter, false);
    assert.ok(s.scroll <= s.client, `${width} scroll ${s.scroll} client ${s.client}`);
    if (width === 1280) {
      await send('Runtime.evaluate', { expression: `document.getElementById('copy-email').click()`, returnByValue: true });
      let copied = '';
      let status = '';
      for (let i = 0; i < 20; i++) {
        copied = (await send('Runtime.evaluate', { expression: `document.getElementById('copy-email').textContent`, returnByValue: true })).result.value;
        status = (await send('Runtime.evaluate', { expression: `document.getElementById('copy-email-status').textContent`, returnByValue: true })).result.value;
        if (copied === '已複製') break;
        await new Promise((r) => setTimeout(r, 100));
      }
      assert.equal(copied, '已複製', `copy status: ${status}`);
    }
    ws.close();
    await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  }
});

test('Movers keeps the shared footer, newsletter card, and Contact link after hydration', { timeout: 90000 }, async (t) => {
  const chrome = await chromePath();
  if (!chrome) throw new Error('Chrome is required. Set CHROME_PATH.');
  const server = await serve();
  const { port } = server.address();
  const profile = await mkdtemp(join(tmpdir(), 'movers-footer-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let debugPort = 0;
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no debugging port')), 15000);
    proc.stderr.on('data', (buf) => {
      const m = String(buf).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) { debugPort = Number(m[1]); clearTimeout(timer); resolve(); }
    });
  });
  t.after(async () => {
    proc.kill('SIGKILL');
    await new Promise((resolve) => (proc.exitCode != null || proc.signalCode != null ? resolve() : proc.once('exit', resolve)));
    server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  await ready;

  for (const width of [375, 1280]) {
    const created = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/movers/`)}`, { method: 'PUT' });
    const target = await created.json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
    const send = cdp(ws);
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 800 });
    await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    let s = null;
    for (let i = 0; i < 50; i++) {
      s = (await send('Runtime.evaluate', {
        expression: `(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
          footer: !!document.querySelector('[data-site-footer] .row'),
          contact: [...document.querySelectorAll('[data-site-footer] a[href="/contact/"]')].map((a) => a.textContent),
          about: [...document.querySelectorAll('[data-site-footer] a[href="/about/"]')].map((a) => a.textContent),
          newsletter: !!document.getElementById('newsletter'),
          subscribe: !!document.querySelector('#newsletter form[action*="embed-subscribe/news-chart"]'),
          social: [...document.querySelectorAll('[data-site-footer] a')].map((a) => a.getAttribute('href')).filter((href) => /instagram|threads|facebook|(?:^|[^a-z])x\\.com|twitter\\.com/i.test(href || '')),
          tabs: document.querySelectorAll('[role="tab"][data-view]').length,
        }))()`,
        returnByValue: true,
      })).result.value;
      if (s?.footer && s?.newsletter && s?.tabs === 3) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.equal(s.footer, true, `${width} shared footer`);
    assert.deepEqual(s.contact, ['聯絡我們']);
    assert.deepEqual(s.about, ['About']);
    assert.equal(s.newsletter, true, `${width} newsletter card`);
    assert.equal(s.subscribe, true, `${width} subscribe form`);
    assert.deepEqual(s.social, []);
    assert.equal(s.tabs, 3);
    assert.ok(s.scroll <= s.client, `${width} movers overflow ${s.scroll} > ${s.client}`);
    ws.close();
    await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  }
});
