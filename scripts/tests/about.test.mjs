import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { applyHeaders } from '../headers.mjs';
import { PRODUCT_NAME, SAME_AS, siteGraph, stampHtml } from '../seo-meta.mjs';
import { buildSitemaps, extractLocs, isNoindexHtml } from '../sitemap.mjs';
import { PUBLIC_LINKS } from '../../assets/js/chrome-html.js';
import { copyText, fallbackCopy } from '../../assets/js/about.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

// The owner-approved About body. Paragraph breaks are allowed; wording is not.
const APPROVED_BODY =
  '在資訊充斥、雜音不斷的時代，News Chart 希望為香港投資者與交易者提供優質、清晰的財經資訊。我們將新聞、圖表與實用工具集中於一個容易使用的平台，讓讀者更方便掌握市場，把時間留給分析與判斷。'
  + '本站由 News Chart 編寫，公開提供港股與美股盤前晨報、港股異動觀察及策略回測，內容免費閱覽，亦可免費訂閱電子報。'
  + '晨報整理公開報道與市場數據，每朝 9 點前更新；部分圖表及指標由本站自行計算，並會說明來源與算法，並非官方數字。'
  + '內容屬研究與參考用途，不構成針對個人的投資建議。';

const SIMPLIFIED = /[价涨额汇资业医药网专这们两东车银证债险类盘场营续关于联络报错误与议赞询体转载复制邮电频实门户务]/;
const TOPICS = [
  ['讀者報錯與功能建議', '數據異常、頁面問題、新功能想法'],
  ['商業合作與贊助查詢', '品牌合作、廣告、內容授權'],
  ['媒體與其他查詢', '採訪、轉載或其他查詢'],
];

