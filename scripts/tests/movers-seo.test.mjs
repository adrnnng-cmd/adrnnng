// /movers/ SEO and GEO: locked titles, post-review copy, crawler-readable boards,
// FAQ + JSON-LD, and the sitewide internal-link / footer updates.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { rankStocks } from '../../movers/lib.js';
import { liveDoc } from './movers-fixture.mjs';
import { renderMoversHtml } from '../../functions/movers/snapshot-html.js';
import { footerInner, shellFooterInner } from '../../assets/js/chrome-html.js';
import { patchNewsArchive } from '../home-preview.mjs';
import { repoRoot } from '../sitemap.mjs';

const root = repoRoot();
const read = (path) => readFile(join(root, path), 'utf8');

const TITLE = '今日港股異動｜升幅榜、跌幅榜與板塊熱力圖 — News Chart';
const H1 = '今日港股異動｜升幅榜、跌幅榜與板塊熱力圖';
const DESCRIPTION = '今日港股異動一覽：恒生指數、恒生科技指數成分股及港股全市場升幅榜、跌幅榜、12 大板塊熱力圖與近似影響度，每隻異動股附相關新聞。更新快照，頁面標示時間。';
const FAQS = [
  ['港股異動頁顯示甚麼？', '恒生指數、恒生科技指數成分股及港股全市場的板塊熱力圖、升幅榜與跌幅榜 Top 10；指數視圖另附成分股官方權重與 1日／5日／1個月／年初至今升跌幅。'],
  ['資料是即時的嗎？', '不是即時串流。頁面顯示「更新快照」，收集程式約每 5 至 6 分鐘寫入新快照，「快照更新」時間是該次收集開始的時間。'],
  ['「近似影響度」是甚麼？', '個股漲跌幅乘以總市值，用作排序與板塊權重的近似指標；不是恒生指數官方公佈的貢獻點數，亦不計入流通調整與封頂因子。'],
  ['港股全市場榜單如何篩選？', '只計成交額不少於 HK$1,000 萬、總市值高於 HK$10 億的股票；恒指與恒生科技指數視圖不套用此篩選。'],
  ['點解有啲異動股冇新聞？', '每隻股票最多顯示一則近 3 日（72 小時）內、發佈時間可辨識的相關新聞；沒有符合的會顯示「暫無近3日相關新聞」。'],
];
const NOW = Date.parse('2026-11-30T01:41:00Z');
const FORBIDDEN = /ADRRR|News Lab|\bV14\b|Futu|富途|Yahoo Finance|雅虎/;

function jsonLd(html, id) {
  const match = html.match(new RegExp(`<script type="application/ld\\+json" id="${id}">([\\s\\S]*?)</script>`));
  assert.ok(match, id);
  return JSON.parse(match[1]);
}

function visible(html) {
  return html.replace(/<script type="application\/json" id="hkm-snapshot">[\s\S]*?<\/script>/, '');
}

test('the /movers/ shell carries the new title batch, post-review copy, FAQ and JSON-LD', async () => {
  const html = await read('movers/index.html');
  assert.match(html, new RegExp(`<title>${TITLE}</title>`));
  assert.match(html, new RegExp(`<h1>${H1}</h1>`));
  assert.match(html, new RegExp(`property="og:title" content="${TITLE}"`));
  assert.match(html, new RegExp(`name="twitter:title" content="${TITLE}"`));
  assert.equal(html.split(`content="${DESCRIPTION}"`).length - 1, 3);
  assert.match(html, /rel="canonical" href="https:\/\/news-chart\.com\/movers\/"/);
  assert.match(html, /"name":"港股異動","item":"https:\/\/news-chart\.com\/movers\/"/);
  assert.match(html, /<a href="\/movers\/" aria-current="page">港股異動<\/a>/);
  assert.match(html, /id="tab-hstech"[\s\S]*?<small>50 隻成分股<\/small>/);
  assert.doesNotMatch(html, /30 隻成分股/);
  assert.doesNotMatch(html, /生效日前，頁面一律使用現行名單與權重/);
  assert.doesNotMatch(html, /檢討前比重/);
  assert.match(html, /已於 2026 年 12 月 7 日生效/);
  assert.match(html, /恒生科技指數由 30 隻增至 50 隻/);
  assert.match(html, /恒生指數維持 95 隻但權重重設/);
  assert.match(html, /檢討後備考官方權重/);
  assert.match(html, /並非每日隨股價浮動的即時權重/);
  assert.match(html, /<h2 id="hkm-faq-h">常見問題<\/h2>/);
  for (const [q, a] of FAQS) {
    assert.match(html, new RegExp(`<dt>${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\/dt>`));
    assert.match(html, new RegExp(`<dd>${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\/dd>`));
  }
  const app = jsonLd(html, 'adrnnng-webapp');
  assert.equal(app['@type'], 'WebApplication');
  assert.equal(app.description, DESCRIPTION);
  assert.equal(app.url, 'https://news-chart.com/movers/');
  assert.equal(app.publisher['@id'], 'https://news-chart.com/#organization');
  const faq = jsonLd(html, 'adrnnng-faq');
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity.length, 5);
  FAQS.forEach(([q, a], i) => {
    assert.equal(faq.mainEntity[i].name, q);
    assert.equal(faq.mainEntity[i].acceptedAnswer.text, a);
  });
  assert.ok(html.includes('id="adrnnng-breadcrumb"'));
  assert.ok(html.includes('id="adrnnng-site"'));
  assert.doesNotMatch(html, FORBIDDEN);
  assert.match(html, /href="\/movers\/">港股異動<\/a>/);
});

