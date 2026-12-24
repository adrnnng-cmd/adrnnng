// The /movers/ shell stays a placeholder in git. A Pages middleware fills it from
// the same KV document as /movers/data/latest, on each request, and never from sample.json.
// Assemble must keep both the shell slots and the middleware, and must not change
// the locked title, H1, canonical, or breadcrumb.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { fmtHkd, fmtPct, fmtPoints, fmtSigned, impactOf, rankStocks } from '../../movers/lib.js';
import { liveDoc } from './movers-fixture.mjs';
import { onRequest } from '../../functions/movers/_middleware.js';
import { KV_KEY, renderMoversHtml } from '../../functions/movers/snapshot-html.js';
import { repoRoot } from '../sitemap.mjs';

const exec = promisify(execFile);
const root = repoRoot();
const read = (path) => readFile(join(root, path), 'utf8');

const TITLE = '今日港股異動｜升幅榜、跌幅榜與板塊熱力圖 — News Chart';
const H1 = '<h1>今日港股異動｜升幅榜、跌幅榜與板塊熱力圖</h1>';
const SUBTITLE = '<p class="subtitle">港股異動與板塊熱力圖</p>';
const CANONICAL = '<link rel="canonical" href="https://news-chart.com/movers/">';
const DESCRIPTION = '今日港股異動一覽：恒生指數、恒生科技指數成分股及港股全市場升幅榜、跌幅榜、12 大板塊熱力圖與近似影響度，每隻異動股附相關新聞。更新快照，頁面標示時間。';
const BREADCRUMB = '{"@type":"ListItem","position":2,"name":"港股異動","item":"https://news-chart.com/movers/"}';
const WEBSITE_AUTHOR = '"author":{"@type":"Organization","name":"News Chart"}';

const NOW = Date.parse('2026-11-30T01:41:00Z');

function doc(patch = {}) {
  const live = liveDoc({ now: NOW, session: 'morning' });
  return { ...live, ...patch };
}

function visible(html) {
  return html.replace(/<script type="application\/json" id="hkm-snapshot">[\s\S]*?<\/script>/, '');
}

function embedded(html) {
  const match = html.match(/<script type="application\/json" id="hkm-snapshot">([\s\S]*?)<\/script>/);
  assert.ok(match, 'embedded snapshot json');
  return JSON.parse(match[1]);
}