function bodyParagraphs(html) {
  const article = /<article class="about-body"[^>]*>([\s\S]*?)<\/article>/.exec(html);
  assert.ok(article, 'about-body article is in the static HTML');
  return [...article[1].matchAll(/<p(?: class="[^"]*")?>([\s\S]*?)<\/p>/g)].map((m) => m[1]);
}

test('About body in static source is exactly the approved text', () => {
  const html = read('about/index.html');
  assert.equal(bodyParagraphs(html).join(''), APPROVED_BODY);
  assert.doesNotMatch(html, /更正|corrections?/i);
});

test('About page metadata, breadcrumb, canonical and JSON-LD', () => {
  const html = read('about/index.html');
  assert.match(html, /<html lang="zh-Hant-HK">/);
  assert.equal(isNoindexHtml(html), false);
  assert.match(html, /<h1>關於與聯絡<\/h1>/);
  assert.match(html, /<nav class="crumbs" aria-label="麵包屑">\s*<a href="\/">首頁<\/a><span class="sep">\/<\/span><span aria-current="page">關於與聯絡<\/span>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/news-chart\.com\/about\/">/);
  assert.match(html, /property="og:url" content="https:\/\/news-chart\.com\/about\/"/);
  const title = '關於與聯絡｜News Chart';
  assert.equal(html.split(title).length - 1, 3, 'title, og:title and twitter:title agree');
  assert.match(html, new RegExp(`<title>${title}</title>`));
  const description = /<meta name="description" content="([^"]+)">/.exec(html)[1];
  assert.match(description, /聯絡|查詢/);
  assert.ok(html.includes(`<meta property="og:description" content="${description}">`));
  assert.ok(html.includes(`<meta name="twitter:description" content="${description}">`));
  assert.match(html, /data-newsletter="off"/);
  assert.doesNotMatch(html, /<form\b/i);
  const site = JSON.parse(/<script type="application\/ld\+json" id="adrnnng-site">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.deepEqual(site, siteGraph(PRODUCT_NAME));
  assert.equal(site['@graph'].find((node) => node['@type'] === 'WebSite').author.name, 'News Chart');
  assert.deepEqual(site['@graph'].find((node) => node['@type'] === 'Organization').sameAs, SAME_AS);
  assert.doesNotMatch(html, /\bADRRR\b/);
  assert.match(html, /name="twitter:site" content="@adrnnng"/);
  assert.equal(stampHtml(html, { kind: 'section', crumb: '關於與聯絡', url: 'https://news-chart.com/about/' }), html, 'the assemble step has nothing to change');
});

test('the contact section publishes the inbox, reply time, three categories, channels and disclaimer', () => {
  const html = read('about/index.html');
  const contact = html.slice(html.indexOf('id="contact"'), html.indexOf('</main>'));
  assert.match(contact, /<h2 id="contact-h">聯絡我們<\/h2>/);
  assert.match(contact, /href="mailto:info@news-chart\.com">info@news-chart\.com<\/a>/);
  assert.match(contact, /id="copy-email" data-email="info@news-chart\.com"/);
  assert.match(contact, /一般於 2–3 個工作天內回覆/);
  for (const [name, detail] of TOPICS) {
    assert.ok(contact.includes(`<h3>${name}</h3>`), name);
    assert.ok(contact.includes(`<p>${detail}</p>`), detail);
    assert.ok(contact.includes(`mailto:info@news-chart.com?subject=${encodeURIComponent(name)}"`), `${name} subject`);
  }
  assert.match(contact, /News Chart 僅提供公開市場資訊與研究工具，不提供個人投資意見、買賣建議或個別持倉諮詢。/);
  const grid = /<ul class="ab-channels" data-channels>([\s\S]*?)<\/ul>/.exec(contact)[1];
  assert.deepEqual([...grid.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), PUBLIC_LINKS.map((link) => link.href));
  for (const href of SAME_AS) assert.ok(grid.includes(`href="${href}"`), href);
  for (const text of ['@news_chart', '@news-chart', 'newschart.substack.com', 'News Chart', 'Buttondown 免費訂閱']) assert.ok(grid.includes(`<span>${text}</span>`), text);
  assert.match(grid, /<b>電子報<\/b>/);
  assert.doesNotMatch(grid, /Newsletter|Buttondown 電子報/);
  assert.equal((grid.match(/<svg /g) || []).length, 6);
  assert.doesNotMatch(html, SIMPLIFIED);
  assert.doesNotMatch(html, /\bfutu\b|富途|\byahoo\b|雅虎/i);
});

test('/contact/ is gone and both spellings redirect to the contact section', () => {
  assert.equal(existsSync(join(root, 'contact')), false);
  const rules = read('_redirects').split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.split(/\s+/));
  for (const path of ['/contact', '/contact/']) {
    assert.deepEqual(rules.filter((rule) => rule[0] === path), [[path, '/about/#contact', '301']]);
    assert.ok(JSON.parse(read('_routes.json')).exclude.includes(path), `${path} must skip the Function, or Pages ignores the redirect`);
  }
  for (const file of ['sitemap-pages.xml', '_headers', 'llms.txt', 'assets/js/chrome-html.js']) assert.doesNotMatch(read(file), /\/contact\b/, file);
});

test('About is in the page sitemap and every other URL is unchanged', () => {
  const locs = extractLocs(read('sitemap-pages.xml'));
  assert.deepEqual(locs, [
    'https://news-chart.com/',
    'https://news-chart.com/about/',
    'https://news-chart.com/backtest/',
    'https://news-chart.com/politician-tracker/',
    'https://news-chart.com/movers/',
    'https://news-chart.com/blog/',
    'https://news-chart.com/blog/dow-jones-djia-constituents-weights/',
    'https://news-chart.com/blog/hsi-constituents-weights/',
    'https://news-chart.com/blog/hstech-constituents-weights/',
    'https://news-chart.com/blog/qqq-nasdaq-100-constituents-weights/',
    'https://news-chart.com/blog/sp500-constituents-weights/',
    'https://news-chart.com/blog/hscei-constituents-weights/',
    'https://news-chart.com/blog/sox-semiconductor-constituents-weights/',
    'https://news-chart.com/blog/russell-2000-iwm-constituents-weights/',
    'https://news-chart.com/blog/nikkei-225-constituents-weights/',
    'https://news-chart.com/blog/csi-300-constituents-weights/',
    'https://news-chart.com/blog/ftse-china-a50-constituents-weights/',
    'https://news-chart.com/blog/vix-volatility-index-guide/',
    'https://news-chart.com/blog/taiex-constituents-weights/',
    'https://news-chart.com/blog/kospi-constituents-weights/',
    'https://news-chart.com/blog/msci-world-constituents-weights/',
    'https://news-chart.com/blog/hk-stock-connect-southbound-guide/',
    'https://news-chart.com/blog/hk-adr-black-futures-guide/',
    'https://news-chart.com/blog/hk-stock-ex-dividend-tax-guide/',
    'https://news-chart.com/blog/hk-stock-trading-fees-guide/',
    'https://news-chart.com/blog/hk-warrants-cbbc-guide/',
    'https://news-chart.com/blog/hk-auction-pos-cas-vcm-guide/',
    'https://news-chart.com/blog/hk-ipo-grey-market-fini-guide/',
    'https://news-chart.com/blog/hk-short-selling-ratio-guide/',
    'https://news-chart.com/blog/hk-tick-size-odd-lots-rights-issue-guide/',
    'https://news-chart.com/blog/hk-etf-high-dividend-guide/',
    'https://news-chart.com/blog/hstech-michael-burry-commentary/',
    'https://news-chart.com/blog/nasdaq-golden-dragon-china-constituents-weights/',
    'https://news-chart.com/blog/hsci-constituents-weights/',
    'https://news-chart.com/blog/sse-composite-index-guide/',
    'https://news-chart.com/blog/msci-emerging-markets-constituents-weights/',
    'https://news-chart.com/blog/nifty-50-constituents-weights/',
    'https://news-chart.com/blog/euro-stoxx-50-constituents-weights/',
    'https://news-chart.com/blog/ftse-100-constituents-weights/',
    'https://news-chart.com/blog/sti-straits-times-index-constituents-weights/',
    'https://news-chart.com/blog/dxy-us-dollar-index-guide/',
    'https://news-chart.com/blog/us-10y-treasury-yield-guide/',
  ]);
  const built = extractLocs(buildSitemaps(root).files['sitemap-pages.xml']);
  assert.ok(built.includes('https://news-chart.com/about/'));
});

test('public-HTML header rules keep /about/ indexable under a prepended noindex', () => {
  const text = `/*\n  X-Robots-Tag: noindex, nofollow\n${read('_headers')}`;
  for (const path of ['/about', '/about/', '/about/index.html']) {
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
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), right: r.right }; };
  const links = (sel) => [...document.querySelectorAll(sel)].map((a) => a.textContent.trim() + '>' + a.getAttribute('href'));
  return {
    ready: document.querySelector('[data-site-header] .d')?.textContent.includes('HKT') || false,
    scroll: doc.scrollWidth, client: doc.clientWidth,
    h1: document.querySelector('h1')?.textContent,
    right: Math.max(...[...document.querySelectorAll('main *')].map((el) => el.getBoundingClientRect().right)),
    topics: [...document.querySelectorAll('.ab-topics li')].map(box),
    channels: [...document.querySelectorAll('.ab-channels li')].map(box),
    footerCols: [...document.querySelectorAll('.sf-brand, .sf-col')].map(box),
    footerSections: links('.sf-sections a'),
    footerChannels: links('.sf-channels a'),
    footerFine: links('.sf-fine a'),
    tap: Math.min(...[...document.querySelectorAll('.sf-col a')].map((a) => box(a).h)),
    navLinks: links('.mast-r a'),
    newsletter: !!document.getElementById('newsletter'),
  };
})()`;

test('About and Contact renders at phone and desktop widths, with balanced grids, the shared footer and a working copy button', { timeout: 90000 }, async (t) => {
  const chrome = await chromePath();
  if (!chrome) throw new Error('Chrome is required. Set CHROME_PATH.');
  const server = await serve();
  const { port } = server.address();
  const profile = await mkdtemp(join(tmpdir(), 'about-'));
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

  for (const width of [320, 375, 390, 768, 1280]) {
    const created = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/about/`)}`, { method: 'PUT' });
    const target = await created.json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
    const send = cdp(ws);
    await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width < 800 });
    await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
    let s = null;
    for (let i = 0; i < 40; i++) {
      s = await evaluate(PROBE);
      if (s?.ready && s.channels.length === 6) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    const rows = (boxes) => new Set(boxes.map((b) => b.y)).size;
    assert.equal(s.h1, '關於與聯絡');
    assert.ok(s.scroll <= s.client, `${width} scroll ${s.scroll} client ${s.client}`);
    assert.ok(s.right <= s.client, `${width} content escapes the viewport`);
    assert.equal(s.topics.length, 3);
    assert.equal(rows(s.topics), width >= 768 ? 1 : 3, `${width} category columns`);
    assert.equal(new Set(s.topics.map((b) => b.h)).size === 1 || width < 768, true, `${width} categories share a height`);
    assert.equal(rows(s.channels), width >= 768 ? 2 : 6, `${width} channel grid`);
    assert.equal(rows(s.footerCols), width >= 1280 ? 1 : width >= 768 ? 2 : 3, `${width} footer columns`);
    assert.deepEqual(s.footerSections, ['晨報>/news/', '港股異動>/movers/', '政治人物持股動向>/politician-tracker/', '策略回測>/backtest/', '投資指南>/blog/', '關於與聯絡>/about/']);
    assert.deepEqual(s.navLinks, ['晨報>/news/', '港股異動>/movers/', '政治人物持股動向>/politician-tracker/', '策略回測>/backtest/', 'Blog>/blog/']);
    assert.deepEqual(s.footerChannels, PUBLIC_LINKS.map((link) => `${link.label}>${link.href}`));
    assert.deepEqual(s.footerFine, ['關於與聯絡>/about/']);
    assert.ok(s.tap >= 44, `${width} footer rows are ${s.tap}px tall`);
    assert.ok(!s.navLinks.some((l) => l.includes('/about/')), 'no About in top nav');
    assert.equal(s.newsletter, false);
    if (width === 390 || width === 1280) {
      // A real click in the front tab: the clipboard needs focus and user activation.
      await send('Browser.grantPermissions', { origin: `http://127.0.0.1:${port}`, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
      await send('Page.bringToFront');
      const COPY = `(() => { const b = document.getElementById('copy-email'), r = b.getBoundingClientRect(); return { text: b.textContent.trim(), status: document.getElementById('copy-email-status').textContent, w: r.width, x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`;
      await evaluate(`document.getElementById('copy-email').scrollIntoView({ block: 'center', behavior: 'instant' })`);
      const idle = await evaluate(COPY);
      assert.equal(idle.text, '複製電郵');
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: idle.x, y: idle.y, button: 'left', clickCount: 1 });
      const until = async (text) => {
        let now;
        for (let i = 0; i < 40; i++) {
          now = await evaluate(COPY);
          if (now.text === text) break;
          await new Promise((r) => setTimeout(r, 100));
        }
        assert.equal(now.text, text, `copy status: ${now.status}`);
        return now;
      };
      const copied = await until('已複製');
      assert.equal(copied.status, '已複製電郵地址');
      assert.equal(copied.w, idle.w, 'the button keeps its width');
      assert.equal((await until('複製電郵')).status, '');
    }
    ws.close();
    await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  }
});

test('Movers keeps the shared footer and newsletter card after hydration', { timeout: 90000 }, async (t) => {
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
          footer: !!document.querySelector('[data-site-footer] .sf-top'),
          about: [...document.querySelectorAll('[data-site-footer] a[href="/about/"]')].map((a) => a.textContent),
          newsletter: !!document.getElementById('newsletter'),
          subscribe: !!document.querySelector('#newsletter form[action*="embed-subscribe/news-chart"]'),
          channels: document.querySelectorAll('.sf-channels a').length,
          tabs: document.querySelectorAll('[role="tab"][data-view]').length,
        }))()`,
        returnByValue: true,
      })).result.value;
      if (s?.footer && s?.newsletter && s?.tabs === 3) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.equal(s.footer, true, `${width} shared footer`);
    assert.deepEqual(s.about, ['關於與聯絡', '關於與聯絡']);
    assert.equal(s.newsletter, true, `${width} newsletter card`);
    assert.equal(s.subscribe, true, `${width} subscribe form`);
    assert.equal(s.channels, 6);
    assert.equal(s.tabs, 3);
    assert.ok(s.scroll <= s.client, `${width} movers overflow ${s.scroll} > ${s.client}`);
    ws.close();
    await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  }
});