test('live SSR HTML exposes HK, HSTECH and HSI news without JavaScript, and follows the snapshot HSTECH count', async () => {
  const shell = await read('movers/index.html');
  const live = liveDoc({ now: NOW, session: 'morning' });
  const html = renderMoversHtml(shell, live, { view: 'hsi' });
  const page = visible(html);
  assert.match(page, /id="hkm-static-hk-h">港股全市場升幅榜與跌幅榜/);
  assert.match(page, /id="hkm-static-hstech-h">恒生科技指數升幅榜與跌幅榜/);
  assert.match(page, /id="hkm-static-news-h">恒指異動股相關新聞/);
  for (const dir of ['up', 'down']) {
    for (const row of rankStocks(live.hk_market.stocks, { dir, sort: 'change', limit: 10 })) {
      assert.ok(page.includes(`<td class="hkm-code num">${row.code}</td>`), `hk ${row.code}`);
    }
    for (const row of rankStocks(live.hstech.constituents, { dir, sort: 'change', limit: 10 })) {
      assert.ok(page.includes(`<td class="hkm-code num">${row.code}</td>`), `hstech ${row.code}`);
    }
  }
  const hsiMovers = [
    ...rankStocks(live.hsi.constituents, { dir: 'up', sort: 'change', limit: 10 }),
    ...rankStocks(live.hsi.constituents, { dir: 'down', sort: 'change', limit: 10 }),
  ];
  assert.ok(hsiMovers.length > 0);
  let sawHeadline = false;
  for (const row of hsiMovers) {
    assert.ok(page.includes(`${row.code} ${row.name}`), row.code);
    const item = live.news?.[row.code];
    if (item?.title && page.includes(item.title)) {
      sawHeadline = true;
      if (item.source) assert.ok(page.includes(item.source), `${row.code} source`);
      if (item.published_at_hkt) assert.ok(page.includes(item.published_at_hkt), `${row.code} time`);
    }
  }
  assert.equal(sawHeadline, true, 'at least one HSI mover headline is in the raw HTML');
  assert.match(html, /id="tab-hstech"[\s\S]*?<small>30 隻成分股<\/small>/);

  const post = liveDoc({ now: NOW, session: 'morning' });
  post.hstech.roster = { ...post.hstech.roster, count: 50, weights_stage: 'post_review_pro_forma' };
  const counted = renderMoversHtml(shell, post, { view: 'hsi' });
  assert.match(counted, /id="tab-hstech"[\s\S]*?<small>50 隻成分股<\/small>/);

  const missing = liveDoc({ now: NOW, session: 'morning' });
  delete missing.hstech.roster;
  missing.hstech.members = [];
  missing.hstech.constituents = missing.hstech.constituents.slice(0, 12);
  const fallback = renderMoversHtml(shell, missing, { view: 'hsi' });
  assert.match(fallback, /id="tab-hstech"[\s\S]*?<small>12 隻成分股<\/small>/);
});

test('internal links and footers use 港股異動, and the Burry post is unchanged', async () => {
  const registry = JSON.parse(await read('assets/tools.json'));
  assert.match(footerInner(registry), /href="\/movers\/">港股異動<\/a>/);
  assert.match(shellFooterInner(registry), /href="\/movers\/">港股異動<\/a>/);
  assert.doesNotMatch(footerInner(registry), />Movers</);
  for (const file of ['index.html', 'movers/index.html', 'backtest/index.html', 'politician-tracker/index.html', 'contact/index.html']) {
    const html = await read(file);
    assert.match(html, /href="\/movers\/">港股異動<\/a>/, file);
    assert.doesNotMatch(html, /href="\/movers\/">Movers<\/a>/, file);
  }
  for (const slug of [
    'hscei-constituents-weights',
    'nikkei-225-constituents-weights',
    'qqq-nasdaq-100-constituents-weights',
    'russell-2000-iwm-constituents-weights',
  ]) {
    const html = await read(`blog/${slug}/index.html`);
    assert.doesNotMatch(html, /<a href="\/movers\/">https:\/\/news-chart\.com\/movers\/<\/a>/, slug);
    assert.match(html, /<a href="\/movers\/">港股異動<\/a>/, slug);
    assert.doesNotMatch(html, /港股異動頁 <a href="\/movers\/">港股異動<\/a>/, slug);
  }
  const hstech = await read('blog/hstech-constituents-weights/index.html');
  assert.doesNotMatch(hstech, /港股異動 \/movers\//);
  assert.match(hstech, /<a href="\/movers\/">港股異動<\/a>/);
  for (const slug of ['dxy-us-dollar-index-guide', 'us-10y-treasury-yield-guide', 'vix-volatility-index-guide']) {
    const html = await read(`blog/${slug}/index.html`);
    assert.match(html, /href="\/movers\/">港股異動<\/a>/, slug);
  }
  const burry = await read('blog/hstech-michael-burry-commentary/index.html');
  assert.match(burry, /港股異動：恒生科技成分股今日表現/);
  const archive = patchNewsArchive('<html><body><ul class="rg-list"><li><a href="/blog/hsi-constituents-weights/">恒生指數成分股與權重</a></li></ul><a href="/movers/">Movers</a></body></html>');
  assert.match(archive, /href="\/movers\/">港股異動<\/a>：今日升幅榜、跌幅榜與板塊熱力圖/);
  assert.match(archive, /href="\/movers\/">港股異動<\/a>/);
});