function assertLocked(html, label) {
  assert.equal((html.match(new RegExp(TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length, 3, `${label} title/og/twitter`);
  assert.ok(html.includes(H1), `${label} h1`);
  assert.ok(html.includes(SUBTITLE), `${label} subtitle`);
  assert.equal((html.match(/<link rel="canonical" href="https:\/\/news-chart\.com\/movers\/">/g) || []).length, 1, `${label} canonical`);
  assert.equal(html.split(`content="${DESCRIPTION}"`).length - 1, 3, `${label} description/og/twitter`);
  assert.doesNotMatch(html, /News Chart by ADRRR/, `${label} description suffix`);
  assert.equal((html.match(/作者：News Chart/g) || []).length, 1, `${label} author`);
  assert.doesNotMatch(html, /作者：ADRRR/, `${label} old author`);
  assert.doesNotMatch(html, /name="twitter:site"/, `${label} twitter:site`);
  assert.ok(html.includes(WEBSITE_AUTHOR), `${label} website author`);
  assert.ok(html.includes('id="adrnnng-breadcrumb"'), `${label} breadcrumb id`);
  assert.ok(html.includes('id="adrnnng-site"'), `${label} site id`);
  assert.ok(html.includes(BREADCRUMB), `${label} breadcrumb`);
  assert.ok(html.includes('property="og:url" content="https://news-chart.com/movers/"'), `${label} og:url`);
}

function assertHangSeng(html, live) {
  const page = visible(html);
  const idx = live.hsi.index;
  const b = live.hsi.breadth;
  assert.equal(page.includes('資料載入中'), false, 'placeholder replaced');
  assert.match(page, /data-hkm-snapshot="live"/);
  assert.ok(page.includes(live.updated_at_hkt), 'updated_at_hkt');
  assert.match(page, /data-market-session="morning"/);
  assert.ok(page.includes('上午盤'), 'market session label');
  assert.ok(page.includes('恒生指數'), 'index name');
  assert.ok(page.includes(fmtPoints(idx.last)), 'index level');
  assert.ok(page.includes(fmtSigned(idx.change)), 'index change');
  assert.ok(page.includes(fmtPct(idx.change_pct)), 'index change percent');
  assert.match(page, new RegExp(`上升 ${b.up} 隻，下跌 ${b.down} 隻，平盤 ${b.flat} 隻`));
  assert.equal(live.macro_sectors.length, 12);
  for (const sector of live.macro_sectors) {
    assert.ok(page.includes(sector.name), sector.name);
    assert.ok(page.includes(fmtPct(sector.change_pct)), `${sector.name} change`);
  }
  for (const dir of ['up', 'down']) {
    const ranked = rankStocks(live.hsi.constituents, { dir, sort: 'change', limit: 10 });
    assert.ok(ranked.length > 0, dir);
    for (const row of ranked) {
      const impact = fmtHkd(impactOf(row), { sign: true });
      assert.ok(page.includes(`<td class="hkm-code num">${row.code}</td>`), row.code);
      assert.ok(page.includes(`<td class="hkm-name">${row.name}</td>`), row.name);
      assert.ok(page.includes(fmtPct(row.change_pct)), `${row.code} pct`);
      assert.ok(page.includes(impact), `${row.code} impact`);
    }
  }
  assert.ok(page.includes('近似影響度'), 'impact label');
  assert.ok(page.includes('非官方指數貢獻點數'));
  assert.equal(embedded(html).updated_at_hkt, live.updated_at_hkt);
  assert.equal(embedded(html).data_source, 'live');
  assert.equal((page.match(/<table\b/g) || []).length >= 3, true, 'sector, gainer and loser tables');
}

function kv(store, { fail = false } = {}) {
  return {
    calls: [],
    async get(key, options) {
      this.calls.push({ key, options });
      if (fail) throw new Error('kv down');
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
  };
}

function context({ url, html, env, method = 'GET', contentType = 'text/html; charset=utf-8', status = 200 }) {
  const calls = [];
  return {
    calls,
    request: new Request(url, { method }),
    env,
    async next() {
      calls.push(url);
      return new Response(html, { status, headers: { 'content-type': contentType, 'cache-control': 'public, max-age=14400' } });
    },
  };
}

test('the committed shell keeps the placeholder slots and the locked SEO fields', async () => {
  const html = await read('movers/index.html');
  assert.match(html, /data-hkm-slot="updated"[^>]*>資料載入中…</);
  assert.match(html, /data-hkm-slot="body"[^>]*>\s*<p class="hkm-loading">資料載入中…<\/p>/);
  assert.equal((html.match(/資料載入中/g) || []).length, 2);
  assert.doesNotMatch(html, /data-hkm-snapshot="live"/);
  assert.doesNotMatch(html, /<meta\b[^>]*name="robots"/i);
  assert.doesNotMatch(html, /\bnoindex\b/i);
  assert.doesNotMatch(html, /sample\.json/);
  assertLocked(html, 'shell');
  assert.match(html, /熱力圖與視圖切換需要 JavaScript/);
});

test('rendering the shell inserts the live Hang Seng snapshot and leaves SEO fields untouched', async () => {
  const shell = await read('movers/index.html');
  const live = doc();
  const html = renderMoversHtml(shell, live, { view: 'hsi' });
  assert.ok(html);
  const head = (source) => source.slice(source.indexOf('<head'), source.indexOf('</head>'));
  assert.equal(head(html), head(shell), 'default view does not rewrite <head>');
  const footerOf = (source) => source.slice(source.indexOf('<footer'), source.indexOf('</footer>') + '</footer>'.length);
  assert.equal(footerOf(html), footerOf(shell), 'live snapshot does not rewrite the footer');
  assert.match(footerOf(html), /href="\/blog\/"/);
  assertLocked(html, 'rendered');
  assert.doesNotMatch(html, /<meta\b[^>]*name="robots"/i);
  assertHangSeng(html, live);
  assert.match(html, /id="tab-hsi"[^>]*aria-selected="true"/);
  assert.match(html, /id="tab-hk"[^>]*aria-selected="false"/);
});

test('a shell without slots is left unchanged', async () => {
  const broken = '<html><head><title>x</title></head><body><p>資料載入中…</p></body></html>';
  assert.equal(renderMoversHtml(broken, doc()), null);
});

test('the page function reads KV live data and never sample.json', async () => {
  const shell = await read('movers/index.html');
  const middleware = await read('functions/movers/_middleware.js');
  const renderer = await read('functions/movers/snapshot-html.js');
  assert.equal(middleware.includes('sample.json'), false);
  assert.equal(renderer.includes('sample.json'), false);
  assert.match(renderer, /data_source !== 'live'/);
  assert.equal(KV_KEY, 'hk-movers:latest.json');

  const live = doc();
  const store = { [KV_KEY]: JSON.stringify(live) };
  const binding = kv(store);
  const env = {
    HK_MOVERS: binding,
    HSI_BARS: kv({ [KV_KEY]: JSON.stringify(doc({ updated_at_hkt: '1999-01-01 00:00:00' })) }),
    ASSETS: { async fetch() { throw new Error('sample.json must not be fetched for the HTML snapshot'); } },
  };
  const ctx = context({ url: 'https://news-chart.com/movers/', html: shell, env });
  const res = await onRequest(ctx);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(res.headers.get('cache-control'), /max-age=60/);
  assert.doesNotMatch(res.headers.get('cache-control'), /14400/);
  assert.equal(res.headers.get('x-hk-movers-snapshot'), 'live');
  assert.equal(res.headers.get('x-hk-movers-source'), 'kv:HK_MOVERS');
  assert.equal(res.headers.get('x-robots-tag'), null);
  assert.equal(binding.calls[0].key, KV_KEY);
  assert.equal(binding.calls[0].options.cacheTtl, 30);
  assert.equal(env.HSI_BARS.calls.length, 0);
  const html = await res.text();
  assertHangSeng(html, live);
  assert.equal(html.includes('1999-01-01'), false);

  const head = await onRequest(context({ url: 'https://news-chart.com/movers/', html: shell, env, method: 'HEAD' }));
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('x-hk-movers-snapshot'), 'live');
});

test('a second request follows a newer KV document', async () => {
  const shell = await read('movers/index.html');
  const store = { [KV_KEY]: JSON.stringify(doc()) };
  const env = { HK_MOVERS: kv(store) };
  const first = await (await onRequest(context({ url: 'https://news-chart.com/movers/', html: shell, env }))).text();
  assert.match(first, /2026-11-30 09:41:00/);
  store[KV_KEY] = JSON.stringify(doc({ updated_at_hkt: '2026-11-30 10:06:00', market_session: 'morning' }));
  const second = visible(await (await onRequest(context({ url: 'https://news-chart.com/movers/', html: shell, env }))).text());
  assert.match(second, /2026-11-30 10:06:00/);
  assert.equal(second.includes('2026-11-30 09:41:00'), false);
});

test('demo, empty, and invalid KV leave the placeholder and do not fetch sample.json', async () => {
  const shell = await read('movers/index.html');
  const demo = doc();
  demo.data_source = 'demo';
  demo.updated_at_hkt = '2026-11-30 08:08:08';
  const cases = [
    ['not-live', { HK_MOVERS: kv({ [KV_KEY]: JSON.stringify(demo) }) }],
    ['kv-empty', { HK_MOVERS: kv({}) }],
    ['kv-invalid', { HK_MOVERS: kv({ [KV_KEY]: '{' }) }],
    ['kv-error', { HK_MOVERS: kv({}, { fail: true }) }],
    ['no-binding', {}],
  ];
  for (const [reason, env] of cases) {
    env.ASSETS = { async fetch() { throw new Error(`sample fetch on ${reason}`); } };
    const res = await onRequest(context({ url: 'https://news-chart.com/movers/', html: shell, env }));
    const html = await res.text();
    assert.equal(res.headers.get('x-hk-movers-snapshot'), 'unavailable', reason);
    assert.equal(res.headers.get('x-hk-movers-reason'), reason, reason);
    assert.match(res.headers.get('cache-control'), /max-age=30/, reason);
    assert.equal(res.headers.get('x-robots-tag'), null, reason);
    assert.match(html, /資料載入中/, reason);
    assert.equal(html.includes('data-hkm-snapshot="live"'), false, reason);
    assert.equal(html.includes('2026-11-30 08:08:08'), false, reason);
    assert.equal(html.includes('id="hkm-snapshot"'), false, reason);
    assertLocked(html, reason);
  }
});

test('?view= variants are not indexable and the canonical URL stays /movers/', async () => {
  const shell = await read('movers/index.html');
  const live = doc();
  const env = { HK_MOVERS: kv({ [KV_KEY]: JSON.stringify(live) }) };
  const page = async (search) => {
    const res = await onRequest(context({ url: `https://news-chart.com/movers/${search}`, html: shell, env }));
    return { res, html: await res.text() };
  };

  const hk = await page('?view=hk');
  assert.equal(hk.res.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(hk.html, /<meta name="robots" content="noindex, follow">/);
  assertLocked(hk.html, 'hk');
  assert.match(visible(hk.html), /data-index-view="hk"/);
  assert.match(visible(hk.html), /合資格股票/);
  assert.match(hk.html, /id="tab-hk"[^>]*aria-selected="true"/);
  assert.match(hk.html, /id="tab-hsi"[^>]*aria-selected="false"/);

  const tech = await page('?view=hstech');
  assert.equal(tech.res.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(visible(tech.html), /data-index-view="hstech"/);
  assert.match(visible(tech.html), /恒生科技指數/);
  assertLocked(tech.html, 'hstech');

  const same = await page('?view=hsi');
  assert.equal(same.res.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(visible(same.html), /data-index-view="hsi"/);
  assertLocked(same.html, 'view=hsi');

  const unknown = await page('?view=nope');
  assert.equal(unknown.res.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(visible(unknown.html), /data-index-view="hsi"/);

  const clean = await page('');
  assert.equal(clean.res.headers.get('x-robots-tag'), null);
  assert.doesNotMatch(clean.html, /name="robots"/);
});

test('asset and data routes are not rewritten', async () => {
  const binding = kv({ [KV_KEY]: JSON.stringify(doc()) });
  const js = context({
    url: 'https://news-chart.com/movers/app.js',
    html: 'console.log(1)',
    env: { HK_MOVERS: binding },
    contentType: 'text/javascript',
  });
  const res = await onRequest(js);
  assert.equal(await res.text(), 'console.log(1)');
  assert.equal(binding.calls.length, 0);

  const post = context({ url: 'https://news-chart.com/movers/', html: 'shell', env: { HK_MOVERS: binding }, method: 'POST' });
  assert.equal(await (await onRequest(post)).text(), 'shell');
  assert.equal(binding.calls.length, 0);
});

test('a raw GET contains the snapshot with no script execution', async () => {
  const shell = await read('movers/index.html');
  const live = doc();
  const env = { HK_MOVERS: kv({ [KV_KEY]: JSON.stringify(live) }) };
  const server = createServer(async (req, res) => {
    const response = await onRequest({
      request: new Request(`https://news-chart.com${req.url}`, { method: req.method }),
      env,
      async next() {
        return new Response(shell, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      },
    });
    const buf = Buffer.from(await response.arrayBuffer());
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(buf);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const body = await fetch(`http://127.0.0.1:${port}/movers/`).then((r) => r.text());
    assertHangSeng(body, live);
    assert.doesNotMatch(body, /name="robots"/);
    assertLocked(body, 'raw get');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('the client keeps an embedded live snapshot and does not swap in the demo file', async () => {
  const app = await read('movers/app.js');
  assert.match(app, /getElementById\('hkm-snapshot'\)/);
  assert.match(app, /data_source !== 'live'/);
  assert.match(app, /keepLive/);
  assert.match(app, /state\.data\?\.data_source === 'live' && loaded\?\.data\?\.data_source !== 'live'/);
});

test('assemble keeps the snapshot pipeline and the locked SEO fields', async () => {
  const out = await mkdtemp(join(tmpdir(), 'adrnnng-movers-'));
  try {
    await exec('bash', ['scripts/assemble-deploy.sh', out], { cwd: root });
    const shell = await readFile(join(out, 'movers/index.html'), 'utf8');
    const middleware = await readFile(join(out, 'functions/movers/_middleware.js'), 'utf8');
    const renderer = await readFile(join(out, 'functions/movers/snapshot-html.js'), 'utf8');
    assert.match(shell, /data-hkm-slot="body"/);
    assert.match(shell, /資料載入中/);
    assert.doesNotMatch(shell, /\bnoindex\b/i);
    assertLocked(shell, 'assembled shell');
    assert.match(middleware, /readLiveSnapshot/);
    assert.equal(middleware.includes('sample.json'), false);
    assert.equal(renderer.includes('sample.json'), false);
    const live = doc();
    const html = renderMoversHtml(shell, live, { view: 'hsi' });
    assert.ok(html, 'assembled shell still accepts the snapshot');
    assertHangSeng(html, live);
    assertLocked(html, 'assembled render');
    const routes = JSON.parse(await readFile(join(out, '_routes.json'), 'utf8'));
    for (const path of ['/movers', '/movers/', '/movers/index.html']) {
      assert.equal(routes.exclude.includes(path), false, path);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
